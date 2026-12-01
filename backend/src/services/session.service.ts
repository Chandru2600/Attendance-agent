import { prisma } from '../utils/prisma';
import { UltrasonicService } from './ultrasonic.service';
import { SystemCacheService } from './cache.service';
import crypto from 'crypto';

export interface CreateSessionDTO {
  teacherId: string;
  classId: string;
  subjectId: string;
  section: string;
  durationMinutes: number;
  latitude: number;
  longitude: number;
  allowedRadius: number;
}

export class AttendanceSessionService {
  /**
   * Creates a new active attendance session.
   */
  public static async createSession(data: CreateSessionDTO) {
    const startTime = new Date();
    const endTime = new Date(startTime.getTime() + data.durationMinutes * 60 * 1000);

    const now = new Date();
    // Auto-complete any expired active sessions first
    await prisma.attendanceSession.updateMany({
      where: {
        status: 'ACTIVE',
        endTime: { lte: now },
      },
      data: { status: 'COMPLETED' },
    });

    // Disallow starting a new session if there is already an ongoing active session for this subject
    const existingActive = await prisma.attendanceSession.findFirst({
      where: {
        subjectId: data.subjectId,
        status: 'ACTIVE',
        endTime: { gt: now },
      },
      include: {
        subject: true,
        class: true,
      },
    });

    if (existingActive) {
      throw new Error(
        `An attendance session for "${existingActive.subject?.name || 'this subject'}" is already running in ${existingActive.class?.name || 'class'} (Section ${existingActive.section}). You must conclude the current session before starting a new one.`
      );
    }

    const classSessionSeed = `${data.classId}-${data.subjectId}-${data.teacherId}-${startTime.getTime()}-${crypto.randomUUID()}`;
    const sessionAcousticToken = UltrasonicService.generateSessionToken(classSessionSeed).token;

    const session = await prisma.attendanceSession.create({
      data: {
        teacherId: data.teacherId,
        classId: data.classId,
        subjectId: data.subjectId,
        section: data.section,
        startTime,
        endTime,
        latitude: data.latitude,
        longitude: data.longitude,
        allowedRadius: data.allowedRadius,
        status: 'ACTIVE',
        ultrasonicToken: sessionAcousticToken,
      },
      include: {
        class: true,
        subject: true,
        teacher: { include: { user: true } },
      },
    });

    // Invalidate prefix and cache the fresh session with TTL
    SystemCacheService.invalidatePrefix('session:');
    SystemCacheService.set(`session:${session.id}`, session, data.durationMinutes * 60);

    return session;
  }

  /**
   * Gets session details by ID.
   */
  public static async getSessionById(sessionId: string) {
    let session = await prisma.attendanceSession.findUnique({
      where: { id: sessionId },
      include: {
        class: true,
        subject: true,
        teacher: { include: { user: true } },
        attendanceRecords: {
          include: { student: { include: { user: true } } },
        },
        verificationAttempts: {
          include: { student: { include: { user: true } } },
        },
      },
    });

    if (session && !session.ultrasonicToken) {
      const { token } = UltrasonicService.generateSessionToken(session.id);
      session = await prisma.attendanceSession.update({
        where: { id: session.id },
        data: { ultrasonicToken: token },
        include: {
          class: true,
          subject: true,
          teacher: { include: { user: true } },
          attendanceRecords: {
            include: { student: { include: { user: true } } },
          },
          verificationAttempts: {
            include: { student: { include: { user: true } } },
          },
        },
      });
    }

    return session;
  }

  /**
   * Fetches active sessions relevant to a student's class and section.
   */
  public static async getActiveSessionsForStudent(studentId: string) {
    const student = await prisma.student.findUnique({
      where: { id: studentId },
      include: { enrollments: true, subjectEnrollments: true },
    });

    if (!student) return [];

    const now = new Date();

    // Auto-complete sessions whose endTime has passed
    await prisma.attendanceSession.updateMany({
      where: {
        status: 'ACTIVE',
        endTime: { lte: now },
      },
      data: { status: 'COMPLETED' },
    });

    const classIds = student.enrollments.map((e) => e.classId);
    const subjectIds = student.subjectEnrollments.map((e) => e.subjectId);

    const activeSessions = await prisma.attendanceSession.findMany({
      where: {
        status: 'ACTIVE',
        endTime: { gt: now },
        OR: [
          { subjectId: { in: subjectIds } },
          { classId: { in: classIds }, section: student.section },
        ],
      },
      include: {
        class: true,
        subject: true,
        teacher: { include: { user: true } },
        attendanceRecords: {
          where: { studentId },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return activeSessions.map((session) => ({
      ...session,
      alreadyMarked: session.attendanceRecords.length > 0,
    }));
  }

  /**
   * Fetches all active sessions globally.
   */
  public static async getActiveSessions() {
    const now = new Date();
    await prisma.attendanceSession.updateMany({
      where: {
        status: 'ACTIVE',
        endTime: { lte: now },
      },
      data: { status: 'COMPLETED' },
    });

    return prisma.attendanceSession.findMany({
      where: { status: 'ACTIVE' },
      include: {
        class: true,
        subject: true,
        teacher: { include: { user: true } },
      },
    });
  }

  /**
   * Manually ends an attendance session.
   */
  public static async endSession(sessionId: string) {
    SystemCacheService.invalidate(`session:${sessionId}`);
    SystemCacheService.invalidatePrefix('session:');
    return prisma.attendanceSession.update({
      where: { id: sessionId },
      data: { status: 'COMPLETED' },
    });
  }
}
