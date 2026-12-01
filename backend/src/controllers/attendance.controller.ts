import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth';
import { AttendanceSessionService } from '../services/session.service';
import { AttendanceVerificationService } from '../services/verification.service';
import { AttendanceLogService } from '../services/attendance.service';
import { FaceRecognitionService } from '../services/face.service';
import { ReportService } from '../services/report.service';
import { AIAgentService } from '../services/aiAgent.service';
import { prisma } from '../utils/prisma';
import { SDMCET_DEPARTMENTS, findDepartmentConfig } from '../config/departments';

export class AttendanceController {
  /**
   * Teacher starts attendance session.
   */
  public static async createSession(req: AuthenticatedRequest, res: Response) {
    try {
      const { classId, subjectId, section, durationMinutes, latitude, longitude, allowedRadius } = req.body;

      const teacher = await prisma.teacher.findUnique({
        where: { userId: req.user!.id },
      });

      if (!teacher) {
        return res.status(403).json({ error: 'Teacher profile required to start attendance session.' });
      }

      const session = await AttendanceSessionService.createSession({
        teacherId: teacher.id,
        classId,
        subjectId,
        section: section || 'A',
        durationMinutes: parseInt(durationMinutes) || 15,
        latitude: parseFloat(latitude),
        longitude: parseFloat(longitude),
        allowedRadius: parseFloat(allowedRadius) || 50,
      });

      // Broadcast session event if socket server available
      const io = req.app.get('io');
      if (io) {
        io.emit('SESSION_CREATED', session);
      }

      return res.status(201).json(session);
    } catch (err: any) {
      return res.status(400).json({ error: err.message });
    }
  }

