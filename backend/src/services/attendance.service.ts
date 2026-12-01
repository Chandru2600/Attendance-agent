import { prisma } from '../utils/prisma';
import { config } from '../config';

export interface SubjectAttendanceSummary {
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  conducted: number;
  attended: number;
  missed: number;
  percentage: number;
}

export interface StudentSemesterAttendance {
  studentId: string;
  studentName: string;
  rollNumber: string;
  overallConducted: number;
  overallAttended: number;
  overallMissed: number;
  overallPercentage: number;
  isLowAttendance: boolean;
  subjects: SubjectAttendanceSummary[];
}

export class AttendanceLogService {
  /**
   * Calculates semester attendance log and percentage breakdown for a student.
   * Only counts subjects that the student has actively enrolled in!
   * Formula: Percentage = (Attended / Conducted) * 100
   */
  public static async getStudentSemesterAttendance(
    studentId: string
  ): Promise<StudentSemesterAttendance> {
    const student = await prisma.student.findUnique({
      where: { id: studentId },
      include: {
        user: true,
        subjectEnrollments: {
          include: { subject: true },
        },
      },
    });

    if (!student) {
      throw new Error('Student not found');
    }

    // Get student's verified attendance records
    const records = await prisma.attendanceRecord.findMany({
      where: {
        studentId,
        status: 'PRESENT',
      },
    });

    const recordsBySession = new Set(records.map((r) => r.sessionId));
    const enrolledSubjects = student.subjectEnrollments;

    // If student has not enrolled in any subjects yet, return 0 across the board
    if (enrolledSubjects.length === 0) {
      return {
        studentId: student.id,
        studentName: student.user.name,
        rollNumber: student.rollNumber,
        overallConducted: 0,
        overallAttended: 0,
        overallMissed: 0,
        overallPercentage: 100.0,
        isLowAttendance: false,
        subjects: [],
      };
    }

    let overallConducted = 0;
    let overallAttended = 0;

    const subjects: SubjectAttendanceSummary[] = await Promise.all(
      enrolledSubjects.map(async (enr) => {
        const sub = enr.subject;

        // Only count sessions conducted for this subject since the student enrolled,
        // or where the student has an attendance record
        const sessions = await prisma.attendanceSession.findMany({
          where: {
            subjectId: sub.id,
            status: { in: ['ACTIVE', 'COMPLETED'] },
            OR: [
              { createdAt: { gte: enr.enrolledAt } },
              { id: { in: Array.from(recordsBySession) } },
            ],
          },
        });

        const conducted = sessions.length;
        const attended = sessions.filter((s) => recordsBySession.has(s.id)).length;
        const missed = Math.max(0, conducted - attended);
        const percentage =
          conducted > 0
            ? Math.round((attended / conducted) * 10000) / 100
            : 100.0;

        overallConducted += conducted;
        overallAttended += attended;

        return {
          subjectId: sub.id,
          subjectCode: sub.code,
          subjectName: sub.name,
          conducted,
          attended,
          missed,
          percentage,
        };
      })
    );

    const overallMissed = Math.max(0, overallConducted - overallAttended);
    const overallPercentage =
      overallConducted > 0
        ? Math.round((overallAttended / overallConducted) * 10000) / 100
        : 100.0;

    const isLowAttendance =
      overallConducted > 0 && overallPercentage < config.lowAttendanceThreshold;

    return {
      studentId: student.id,
      studentName: student.user.name,
      rollNumber: student.rollNumber,
      overallConducted,
      overallAttended,
      overallMissed,
      overallPercentage,
      isLowAttendance,
      subjects,
    };
  }

  /**
   * Retrieves available subjects for student's semester.
   */
  public static async getAvailableSubjectsForStudent(studentId: string, semesterNumber: number) {
    const student = await prisma.student.findUnique({
      where: { id: studentId },
      include: { subjectEnrollments: true },
    });

    if (!student) throw new Error('Student not found');

    const enrolledSet = new Set(student.subjectEnrollments.map((e) => e.subjectId));

    // Fetch subjects belonging to the student's department AND semester
    const subjects = await prisma.subject.findMany({
      where: {
        department: student.department,
        semesterNumber: semesterNumber || student.semester || 7,
      },
      include: {
        attendanceSessions: {
          take: 1,
          orderBy: { createdAt: 'desc' },
          include: { teacher: { include: { user: true } } },
        },
      },
      orderBy: { code: 'asc' },
    });

    return subjects.map((sub) => {
      const instructorName =
        sub.attendanceSessions[0]?.teacher?.user?.name || 'Department Faculty';

      return {
        id: sub.id,
        code: sub.code,
        name: sub.name,
        department: sub.department,
        semesterNumber: sub.semesterNumber,
        instructor: instructorName,
        isEnrolled: enrolledSet.has(sub.id),
      };
    });
  }

