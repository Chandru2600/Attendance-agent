import { prisma } from '../utils/prisma';
import { AttendanceLogService } from './attendance.service';
import { ReportService } from './report.service';
import { AttendanceSessionService } from './session.service';
import { config } from '../config';
import { GoogleGenerativeAI } from '@google/generative-ai';

export class AIAgentService {
  /**
   * Tool 1: Get today's active & completed attendance summary.
   */
  public static async getTodayAttendance() {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const endOfDay = new Date();
    endOfDay.setHours(23, 59, 59, 999);

    const sessions = await prisma.attendanceSession.findMany({
      where: {
        createdAt: { gte: startOfDay, lte: endOfDay },
      },
      include: {
        subject: true,
        class: true,
        attendanceRecords: {
          include: { student: { include: { user: true } } },
        },
      },
    });

    return sessions.map((s) => ({
      sessionId: s.id,
      subject: s.subject.name,
      class: s.class.name,
      section: s.section,
      totalPresent: s.attendanceRecords.length,
      studentsPresent: s.attendanceRecords.map((r) => r.student.user.name),
      status: s.status,
    }));
  }

  /**
   * Tool 2: Get attendance for a specific student by name or ID.
   */
  public static async getStudentAttendance(query: string) {
    const term = query.trim();
    const paddedTerm = /^\d+$/.test(term) ? term.padStart(3, '0') : term;

    let student = await prisma.student.findFirst({
      where: {
        OR: [
          { id: term },
          { rollNumber: { equals: term } },
          { rollNumber: { contains: term } },
          { rollNumber: { endsWith: term } },
          { rollNumber: { endsWith: paddedTerm } },
          { user: { name: { contains: term } } },
          { user: { email: { contains: term } } },
        ],
      },
      include: { user: true },
    });

    if (!student) {
      return { error: `No student found matching query: "${query}"` };
    }

    const summary = await AttendanceLogService.getStudentSemesterAttendance(student.id);
    return summary;
  }

  /**
   * Tool 3: Get subject attendance overview.
   */
  public static async getSubjectAttendance(subjectQuery: string) {
    const subject = await prisma.subject.findFirst({
      where: {
        OR: [
          { id: subjectQuery },
          { code: subjectQuery },
          { name: { contains: subjectQuery } },
        ],
      },
    });

    if (!subject) {
      return { error: `Subject not found matching "${subjectQuery}"` };
    }

    const sessions = await prisma.attendanceSession.findMany({
      where: { subjectId: subject.id, status: 'COMPLETED' },
      include: { attendanceRecords: true },
    });

    const totalSessionsConducted = sessions.length;
    let totalCheckIns = 0;

    sessions.forEach((s) => {
      totalCheckIns += s.attendanceRecords.length;
    });

    const averageAttendancePerSession =
      totalSessionsConducted > 0
        ? Math.round((totalCheckIns / totalSessionsConducted) * 10) / 10
        : 0;

    return {
      subjectId: subject.id,
      code: subject.code,
      name: subject.name,
      totalSessionsConducted,
      totalCheckIns,
      averageAttendancePerSession,
    };
  }

  /**
   * Tool 4: Get students with attendance below threshold (default 75%).
   */
  public static async getLowAttendanceStudents(threshold?: number) {
    const cutoff = threshold ?? config.lowAttendanceThreshold;
    return ReportService.getLowAttendanceStudents(cutoff);
  }

  /**
   * Tool 5: Get semester summary statistics.
   */
  public static async getSemesterSummary() {
    const activeSemester = await prisma.semester.findFirst({
      where: { isActive: true },
    });

    const totalSessions = await prisma.attendanceSession.count();
    const totalStudents = await prisma.student.count();
    const totalRecords = await prisma.attendanceRecord.count({
      where: { status: 'PRESENT' },
    });
    const lowAttendanceCount = (await this.getLowAttendanceStudents()).length;

    return {
      semester: activeSemester ? activeSemester.name : 'Current Semester',
      totalStudents,
      totalSessionsConducted: totalSessions,
      totalCheckInsRecorded: totalRecords,
      lowAttendanceCount,
      threshold: config.lowAttendanceThreshold,
    };
  }