  /**
   * Fetch active sessions for student or teacher.
   */
  public static async getActiveSessions(req: AuthenticatedRequest, res: Response) {
    try {
      if (req.user?.role === 'STUDENT') {
        const student = await prisma.student.findUnique({
          where: { userId: req.user.id },
        });
        if (!student) return res.status(404).json({ error: 'Student profile missing.' });
        const sessions = await AttendanceSessionService.getActiveSessionsForStudent(student.id);
        return res.status(200).json(sessions);
      }

      const sessions = await AttendanceSessionService.getActiveSessions();
      return res.status(200).json(sessions);
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  /**
   * End attendance session manually.
   */
  public static async endSession(req: AuthenticatedRequest, res: Response) {
    try {
      const { id } = req.params;
      const session = await AttendanceSessionService.endSession(id);

      const io = req.app.get('io');
      if (io) io.emit('SESSION_ENDED', { sessionId: id });

      return res.status(200).json(session);
    } catch (err: any) {
      return res.status(400).json({ error: err.message });
    }
  }

  /**
   * Student submits attendance verification request.
   */
  public static async verifyAttendance(req: AuthenticatedRequest, res: Response) {
    try {
      const { sessionId, gpsData, faceEmbedding, imageBase64, livenessData, ultrasonicToken, audioDetected } = req.body;

      const student = await prisma.student.findUnique({
        where: { userId: req.user!.id },
      });

      if (!student) {
        return res.status(403).json({ error: 'Student profile required.' });
      }

      const result = await AttendanceVerificationService.verifyAndMarkAttendance({
        studentId: student.id,
        sessionId,
        gpsData,
        faceEmbedding,
        imageBase64,
        livenessData,
        ultrasonicToken,
        audioDetected: Boolean(audioDetected),
      });

      // Broadcast update to real-time live attendance feed
      const io = req.app.get('io');
      if (io) {
        io.emit('ATTENDANCE_EVENT', {
          sessionId,
          studentId: student.id,
          result,
        });
      }

      // Return 200 with evaluation payload (status: 'VERIFIED' or 'REJECTED')
      return res.status(200).json(result);
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  /**
   * Student registers face embedding profile.
   */
  public static async registerFace(req: AuthenticatedRequest, res: Response) {
    try {
      const { embedding, imageBase64, images, qualityScore } = req.body;

      const student = await prisma.student.findUnique({
        where: { userId: req.user!.id },
      });

      if (!student) return res.status(403).json({ error: 'Student profile required.' });

      if (!embedding && !imageBase64 && (!images || Object.keys(images).length === 0)) {
        return res.status(400).json({ error: 'Valid face image or multi-angle images required.' });
      }

      const profile = await FaceRecognitionService.registerFaceProfile(
        student.id,
        embedding,
        imageBase64,
        qualityScore || 0.98,
        images
      );

      return res.status(200).json({
        message: 'Face profile registered successfully using deep ResNet-34 face recognition.',
        profileId: profile.id,
      });
    } catch (err: any) {
      return res.status(400).json({ error: err.message });
    }
  }

  /**
   * Check student face registration status.
   */
  public static async getFaceStatus(req: AuthenticatedRequest, res: Response) {
    try {
      const student = await prisma.student.findUnique({
        where: { userId: req.user!.id },
        include: { faceProfile: true },
      });

      if (!student) return res.status(404).json({ error: 'Student not found.' });

      let isRegistered = false;
      if (student.faceProfile) {
        try {
          const parsed = JSON.parse(student.faceProfile.embedding);
          const isSingleResnet = Array.isArray(parsed) && typeof parsed[0] === 'number' && parsed.length === 128;
          const isMultiResnet =
            parsed &&
            typeof parsed === 'object' &&
            ((parsed.center && Array.isArray(parsed.center) && parsed.center.length === 128) ||
              (parsed.left && Array.isArray(parsed.left) && parsed.left.length === 128) ||
              (parsed.right && Array.isArray(parsed.right) && parsed.right.length === 128));

          isRegistered = Boolean(isSingleResnet || isMultiResnet);
        } catch {
          isRegistered = false;
        }
      }

      return res.status(200).json({
        registered: isRegistered,
        registeredAt: isRegistered ? student.faceProfile?.registeredAt : null,
        qualityScore: isRegistered ? student.faceProfile?.qualityScore : null,
      });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  /**
   * Get student semester attendance summary.
   */
  public static async getStudentAttendance(req: AuthenticatedRequest, res: Response) {
    try {
      let { studentId } = req.params;

      if (!studentId || studentId === 'me') {
        const student = await prisma.student.findUnique({
          where: { userId: req.user!.id },
        });
        if (!student) return res.status(404).json({ error: 'Student not found.' });
        studentId = student.id;
      }

      const summary = await AttendanceLogService.getStudentSemesterAttendance(studentId);
      const history = await AttendanceLogService.getStudentAttendanceHistory(studentId);
      const attempts = await AttendanceLogService.getStudentVerificationAttempts(studentId);

      return res.status(200).json({ summary, history, attempts });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  /**
   * Get available subjects for student's current semester.
   */
  public static async getAvailableSubjects(req: AuthenticatedRequest, res: Response) {
    try {
      const student = await prisma.student.findUnique({
        where: { userId: req.user!.id },
      });
      if (!student) return res.status(404).json({ error: 'Student profile not found.' });

      const subjects = await AttendanceLogService.getAvailableSubjectsForStudent(
        student.id,
        student.semester
      );
      return res.status(200).json(subjects);
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  /**
   * Enroll logged-in student into a subject.
   */
  public static async enrollInSubject(req: AuthenticatedRequest, res: Response) {
    try {
      const { subjectId } = req.body;
      if (!subjectId) return res.status(400).json({ error: 'Subject ID is required.' });

      const student = await prisma.student.findUnique({
        where: { userId: req.user!.id },
      });
      if (!student) return res.status(404).json({ error: 'Student profile not found.' });

      const result = await AttendanceLogService.enrollInSubject(student.id, subjectId);
      return res.status(200).json(result);
    } catch (err: any) {
      return res.status(400).json({ error: err.message });
    }
  }

  /**
   * Live attendance view for a specific session.
   */
  public static async getSessionLiveView(req: AuthenticatedRequest, res: Response) {
    try {
      const { sessionId } = req.params;
      const session = await AttendanceSessionService.getSessionById(sessionId);

      if (!session) return res.status(404).json({ error: 'Session not found.' });

      // Get enrolled students
      const enrollments = await prisma.classEnrollment.findMany({
        where: { classId: session.classId },
        include: { student: { include: { user: true } } },
      });

      const recordsMap = new Map(session.attendanceRecords.map((r) => [r.studentId, r]));
      const attemptsMap = new Map(session.verificationAttempts.map((a) => [a.studentId, a]));

      const studentStatuses = enrollments.map((e) => {
        const student = e.student;
        const record = recordsMap.get(student.id);
        const lastAttempt = attemptsMap.get(student.id);

        let status = 'PENDING';
        if (record) {
          if (record.status === 'PRESENT' || record.verificationStatus === 'VERIFIED') {
            status = 'PRESENT';
          } else if (record.verificationStatus === 'PENDING') {
            status = 'PENDING_APPROVAL';
          } else if (record.status === 'ABSENT' || record.verificationStatus === 'REJECTED') {
            status = 'REJECTED';
          }
        } else if (lastAttempt && lastAttempt.finalStatus === 'REJECTED') {
          status = 'REJECTED';
        }

        return {
          studentId: student.id,
          name: student.user.name,
          rollNumber: student.rollNumber,
          gpsVerified: record ? record.gpsVerified : lastAttempt ? lastAttempt.gpsVerified : false,
          gpsDistance: record ? record.gpsDistance : lastAttempt ? lastAttempt.gpsDistance : 0,
          faceVerified: record ? record.faceVerified : lastAttempt ? lastAttempt.faceVerified : false,
          livenessVerified: record ? record.livenessVerified : lastAttempt ? lastAttempt.livenessVerified : false,
          audioVerified: record ? record.audioVerified : lastAttempt ? Boolean((lastAttempt as any).audioVerified) : false,
          teacherApproved: record ? record.teacherApproved : false,
          faceSimilarity: record ? record.faceSimilarity : lastAttempt ? lastAttempt.faceSimilarity : 0,
          status,
          checkInTime: record?.checkInTime || null,
        };
      });

      const presentCount = studentStatuses.filter((s) => s.status === 'PRESENT').length;
      const rejectedCount = studentStatuses.filter((s) => s.status === 'REJECTED').length;
      const pendingCount = studentStatuses.filter((s) => s.status === 'PENDING').length;
      const pendingApprovalCount = studentStatuses.filter((s) => s.status === 'PENDING_APPROVAL').length;

      return res.status(200).json({
        session,
        totalEnrolled: enrollments.length,
        presentCount,
        rejectedCount,
        pendingCount,
        pendingApprovalCount,
        students: studentStatuses,
      });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  /**
   * Teacher reports endpoints.
   */
  public static async getClassReport(req: AuthenticatedRequest, res: Response) {
    try {
      const defaultClass = await prisma.class.findFirst();
      if (!defaultClass) return res.status(404).json({ error: 'No classes found.' });

      const report = await ReportService.getClassSemesterReport(defaultClass.id);
      return res.status(200).json(report);
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  public static async getLowAttendanceReport(req: AuthenticatedRequest, res: Response) {
    try {
      const threshold = req.query.threshold ? parseFloat(req.query.threshold as string) : undefined;
      const list = await ReportService.getLowAttendanceStudents(threshold);
      return res.status(200).json({ threshold: threshold || 75.0, count: list.length, students: list });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  /**
   * AI Attendance Agent Chat endpoint.
   */
  public static async processAgentChat(req: AuthenticatedRequest, res: Response) {
    try {
      const { message } = req.body;
      if (!message) return res.status(400).json({ error: 'Message content is required.' });

      const result = await AIAgentService.processNaturalLanguageQuery(message, req.user);
      return res.status(200).json(result);
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  /**
   * Meta lookup endpoint for classes and subjects (for session form dropdowns).
   */
  public static async getMeta(req: AuthenticatedRequest, res: Response) {
    try {
      const classes = await prisma.class.findMany({
        include: { semester: true },
        orderBy: [{ department: 'asc' }, { name: 'asc' }, { section: 'asc' }],
      });
      const subjects = await prisma.subject.findMany({
        orderBy: [{ department: 'asc' }, { semesterNumber: 'asc' }, { code: 'asc' }],
      });
      const semesters = await prisma.semester.findMany({
        orderBy: { name: 'asc' },
      });
      return res.status(200).json({ classes, subjects, semesters, departments: SDMCET_DEPARTMENTS });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  /**
   * Create a new subject for a department + semester (Teacher/Admin inline catalog creation).
   */
  public static async createSubject(req: AuthenticatedRequest, res: Response) {
    try {
      const { code, name, department, semesterNumber } = req.body;
      if (!code?.trim() || !name?.trim()) {
        return res.status(400).json({ error: 'Subject code and name are required.' });
      }

      const semNum = Number(semesterNumber) || 7;
      let fallbackDept = 'Artificial Intelligence & Machine Learning';
      if (!department && req.user?.id) {
        const teacher = await prisma.teacher.findUnique({ where: { userId: req.user.id } });
        if (teacher?.department) fallbackDept = teacher.department;
      }
      const deptConfig = findDepartmentConfig(department || fallbackDept);
      const deptName = deptConfig?.name || department?.trim() || fallbackDept;
      const cleanCode = code.trim().toUpperCase();
      const cleanName = name.trim();

      let semesterObj = await prisma.semester.findFirst({
        where: { name: { contains: `Semester ${semNum}` } },
      });
      if (!semesterObj) {
        semesterObj = await prisma.semester.create({
          data: {
            name: `Fall 2026 - Semester ${semNum}`,
            academicYear: '2026-2027',
            startDate: new Date('2026-08-01'),
            endDate: new Date('2026-12-31'),
            isActive: true,
          },
        });
      }

      let subject = await prisma.subject.findFirst({
        where: { code: cleanCode, department: deptName, semesterNumber: semNum },
      });

      if (!subject) {
        subject = await prisma.subject.create({
          data: {
            code: cleanCode,
            name: cleanName,
            department: deptName,
            semesterId: semesterObj.id,
            semesterNumber: semNum,
          },
        });

        // Auto-enroll existing students of this department & semester
        const matchingStudents = await prisma.student.findMany({
          where: { department: deptName, semester: semNum },
        });
        for (const s of matchingStudents) {
          await prisma.studentSubjectEnrollment.upsert({
            where: { studentId_subjectId: { studentId: s.id, subjectId: subject.id } },
            update: {},
            create: { studentId: s.id, subjectId: subject.id },
          });
        }
      }

      return res.status(201).json(subject);
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  /**
   * Teacher 1-Tap instant approval for student with acoustic signal missed.
   */
  public static async approvePendingAttendance(req: AuthenticatedRequest, res: Response) {
    try {
      const { sessionId, studentId } = req.params;

      const record = await AttendanceVerificationService.approvePendingAttendance(sessionId, studentId);

      const io = req.app.get('io');
      if (io) {
        io.emit('ATTENDANCE_EVENT', {
          sessionId,
          studentId,
          result: {
            status: 'VERIFIED',
            attendance: 'PRESENT',
            message: 'Teacher 1-Tap Approved',
          },
        });
        io.emit(`ATTENDANCE_APPROVED_${studentId}`, {
          sessionId,
          studentId,
          status: 'PRESENT',
          message: 'Teacher 1-Tap Approved',
        });
      }

      return res.status(200).json({
        message: 'Student attendance verified and marked PRESENT successfully via 1-Tap approval.',
        record,
      });
    } catch (err: any) {
      return res.status(400).json({ error: err.message });
    }
  }

  /**
   * Teacher 1-Tap instant bulk approval for all pending students in a session.
   */
  public static async approveAllPendingAttendance(req: AuthenticatedRequest, res: Response) {
    try {
      const { sessionId } = req.params;

      const records = await AttendanceVerificationService.approveAllPendingAttendance(sessionId);

      const io = req.app.get('io');
      if (io) {
        io.emit('ATTENDANCE_EVENT', {
          sessionId,
          bulk: true,
          count: records.length,
          result: {
            status: 'VERIFIED',
            attendance: 'PRESENT',
            message: 'All Pending Students Approved by Instructor',
          },
        });
        records.forEach((r: any) => {
          io.emit(`ATTENDANCE_APPROVED_${r.studentId}`, {
            sessionId,
            studentId: r.studentId,
            status: 'PRESENT',
            message: 'Instructor 1-Tap Approved',
          });
        });
      }

      return res.status(200).json({
        message: `Successfully approved ${records.length} pending attendance records.`,
        count: records.length,
        records,
      });
    } catch (err: any) {
      return res.status(400).json({ error: err.message });
    }
  }

  /**
   * Teacher rejection for pending attendance request.
   */
  public static async rejectPendingAttendance(req: AuthenticatedRequest, res: Response) {
    try {
      const { sessionId, studentId } = req.params;

      const record = await AttendanceVerificationService.rejectPendingAttendance(sessionId, studentId);

      const io = req.app.get('io');
      if (io) {
        io.emit('ATTENDANCE_EVENT', {
          sessionId,
          studentId,
          result: {
            status: 'REJECTED',
            attendance: 'ABSENT',
            message: 'Teacher Rejected',
          },
        });
        io.emit(`ATTENDANCE_REJECTED_${studentId}`, {
          sessionId,
          studentId,
          status: 'REJECTED',
          message: 'Teacher Rejected',
        });
      }

      return res.status(200).json({
        message: 'Student attendance request rejected.',
        record,
      });
    } catch (err: any) {
      return res.status(400).json({ error: err.message });
    }
  }
}