  /**
   * Enrolls student in a subject.
   */
  public static async enrollInSubject(studentId: string, subjectId: string) {
    const student = await prisma.student.findUnique({
      where: { id: studentId },
    });
    if (!student) throw new Error('Student not found');

    const subject = await prisma.subject.findUnique({
      where: { id: subjectId },
    });
    if (!subject) throw new Error('Subject not found');

    const enrollment = await prisma.studentSubjectEnrollment.upsert({
      where: {
        studentId_subjectId: {
          studentId,
          subjectId,
        },
      },
      update: {},
      create: {
        studentId,
        subjectId,
        enrolledAt: new Date(),
      },
    });

    // Also auto-enroll in default class for this semester if available
    const semClass = await prisma.class.findFirst({
      where: { semesterId: subject.semesterId },
    });
    if (semClass) {
      await prisma.classEnrollment.upsert({
        where: {
          studentId_classId: {
            studentId,
            classId: semClass.id,
          },
        },
        update: {},
        create: {
          studentId,
          classId: semClass.id,
        },
      }).catch(() => {});
    }

    return {
      message: `Enrolled successfully in ${subject.name} (${subject.code}).`,
      enrollment,
    };
  }

  /**
   * Retrieves student date-wise attendance history for all conducted sessions,
   * explicitly indicating both PRESENT and ABSENT sessions with date.
   */
  public static async getStudentAttendanceHistory(studentId: string) {
    const student = await prisma.student.findUnique({
      where: { id: studentId },
      include: {
        subjectEnrollments: {
          include: { subject: true },
        },
      },
    });

    if (!student) return [];

    const enrolledSubjectIds = student.subjectEnrollments.map((e) => e.subjectId);

    // 1. Fetch all conducted/active sessions for enrolled subjects
    const allSessions = await prisma.attendanceSession.findMany({
      where: {
        subjectId: { in: enrolledSubjectIds },
        status: { in: ['COMPLETED', 'ACTIVE'] },
      },
      include: {
        subject: true,
        class: true,
        teacher: { include: { user: true } },
      },
      orderBy: { startTime: 'desc' },
    });

    // 2. Fetch all student attendance records
    const records = await prisma.attendanceRecord.findMany({
      where: { studentId },
      include: {
        subject: true,
        class: true,
        session: {
          include: {
            teacher: { include: { user: true } },
          },
        },
      },
      orderBy: { checkInTime: 'desc' },
    });

    const recordBySessionId = new Map(records.map((r) => [r.sessionId, r]));

    // 3. Unify into complete chronological attendance log showing both PRESENT and ABSENT
    const history = allSessions.map((session) => {
      const record = recordBySessionId.get(session.id);

      let status: 'PRESENT' | 'ABSENT' | 'PENDING' = 'ABSENT';
      if (record) {
        if (record.status === 'PRESENT' || record.verificationStatus === 'VERIFIED') {
          status = 'PRESENT';
        } else if (record.verificationStatus === 'PENDING') {
          status = 'PENDING';
        } else {
          status = 'ABSENT';
        }
      }

      return {
        id: record?.id || `absent_${session.id}_${studentId}`,
        sessionId: session.id,
        date: record?.checkInTime || session.startTime,
        checkInTime: record?.checkInTime || null,
        sessionStartTime: session.startTime,
        sessionEndTime: session.endTime,
        status,
        verificationStatus: record?.verificationStatus || (status === 'PRESENT' ? 'VERIFIED' : 'ABSENT'),
        gpsVerified: record ? record.gpsVerified : false,
        gpsDistance: record ? record.gpsDistance : null,
        faceVerified: record ? record.faceVerified : false,
        faceSimilarity: record ? record.faceSimilarity : null,
        audioVerified: record ? record.audioVerified : false,
        teacherApproved: record ? record.teacherApproved : false,
        subject: session.subject,
        class: session.class,
        teacherName: session.teacher?.user?.name || 'Instructor',
      };
    });

    // Also include any records for sessions outside the active/completed query (edge cases)
    const mappedIds = new Set(allSessions.map((s) => s.id));
    for (const r of records) {
      if (!mappedIds.has(r.sessionId)) {
        history.push({
          id: r.id,
          sessionId: r.sessionId,
          date: r.checkInTime || r.date,
          checkInTime: r.checkInTime,
          sessionStartTime: r.session?.startTime || r.checkInTime,
          sessionEndTime: r.session?.endTime || r.checkInTime,
          status: (r.status as any) || 'PRESENT',
          verificationStatus: r.verificationStatus,
          gpsVerified: r.gpsVerified,
          gpsDistance: r.gpsDistance,
          faceVerified: r.faceVerified,
          faceSimilarity: r.faceSimilarity,
          audioVerified: r.audioVerified,
          teacherApproved: r.teacherApproved,
          subject: r.subject,
          class: r.class,
          teacherName: r.session?.teacher?.user?.name || 'Instructor',
        });
      }
    }

    // Sort newest date first
    history.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    return history;
  }

  /**
   * Retrieves verification audit attempts for a student.
   */
  public static async getStudentVerificationAttempts(studentId: string) {
    return prisma.verificationAttempt.findMany({
      where: { studentId },
      include: {
        session: { include: { subject: true } },
      },
      orderBy: { attemptTime: 'desc' },
    });
  }
}