  /**
   * Optional Gemini LLM call with Grounded RAG Context.
   * Returns null if key is not configured, invalid, or query fails, allowing automatic fallback.
   */
  private static async queryGeminiGrounded(
    userPrompt: string,
    groundedContext: string
  ): Promise<string | null> {
    try {
      const apiKey = config.geminiApiKey;
      if (!apiKey || apiKey.includes('YOUR_GEMINI_API_KEY') || apiKey.length < 20) {
        return null;
      }

      const genAI = new GoogleGenerativeAI(apiKey);
      const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

      const systemInstruction =
        `You are the Autonomous Attendance Agent AI Assistant for an educational institution.\n` +
        `Rules:\n` +
        `1. Ground all answers strictly in the provided Context.\n` +
        `2. Maintain complete student privacy. Never disclose records of other students.\n` +
        `3. Provide clear mathematical calculations when answering goal planning, bunk margins, or what-if questions.\n` +
        `4. Be encouraging, professional, and clear with markdown formatting.\n\n` +
        `Context:\n${groundedContext}\n`;

      const result = await model.generateContent({
        contents: [
          { role: 'user', parts: [{ text: `${systemInstruction}\nUser Question: ${userPrompt}` }] },
        ],
      });

      const responseText = result.response.text();
      return responseText?.trim() || null;
    } catch {
      return null;
    }
  }

  /**
   * Natural Language Query Dispatcher with Role-Based Access Control and Strict Privacy.
   * - Students can ONLY view data belonging to their own account (attendance %, absent dates, subject breakdown, projections).
   * - Probing other students' attendance is blocked with a privacy shield.
   * - Instructors / Admins can query any student, whole class defaulters, and semester analytics.
   */
  public static async processNaturalLanguageQuery(
    userPrompt: string,
    currentUser?: { id?: string; email?: string; collegeId?: string; role?: string }
  ): Promise<{ answer: string; data?: any }> {
    const rawPrompt = userPrompt.trim();
    const prompt = rawPrompt.toLowerCase();
    const isStudent = currentUser?.role === 'STUDENT';

    // -------------------------------------------------------------
    // 1. STUDENT ROLE: STRICT ACCOUNT PRIVACY ISOLATION
    // -------------------------------------------------------------
    if (isStudent && currentUser?.id) {
      const student = await prisma.student.findFirst({
        where: {
          OR: [
            { userId: currentUser.id },
            { rollNumber: currentUser.collegeId || '' },
            { user: { email: currentUser.email || '' } },
          ],
        },
        include: { user: true, subjectEnrollments: { include: { subject: true } } },
      });

      if (student) {
        const mySummary = await AttendanceLogService.getStudentSemesterAttendance(student.id);
        const myHistory = await AttendanceLogService.getStudentAttendanceHistory(student.id);
        const A = mySummary.overallAttended;
        const C = mySummary.overallConducted;
        const currentPct = C > 0 ? (A / C) * 100 : 100;

        // ---------------------------------------------------------
        // A. Privacy Check: Probing other student's records
        // ---------------------------------------------------------
        const otherStudents = await prisma.student.findMany({
          where: { id: { not: student.id } },
          include: { user: true },
        });

        // Detect if this is an analytical/simulation query vs probing someone else
        const isSimulationOrGoal =
          prompt.includes('to make') ||
          prompt.includes('reach') ||
          prompt.includes('target') ||
          prompt.includes('need to attend') ||
          prompt.includes('how many class') ||
          prompt.includes('more than') ||
          prompt.includes('bunk') ||
          prompt.includes('miss') ||
          prompt.includes('skip') ||
          prompt.includes('what if') ||
          prompt.includes('if i miss') ||
          prompt.includes('if i attend') ||
          prompt.includes('eligible') ||
          prompt.includes('exam') ||
          prompt.includes('streak');

        // Look for foreign student roll numbers (e.g. asking "student 14", "about 14", "014", "21")
        const myDigits = student.rollNumber.match(/\d+$/)?.[0] || '';
        const myNum = parseInt(myDigits, 10);

        const foreignExplicitMatch = prompt.match(/\b(?:student|roll|about|for|of|check)\s+(\d{1,3})\b/i);
        const askedForeignRollNum = foreignExplicitMatch ? parseInt(foreignExplicitMatch[1], 10) : null;
        const hasForeignRoll = Boolean(
          askedForeignRollNum !== null &&
          askedForeignRollNum !== myNum &&
          (askedForeignRollNum < 50 || askedForeignRollNum > 100)
        );

        // Check if query mentions another student's name or full roll number
        const hasOtherStudentReference =
          hasForeignRoll ||
          (!isSimulationOrGoal &&
            otherStudents.some((other) => {
              const otherRoll = other.rollNumber.toLowerCase();
              const otherNameParts = other.user.name.toLowerCase().split(' ').filter((p) => p.length >= 3);
              const otherSuffix = otherRoll.match(/\d+$/)?.[0] || '';
              const hasFullRoll = prompt.includes(otherRoll);
              const hasSuffixDirect =
                otherSuffix &&
                (prompt.includes(`student ${otherSuffix}`) ||
                  prompt.includes(`roll ${otherSuffix}`) ||
                  prompt.includes(`about ${otherSuffix}`) ||
                  prompt.includes(`of ${otherSuffix}`));
              const hasNameMatch = otherNameParts.some((part) => prompt.includes(part));
              return Boolean(hasFullRoll || hasSuffixDirect || hasNameMatch);
            }));

        if (hasOtherStudentReference) {
          return {
            answer: `🔒 **Privacy Protection Active**:\nYou are logged in as **${student.user.name}** (${student.rollNumber}).\n\nStudent attendance records are strictly confidential. You are only authorized to view attendance data belonging to your own account.\n\nYou can ask about your own attendance:\n• *"What is my attendance?"*\n• *"When was I absent?"*\n• *"To make my attendance more than 85% how many classes do I need to attend?"*\n• *"Can I bunk tomorrow?"*`,
          };
        }

        // ---------------------------------------------------------
        // B. Class-Wide Defaulters or Roster Privacy Check
        // ---------------------------------------------------------
        if (
          (prompt.includes('low') || prompt.includes('below') || prompt.includes('< 75') || prompt.includes('defaulter') || prompt.includes('shortage')) &&
          (prompt.includes('who') || prompt.includes('all') || prompt.includes('students') || prompt.includes('list') || prompt.includes('others'))
        ) {
          const standing = mySummary.isLowAttendance
            ? `⚠️ **Warning**: Your overall attendance is **${mySummary.overallPercentage}%**, which is below the mandatory 75% threshold.`
            : `✅ **Good Standing**: Your overall attendance is **${mySummary.overallPercentage}%**, comfortably above the 75% requirement.`;

          return {
            answer: `🔒 **Privacy Protection Notice**:\nClass-wide defaulter rosters and peer attendance data are confidential and restricted to faculty and administrators.\n\n**Your Personal Standing**:\n• ${standing}\n• Record: **${A} attended / ${C} conducted classes**.\n\nAsk me *"How many classes to reach 85%?"* or *"Can I bunk tomorrow?"* for personal planning.`,
            data: mySummary,
          };
        }

        // ---------------------------------------------------------
        // C. Goal Planner: "to make my attendance more than 85% how many class i need to attend in how many class"
        // ---------------------------------------------------------
        const isGoalQuery =
          prompt.includes('to make') ||
          prompt.includes('reach') ||
          prompt.includes('target') ||
          prompt.includes('need to attend') ||
          prompt.includes('how many class') ||
          prompt.includes('how many more') ||
          prompt.includes('more than') ||
          prompt.includes('get 85') ||
          prompt.includes('get 90') ||
          prompt.includes('get 80') ||
          prompt.includes('get 75');

        if (isGoalQuery && !prompt.includes('what if') && !prompt.includes('bunk') && !prompt.includes('miss')) {
          // Extract requested target percentage (e.g. 85 from "more than 85%", ">85", "85%")
          const pctMatch =
            prompt.match(/(\d{1,2}(?:\.\d+)?)\s*%/) ||
            prompt.match(/(?:more than|reach|target|to|over|get)\s*(\d{1,2}(?:\.\d+)?)/) ||
            prompt.match(/\b([5-9]\d)\b/);

          const target = pctMatch ? Math.min(100, Math.max(1, parseFloat(pctMatch[1]))) : 85;

          // Case 1: Target is 100%
          if (target >= 100) {
            if (A < C) {
              const missed = C - A;
              return {
                answer: `🎯 **Attendance Goal Analysis (Target: 100%)**:\n\n• **Current Status**: **${currentPct.toFixed(1)}%** (${A}/${C} classes attended)\n\n❌ Because you have already missed **${missed} class(es)**, it is mathematically impossible to achieve 100% attendance this semester.\n\n💡 However, by attending upcoming classes consecutively, you can climb back above **90%+**!`,
                data: { currentPct, target, possible: false },
              };
            } else {
              return {
                answer: `🎉 You currently have **100% attendance** (${A}/${C} classes)! To maintain 100%, you must continue attending every upcoming class.`,
                data: { currentPct, target, classesNeeded: 0 },
              };
            }
          }

          // Case 2: Current attendance is already at or above target
          if (currentPct >= target) {
            const maxBunk = Math.floor((100 * A - target * C) / target);
            if (maxBunk > 0) {
              const newPctAfterBunk = ((A / (C + maxBunk)) * 100).toFixed(1);
              return {
                answer: `🎉 **Target Already Achieved!**\n\n• **Current Standing**: **${currentPct.toFixed(1)}%** (${A}/${C} classes attended)\n• **Target Goal**: **${target}%**\n\n🛡️ **Safety Buffer Analysis**:\n• You can safely miss up to **${maxBunk} upcoming class(es)** and still remain at **${newPctAfterBunk}%** (above ${target}%).\n• If you attend the next class without missing, your attendance will rise to **${(((A + 1) / (C + 1)) * 100).toFixed(1)}%**.`,
                data: { currentPct, target, maxBunkAllowed: maxBunk },
              };
            } else {
              return {
                answer: `Your current attendance is **${currentPct.toFixed(1)}%** (${A}/${C} classes), which already meets your target of **${target}%**.\n\n⚠️ However, you have **0 buffer classes**. Missing even 1 upcoming class will cause your percentage to drop below ${target}%. Attend your next upcoming classes to build a comfortable buffer!`,
                data: { currentPct, target, maxBunkAllowed: 0 },
              };
            }
          }

          // Case 3: Current attendance is below target -> formula: x = ceil((T*C - 100*A) / (100 - T))
          const x = Math.ceil((target * C - 100 * A) / (100 - target));
          const newAttended = A + x;
          const newConducted = C + x;
          const projectedPct = ((newAttended / newConducted) * 100).toFixed(1);

          return {
            answer: `🎯 **Attendance Goal Planner (Target: >${target}%)**:\n\n` +
              `• **Current Standing**: **${currentPct.toFixed(1)}%** (${A} attended out of ${C} conducted classes)\n` +
              `• **Target Goal**: More than **${target}%**\n\n` +
              `👉 **You need to attend the next ${x} consecutive class(es) in a row** without missing any.\n\n` +
              `📊 **Projected Calculation**:\n` +
              `• If you attend **${x} out of the next ${x} classes**, your total record will become **${newAttended} attended out of ${newConducted} total classes**.\n` +
              `• Your new attendance rate will reach **${projectedPct}%** (successfully exceeding your ${target}% goal!).\n\n` +
              `💡 **Summary**: Attend the next **${x} classes** to reach **>${target}%**.`,
            data: {
              currentPct: parseFloat(currentPct.toFixed(1)),
              target,
              classesNeeded: x,
              projectedAttended: newAttended,
              projectedTotal: newConducted,
              projectedPercentage: parseFloat(projectedPct),
            },
          };
        }

        // ---------------------------------------------------------
        // D. What-If Simulation: "what if I miss tomorrow?", "what if I attend next 3 classes?"
        // ---------------------------------------------------------
        if (
          prompt.includes('what if') ||
          prompt.includes('if i miss') ||
          prompt.includes('if i attend') ||
          prompt.includes('if i skip')
        ) {
          // Detect number of classes in what-if
          const countMatch = prompt.match(/(?:next|miss|attend|skip)\s+(\d+)\s+class/i) || prompt.match(/\b(\d+)\s+class/i);
          const classCount = countMatch ? parseInt(countMatch[1], 10) : 1;

          const isMissing = prompt.includes('miss') || prompt.includes('skip') || prompt.includes('bunk') || prompt.includes('absent');
          const isAttending = prompt.includes('attend') || prompt.includes('present') || prompt.includes('go');

          if (isMissing && !isAttending) {
            const simTotal = C + classCount;
            const simAttended = A;
            const simPct = ((simAttended / simTotal) * 100).toFixed(1);
            const isDefaulter = parseFloat(simPct) < 75.0;

            return {
              answer: `🔮 **What-If Simulation (Missing ${classCount} class${classCount > 1 ? 'es' : ''})**:\n\n` +
                `• **Current Standing**: **${currentPct.toFixed(1)}%** (${A}/${C} classes)\n` +
                `• **If you miss the next ${classCount} class(es)**:\n` +
                `  - Total Conducted: **${simTotal}**\n` +
                `  - Total Attended: **${simAttended}**\n` +
                `  - New Attendance Rate: **${simPct}%**\n\n` +
                (isDefaulter
                  ? `⚠️ **CRITICAL WARNING**: Missing ${classCount > 1 ? 'these classes' : 'this class'} will drop you to **${simPct}%**, falling below the mandatory 75% threshold into **DEFAULTER** status! Missing is not recommended.`
                  : `✅ **Safe**: Your attendance will remain at **${simPct}%**, still above the 75% requirement.`),
              data: { simTotal, simAttended, simPct: parseFloat(simPct), isDefaulter },
            };
          }

          if (isAttending) {
            const simTotal = C + classCount;
            const simAttended = A + classCount;
            const simPct = ((simAttended / simTotal) * 100).toFixed(1);

            return {
              answer: `🔮 **What-If Simulation (Attending next ${classCount} class${classCount > 1 ? 'es' : ''})**:\n\n` +
                `• **Current Standing**: **${currentPct.toFixed(1)}%** (${A}/${C} classes)\n` +
                `• **If you attend the next ${classCount} class(es)**:\n` +
                `  - Total Conducted: **${simTotal}**\n` +
                `  - Total Attended: **${simAttended}**\n` +
                `  - New Attendance Rate: **${simPct}%** (📈 +${(parseFloat(simPct) - currentPct).toFixed(1)}% improvement!)\n\n` +
                `Keep it up! Consistent attendance secures your exam eligibility and safety buffer.`,
              data: { simTotal, simAttended, simPct: parseFloat(simPct) },
            };
          }
        }

        // ---------------------------------------------------------
        // E. Bunk / Margin / Safety / Leave Calculator
        // ---------------------------------------------------------
        if (
          prompt.includes('bunk') ||
          prompt.includes('can i miss') ||
          prompt.includes('can i skip') ||
          prompt.includes('safe to miss') ||
          prompt.includes('take leave') ||
          prompt.includes('margin') ||
          prompt.includes('how many can i miss')
        ) {
          // Formula for 75% cutoff: A / (C + m) >= 0.75 => m <= (4A - 3C) / 3
          const maxBunks = Math.floor((4 * A - 3 * C) / 3);

          if (currentPct < 75.0) {
            return {
              answer: `❌ **NO SAFE BUNKS AVAILABLE**\n\n• Your current attendance is **${currentPct.toFixed(1)}%** (${A}/${C} classes), which is already **below the mandatory 75% threshold**.\n• You cannot afford to miss any classes. Every missed class will push you deeper into the defaulter list.\n\n👉 Attend your upcoming classes to restore your attendance above 75%.`,
              data: { maxBunksAllowed: 0, currentPct, isSafe: false },
            };
          }

          if (maxBunks > 0) {
            const pctAfterBunk = ((A / (C + maxBunks)) * 100).toFixed(1);
            return {
              answer: `🛡️ **Safe Bunk & Leave Margin Calculator**:\n\n` +
                `• **Current Attendance**: **${currentPct.toFixed(1)}%** (${A}/${C} classes)\n` +
                `• **Mandatory Requirement**: 75.0%\n\n` +
                `✅ **You can safely miss up to ${maxBunks} class(es)** without dropping below 75%.\n` +
                `• If you miss ${maxBunks} class(es), your attendance will become **${pctAfterBunk}%**.\n\n` +
                `⚠️ *Note: Missing more than ${maxBunks} class(es) will immediately flag you as a defaulter.*`,
              data: { maxBunksAllowed: maxBunks, currentPct, isSafe: true },
            };
          } else {
            const pctIfMiss1 = ((A / (C + 1)) * 100).toFixed(1);
            return {
              answer: `⚠️ **NO BUFFER MARGIN (0 Safe Bunks)**:\n\n` +
                `• **Current Attendance**: **${currentPct.toFixed(1)}%** (${A}/${C} classes)\n` +
                `• You have **0 buffer classes**.\n\n` +
                `🚨 **Warning**: If you miss tomorrow or even 1 upcoming class, your attendance will drop to **${pctIfMiss1}%** (below the 75% threshold), making you a defaulter!\n\n` +
                `👉 **Recommendation**: Attend your upcoming classes to build a safe buffer.`,
              data: { maxBunksAllowed: 0, currentPct, isSafe: false },
            };
          }
        }

        // ---------------------------------------------------------
        // F. Student Absenteeism Query: "When was I absent?" / "Which classes did I miss?"
        // ---------------------------------------------------------
        if (
          prompt.includes('absent') ||
          prompt.includes('miss') ||
          prompt.includes('missed') ||
          prompt.includes('not attended') ||
          prompt.includes('did i miss') ||
          prompt.includes('when was i') ||
          prompt.includes('which day')
        ) {
          const absentSessions = myHistory.filter((h) => h.status === 'ABSENT');

          if (absentSessions.length === 0) {
            return {
              answer: `🎉 **Perfect Attendance Record!**\nYou have attended every single class and have **0 absences** so far. Keep up the excellent commitment!`,
              data: { absentCount: 0, absentSessions: [] },
            };
          }

          const absentList = absentSessions
            .map((s) => {
              const dateStr = new Date(s.sessionStartTime).toLocaleDateString('en-US', {
                weekday: 'short',
                year: 'numeric',
                month: 'short',
                day: 'numeric',
              });
              const timeStr = new Date(s.sessionStartTime).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              });
              return `• **${dateStr} (${timeStr})** — ${s.subject.name} (\`${s.subject.code}\`) [Faculty: ${s.teacherName}]`;
            })
            .join('\n');

          return {
            answer: `📅 **Absence History (${absentSessions.length} missed session${absentSessions.length > 1 ? 's' : ''})**:\n\nYou were marked absent in the following completed session(s):\n\n${absentList}\n\n💡 *Tip: Ask "To make my attendance >85% how many classes do I need to attend?" to plan your recovery!*`,
            data: { absentCount: absentSessions.length, absentSessions },
          };
        }

        // ---------------------------------------------------------
        // G. Exam Eligibility & Condonation Rules
        // ---------------------------------------------------------
        if (
          prompt.includes('eligible') ||
          prompt.includes('exam') ||
          prompt.includes('hall ticket') ||
          prompt.includes('condonation') ||
          prompt.includes('medical') ||
          prompt.includes('detain')
        ) {
          const isEligible = currentPct >= 75.0;
          const condonationPossible = currentPct >= 65.0 && currentPct < 75.0;

          return {
            answer: `📋 **Official Semester Examination Eligibility Assessment**:\n\n` +
              `• **Your Overall Attendance**: **${currentPct.toFixed(1)}%** (${A}/${C} classes attended)\n` +
              `• **Eligibility Status**: ${isEligible ? '✅ **FULLY ELIGIBLE** for Hall Ticket' : condonationPossible ? '⚠️ **CONDONATION REQUIRED** (65%–74.9%)' : '❌ **DETAINED / INELIGIBLE** (<65%)'}\n\n` +
              `🏛️ **Institutional Policy Guidelines**:\n` +
              `1. **>= 75.0%**: Unconditional clearance for all semester-end theory and practical exams.\n` +
              `2. **65.0% – 74.9%**: Requires formal medical condonation approved by the Head of Department & Dean. Must submit valid medical certificates or institutional duty proof.\n` +
              `3. **< 65.0%**: Not condonable per university regulations. Student is detained and must re-register for the course.`,
            data: { currentPct, isEligible, condonationPossible },
          };
        }

        // ---------------------------------------------------------
        // H. Attendance Streak & Consistency
        // ---------------------------------------------------------
        if (prompt.includes('streak') || prompt.includes('consistency') || prompt.includes('consecutive')) {
          let streak = 0;
          for (const rec of myHistory) {
            if (rec.status === 'PRESENT') {
              streak++;
            } else {
              break;
            }
          }

          return {
            answer: `🔥 **Attendance Streak**: You are currently on an active streak of **${streak} consecutive class${streak === 1 ? '' : 'es'} attended**!\n\n• Overall record: **${currentPct.toFixed(1)}%** (${A}/${C} classes)\nKeep the streak going to maintain your buffer!`,
            data: { streak, currentPct },
          };
        }

        // ---------------------------------------------------------
        // I. Subject-Specific Attendance Inquiries
        // ---------------------------------------------------------
        for (const sub of mySummary.subjects) {
          const subNameLower = sub.subjectName.toLowerCase();
          const subCodeLower = sub.subjectCode.toLowerCase();

          if (
            prompt.includes(subCodeLower) ||
            prompt.includes(subNameLower) ||
            (subNameLower.includes('ai') && prompt.includes('ai')) ||
            (subNameLower.includes('network') && prompt.includes('network')) ||
            (subNameLower.includes('data') && prompt.includes('data'))
          ) {
            const subPct = sub.percentage;
            const subSafe = subPct >= 75.0;
            return {
              answer: `📚 **Subject Attendance: ${sub.subjectName} (${sub.subjectCode})**:\n\n` +
                `• **Classes Attended**: **${sub.attended} / ${sub.conducted}**\n` +
                `• **Attendance Rate**: **${subPct}%**\n` +
                `• **Status**: ${subSafe ? '✅ Good Standing (>=75%)' : '⚠️ Below 75% Shortage'}\n\n` +
                (subSafe
                  ? `You are in good standing in this subject!`
                  : `👉 You need to attend upcoming sessions in ${sub.subjectName} to clear your shortage.`),
              data: sub,
            };
          }
        }

        // ---------------------------------------------------------
        // J. Subject Breakdown Query
        // ---------------------------------------------------------
        if (
          prompt.includes('subject') ||
          prompt.includes('course') ||
          prompt.includes('breakdown') ||
          prompt.includes('lowest') ||
          prompt.includes('highest')
        ) {
          const breakdown = mySummary.subjects
            .map(
              (sub) =>
                `• **${sub.subjectName}** (\`${sub.subjectCode}\`): **${sub.attended}/${sub.conducted}** classes (**${sub.percentage}%**) — ${sub.percentage < 75 ? '⚠️ Low' : '✅ Safe'}`
            )
            .join('\n');

          return {
            answer: `📚 **Course-Wise Attendance Breakdown for ${student.user.name}**:\n\n${breakdown}\n\n• **Overall Semester Average**: **${mySummary.overallPercentage}%** (${A}/${C} classes)\n• **Overall Standing**: ${mySummary.isLowAttendance ? '⚠️ At Risk (<75%)' : '✅ Eligible (>=75%)'}`,
            data: mySummary,
          };
        }

        // ---------------------------------------------------------
        // K. General Personal Attendance Summary
        // ---------------------------------------------------------
        if (
          prompt.includes('my attendance') ||
          prompt.includes('what is my') ||
          prompt.includes('percentage') ||
          prompt.includes('how much') ||
          prompt.includes('attendance') ||
          prompt.includes('status') ||
          prompt.includes('report')
        ) {
          const breakdown = mySummary.subjects
            .map(
              (sub) =>
                `  - ${sub.subjectName} (${sub.subjectCode}): ${sub.attended}/${sub.conducted} classes (${sub.percentage}%)`
            )
            .join('\n');

          return {
            answer: `Hello **${student.user.name}** (\`${student.rollNumber}\`)!\nHere is your official academic attendance record:\n\n• **Overall Attendance**: **${mySummary.overallPercentage}%**\n• **Classes Attended**: **${A} / ${C}**\n• **Standing**: ${mySummary.isLowAttendance ? '⚠️ Low Attendance (<75%)' : '✅ Good Standing (>=75%)'}\n\n📚 **Subject Breakdown**:\n${breakdown}\n\n💡 *Ask me:*\n• *"To make my attendance >85% how many classes do I need to attend?"*\n• *"Can I bunk tomorrow?"*\n• *"When was I absent?"*`,
            data: mySummary,
          };
        }

        // ---------------------------------------------------------
        // L. Fallback: Grounded Gemini RAG or Intelligent Default
        // ---------------------------------------------------------
        const groundedContext =
          `Student Name: ${student.user.name}\n` +
          `Roll Number: ${student.rollNumber}\n` +
          `Total Classes Conducted: ${C}\n` +
          `Total Classes Attended: ${A}\n` +
          `Overall Attendance Percentage: ${currentPct.toFixed(1)}%\n` +
          `Status: ${currentPct >= 75 ? 'Good Standing' : 'Defaulter (<75%)'}\n` +
          `Enrolled Subjects:\n` +
          mySummary.subjects.map((s) => `- ${s.subjectName} (${s.subjectCode}): ${s.attended}/${s.conducted} (${s.percentage}%)`).join('\n') +
          `\nInstitutional Policy: 75% attendance mandatory for exams. 65-75% requires medical condonation. <65% detained.`;

        const geminiAnswer = await this.queryGeminiGrounded(rawPrompt, groundedContext);
        if (geminiAnswer) {
          return { answer: geminiAnswer, data: mySummary };
        }

        return {
          answer: `Hello **${student.user.name}** (\`${student.rollNumber}\`)! I am your AI Attendance Assistant.\n\nYour current attendance is **${mySummary.overallPercentage}%** (${A}/${C} classes conducted).\n\nYou can ask me anything about your attendance:\n• *"To make my attendance more than 85% how many classes do I need to attend?"*\n• *"Can I bunk tomorrow?"*\n• *"What if I miss the next 2 classes?"*\n• *"When was I absent?"*\n• *"Am I eligible for exams?"*\n\n🔒 *Privacy Active: Responses are strictly restricted to your account.*`,
          data: mySummary,
        };
      }
    }

    // -------------------------------------------------------------
    // 2. TEACHER & ADMIN ROLE: AUTHORIZED CLASS-WIDE ANALYTICS
    // -------------------------------------------------------------

    // Intent 1: Low attendance / Defaulters query
    if (prompt.includes('low') || prompt.includes('below') || prompt.includes('< 75') || prompt.includes('defaulter') || prompt.includes('shortage')) {
      const data = await this.getLowAttendanceStudents();
      if (data.length === 0) {
        return {
          answer: `Great news! Currently, **0 students** have attendance below the required threshold of ${config.lowAttendanceThreshold}%.`,
          data,
        };
      }
      const names = data.map((s) => `• **${s.studentName}** (\`${s.rollNumber}\`) — **${s.overallPercentage}%** (${s.overallAttended}/${s.overallConducted} classes)`).join('\n');
      return {
        answer: `⚠️ **Defaulter Report**: Found **${data.length} student(s)** with attendance below ${config.lowAttendanceThreshold}%:\n\n${names}\n\n*Official semester threshold is ${config.lowAttendanceThreshold}%.*`,
        data,
      };
    }

    // Intent 2: Today's attendance
    if (prompt.includes('today') || prompt.includes('attended today')) {
      const data = await this.getTodayAttendance();
      if (data.length === 0) {
        return {
          answer: "No attendance sessions have been conducted today yet.",
          data,
        };
      }
      const text = data
        .map((s) => `• **${s.subject}** (${s.class}): **${s.totalPresent} student(s)** present [Status: \`${s.status}\`]`)
        .join('\n');
      return {
        answer: `📅 **Today's Session Attendance Overview**:\n\n${text}`,
        data,
      };
    }

    // Intent 3: Semester summary / conducted
    if (prompt.includes('conducted') || prompt.includes('semester summary') || prompt.includes('total classes') || prompt.includes('overall')) {
      const data = await this.getSemesterSummary();
      return {
        answer: `📊 **Semester Academic Summary (${data.semester})**:\n\n• **Total Students Enrolled**: ${data.totalStudents}\n• **Total Sessions Conducted**: ${data.totalSessionsConducted}\n• **Total Student Check-Ins Recorded**: ${data.totalCheckInsRecorded}\n• **Low Attendance Flagged (< ${data.threshold}%)**: ${data.lowAttendanceCount} student(s).`,
        data,
      };
    }

    // Intent 4: Specific student search (Faculty & Admins have full access)
    if (
      prompt.includes('attendance of') ||
      prompt.includes('percentage of') ||
      prompt.includes('student') ||
      /\b\d{2,}\b/.test(prompt) ||
      /\bai\d+/i.test(prompt)
    ) {
      const words = prompt
        .replace('what is', '')
        .replace('show', '')
        .replace('give', '')
        .replace('attendance of', '')
        .replace('percentage of', '')
        .replace('student', '')
        .replace('details', '')
        .replace('about', '')
        .trim();

      const queryTerm = words.split(' ')[0];
      const data: any = await this.getStudentAttendance(queryTerm || 'Rahul');

      if (!data || data.error) {
        return { answer: data?.error || `No student records found matching "${queryTerm}".` };
      }

      const subjectBreakdown = (data.subjects || [])
        .map((sub: any) => `  - ${sub.subjectName}: ${sub.attended}/${sub.conducted} (${sub.percentage}%)`)
        .join('\n');

      return {
        answer: `🎓 **Official Attendance Record for ${data.studentName} (${data.rollNumber})**:\n\n• **Overall Attendance**: **${data.overallPercentage}%**\n• **Classes Attended**: **${data.overallAttended} / ${data.overallConducted}**\n• **Standing**: ${data.isLowAttendance ? '⚠️ DEFAULTER (<75%)' : '✅ Eligible (>=75%)'}\n\n📚 **Subject Breakdown**:\n${subjectBreakdown}`,
        data,
      };
    }

    // Default Faculty / Admin response
    const summary = await this.getSemesterSummary();
    return {
      answer: `🤖 **Autonomous Attendance AI Faculty Assistant**\n\n**Authorized Faculty & Admin Inquiries**:\n• Search any student: *"What is Rahul's attendance?"*, *"Show 2SD23AI014"*\n• Defaulter roster: *"Show students below 75%"*\n• Daily attendance: *"How many attended today?"*\n• Semester metrics: *"How many classes conducted this semester?"*\n\nCurrently monitoring **${summary.totalStudents} students** across **${summary.totalSessionsConducted} conducted sessions**.`,
      data: summary,
    };
  }
}

