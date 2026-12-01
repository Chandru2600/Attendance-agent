import { prisma } from '../utils/prisma';
import { GPSVerificationService } from './gps.service';
import { FaceRecognitionService } from './face.service';
import { LivenessService, LivenessChallengePayload } from './liveness.service';
import { UltrasonicService } from './ultrasonic.service';
import { SystemCacheService } from './cache.service';
import { NotificationDispatcherService } from './notification.service';

export interface VerifyAttendanceDTO {
  studentId: string;
  sessionId: string;
  gpsData: {
    latitude: number;
    longitude: number;
    accuracy: number;
  };
  faceEmbedding?: number[];
  imageBase64?: string;
  livenessData?: LivenessChallengePayload;
  ultrasonicToken?: string;
  audioDetected?: boolean;
}

export interface VerificationResponse {
  status: 'VERIFIED' | 'REJECTED' | 'PENDING_APPROVAL';
  attendance: 'PRESENT' | 'ABSENT' | 'PENDING';
  message: string;
  gps: {
    verified: boolean;
    distanceMeters: number;
    allowedRadius: number;
  };
  face: {
    verified: boolean;
    similarity: number;
    distance?: number;
  };
  liveness: {
    verified: boolean;
    score: number;
  };
  audio?: {
    verified: boolean;
    detected: boolean;
    reason?: string;
  };
  duplicate: boolean;
  failureReason?: string;
  canRetry?: boolean;
  attendanceRecord?: any;
}

export class AttendanceVerificationService {
  /**
   * Main deterministic verification pipeline combining 5 layers:
   * Session Validity -> Enrollment -> GPS -> Face Match -> Liveness -> Uniqueness
   */
  public static async verifyAndMarkAttendance(
    data: VerifyAttendanceDTO
  ): Promise<VerificationResponse> {
    const { studentId, sessionId, gpsData, faceEmbedding, livenessData } = data;

    // Concurrency Lock: prevent duplicate race condition
    const lockKey = `lock:verify:${studentId}:${sessionId}`;
    if (!SystemCacheService.acquireLock(lockKey)) {
      return this.reject(studentId, sessionId, 0, 0, 0, 'CONCURRENT_REQUEST', 'Attendance verification already in progress. Please wait.');
    }

    try {
      // Rate limiting: max 8 attempts per 5s
      const rateCheck = SystemCacheService.checkRateLimit(`verify:${studentId}`, 8, 5000);
      if (!rateCheck.allowed) {
        return this.reject(studentId, sessionId, 0, 0, 0, 'RATE_LIMITED', 'Too many requests. Please wait a moment before trying again.');
      }

      // Fetch session details (with cache acceleration)
      let session = SystemCacheService.get<any>(`session:${sessionId}`);
      if (!session) {
        session = await prisma.attendanceSession.findUnique({
          where: { id: sessionId },
          include: { class: true, subject: true },
        });
        if (session) {
          SystemCacheService.set(`session:${sessionId}`, session, 60);
        }
      }

    if (!session) {
      return this.reject(studentId, sessionId, 0, 0, 0, 'SESSION_NOT_FOUND', 'Attendance session does not exist.');
    }

    // Check 1 & 7: Session active and within time window
    const now = new Date();
    if (session.status !== 'ACTIVE' || now > session.endTime) {
      return this.reject(
        studentId,
        sessionId,
        0,
        0,
        0,
        'SESSION_EXPIRED',
        'Attendance session is no longer active.'
      );
    }

    // Check 2: Enrollment check
    const student = await prisma.student.findUnique({
      where: { id: studentId },
      include: { enrollments: true, subjectEnrollments: true, user: true },
    });

    if (!student) {
      return this.reject(studentId, sessionId, 0, 0, 0, 'STUDENT_NOT_FOUND', 'Student record not found.');
    }

    const isEnrolled =
      student.enrollments.some((e) => e.classId === session.classId) ||
      student.subjectEnrollments.some((e) => e.subjectId === session.subjectId);

    if (!isEnrolled) {
      return this.reject(
        studentId,
        sessionId,
        0,
        0,
        0,
        'NOT_ENROLLED',
        `Student is not enrolled in ${session.subject?.name || session.class.name}.`
      );
    }

    // Check 6: Duplicate check
    // Check 6: Duplicate check
    const existingRecord = await prisma.attendanceRecord.findUnique({
      where: {
        studentId_sessionId: {
          studentId,
          sessionId,
        },
      },
    });

    if (existingRecord) {
      if (existingRecord.verificationStatus === 'VERIFIED') {
        return {
          status: 'REJECTED',
          attendance: 'ABSENT',
          message: 'Your attendance has already been marked for this session.',
          gps: { verified: true, distanceMeters: existingRecord.gpsDistance, allowedRadius: session.allowedRadius },
          face: { verified: true, similarity: existingRecord.faceSimilarity },
          liveness: { verified: true, score: 0.95 },
          audio: { verified: existingRecord.audioVerified, detected: existingRecord.audioVerified },
          duplicate: true,
          failureReason: 'DUPLICATE_ATTENDANCE',
        };
      }

      if (existingRecord.verificationStatus === 'PENDING') {
        return {
          status: 'PENDING_APPROVAL',
          attendance: 'PENDING',
          message: 'Attendance verification is already pending teacher 1-tap approval.',
          gps: { verified: true, distanceMeters: existingRecord.gpsDistance, allowedRadius: session.allowedRadius },
          face: { verified: true, similarity: existingRecord.faceSimilarity },
          liveness: { verified: true, score: 0.95 },
          audio: { verified: false, detected: false, reason: 'ACOUSTIC_MISSED' },
          duplicate: false,
          attendanceRecord: existingRecord,
        };
      }
    }

    // Check 3: GPS verification
    const gpsResult = GPSVerificationService.verifyLocation(
      gpsData.latitude,
      gpsData.longitude,
      gpsData.accuracy,
      session.latitude,
      session.longitude,
      session.allowedRadius
    );

    // If outside the strict verification envelope but within reasonable indoor building drift (< 750m or device accuracy envelope),
    // mark as drift candidate so Face & Liveness can still be evaluated and routed to Teacher Approval
    // rather than rejecting students sitting inside concrete rooms or using Wi-Fi geolocation.
    const maxDriftEnvelope = Math.max(session.allowedRadius + (gpsResult.accuracy || 150) * 1.5, 750);
    const isGpsDriftCandidate =
      !gpsResult.verified &&
      gpsResult.distanceMeters <= maxDriftEnvelope;

    if (!gpsResult.verified && !isGpsDriftCandidate) {
      return this.reject(
        studentId,
        sessionId,
        gpsResult.distanceMeters,
        0,
        0,
        'OUTSIDE_RADIUS',
        `GPS Verification Failed: ${gpsResult.message}`,
        gpsResult
      );
    }

    // Check 4: Face recognition verification & Proxy Attendee Detection
    const faceResult = await FaceRecognitionService.verifyFace(studentId, faceEmbedding, (data as any).imageBase64);

    if (faceResult.isProxy) {
      return this.reject(
        studentId,
        sessionId,
        gpsResult.distanceMeters,
        faceResult.similarity,
        0,
        'PROXY_ATTENDANCE_DETECTED',
        faceResult.message,
        gpsResult,
        faceResult
      );
    }

    if (!faceResult.verified) {
      const isNoFace =
        faceResult.error === 'NO_FACE_DETECTED' ||
        faceResult.canRetry ||
        faceResult.message.toLowerCase().includes('no face detected');
      return this.reject(
        studentId,
        sessionId,
        gpsResult.distanceMeters,
        faceResult.similarity,
        0,
        isNoFace ? 'NO_FACE_DETECTED' : 'FACE_MISMATCH',
        faceResult.message,
        gpsResult,
        faceResult
      );
    }

    // Check 5: Liveness verification
    const livenessResult = LivenessService.verifyLiveness(livenessData || {});

    if (!livenessResult.verified) {
      return this.reject(
        studentId,
        sessionId,
        gpsResult.distanceMeters,
        faceResult.similarity,
        livenessResult.score,
        'LIVENESS_FAILED',
        `Liveness Verification Failed: ${livenessResult.message}`,
        gpsResult,
        faceResult,
        livenessResult
      );
    }

    // Check 7: Ultrasonic Acoustic Verification
    const expectedAudioToken =
      session.ultrasonicToken || UltrasonicService.generateSessionToken(session.id).token;

    const audioVerified = Boolean(
      data.audioDetected &&
        data.ultrasonicToken &&
        UltrasonicService.verifyToken(data.ultrasonicToken, expectedAudioToken)
    );

    // If audio is missed OR GPS had indoor drift (< 220m with Face & Liveness passed)
    // -> route to PENDING_APPROVAL for Teacher 1-Tap Approval
    if (!audioVerified || isGpsDriftCandidate) {
      const reason = isGpsDriftCandidate ? 'GPS_INDOOR_DRIFT' : 'ACOUSTIC_MISSED';
      const statusMsg = isGpsDriftCandidate
        ? `Biometric face verified! Classroom GPS detected ${gpsResult.distanceMeters}m away (±${Math.round(gpsResult.accuracy)}m accuracy) due to indoor attenuation. Routed to instructor for 1-tap approval.`
        : 'Face & GPS Verified! Ultrasonic acoustic signal missed. Awaiting Teacher 1-Tap Approval.';

      const pendingRecord = await prisma.attendanceRecord.upsert({
        where: {
          studentId_sessionId: {
            studentId,
            sessionId,
          },
        },
        create: {
          studentId,
          sessionId,
          subjectId: session.subjectId,
          classId: session.classId,
          semesterId: session.class.semesterId,
          date: new Date(),
          checkInTime: new Date(),
          status: 'PENDING',
          gpsVerified: !isGpsDriftCandidate,
          gpsDistance: gpsResult.distanceMeters,
          faceVerified: true,
          faceSimilarity: faceResult.similarity,
          livenessVerified: true,
          audioVerified: audioVerified,
          teacherApproved: false,
          verificationStatus: 'PENDING',
        },
        update: {
          status: 'PENDING',
          gpsVerified: !isGpsDriftCandidate,
          gpsDistance: gpsResult.distanceMeters,
          faceVerified: true,
          faceSimilarity: faceResult.similarity,
          livenessVerified: true,
          audioVerified: audioVerified,
          verificationStatus: 'PENDING',
        },
        include: {
          student: { include: { user: true } },
          subject: true,
          class: true,
        },
      });

      // Log attempt as PENDING
      await prisma.verificationAttempt.create({
        data: {
          studentId,
          sessionId,
          attemptTime: new Date(),
          gpsVerified: !isGpsDriftCandidate,
          gpsDistance: gpsResult.distanceMeters,
          faceVerified: true,
          faceSimilarity: faceResult.similarity,
          livenessVerified: true,
          audioVerified: audioVerified,
          finalStatus: 'PENDING',
          failureReason: reason,
        },
      });

      return {
        status: 'PENDING_APPROVAL',
        attendance: 'PENDING',
        message: statusMsg,
        gps: {
          verified: !isGpsDriftCandidate,
          distanceMeters: gpsResult.distanceMeters,
          allowedRadius: session.allowedRadius,
        },
        face: {
          verified: true,
          similarity: faceResult.similarity,
          distance: faceResult.distance,
        },
        liveness: {
          verified: true,
          score: livenessResult.score,
        },
        audio: {
          verified: audioVerified,
          detected: audioVerified,
          reason: !audioVerified ? 'ACOUSTIC_MISSED' : undefined,
        },
        duplicate: false,
        attendanceRecord: pendingRecord,
      };
    }

    // ALL CHECKS (GPS + Face + Liveness + Ultrasonic Audio) PASSED -> Mark PRESENT
    const record = await prisma.attendanceRecord.upsert({
      where: {
        studentId_sessionId: {
          studentId,
          sessionId,
        },
      },
      create: {
        studentId,
        sessionId,
        subjectId: session.subjectId,
        classId: session.classId,
        semesterId: session.class.semesterId,
        date: new Date(),
        checkInTime: new Date(),
        status: 'PRESENT',
        gpsVerified: true,
        gpsDistance: gpsResult.distanceMeters,
        faceVerified: true,
        faceSimilarity: faceResult.similarity,
        livenessVerified: true,
        audioVerified: true,
        teacherApproved: false,
        verificationStatus: 'VERIFIED',
      },
      update: {
        status: 'PRESENT',
        gpsVerified: true,
        gpsDistance: gpsResult.distanceMeters,
        faceVerified: true,
        faceSimilarity: faceResult.similarity,
        livenessVerified: true,
        audioVerified: true,
        verificationStatus: 'VERIFIED',
      },
      include: {
        student: { include: { user: true } },
        subject: true,
        class: true,
      },
    });

    // Log successful audit attempt
    await prisma.verificationAttempt.create({
      data: {
        studentId,
        sessionId,
        attemptTime: new Date(),
        gpsVerified: true,
        gpsDistance: gpsResult.distanceMeters,
        faceVerified: true,
        faceSimilarity: faceResult.similarity,
        livenessVerified: true,
        audioVerified: true,
        finalStatus: 'VERIFIED',
        failureReason: null,
      },
    });

    // Dispatch instant notification confirmation in background
    NotificationDispatcherService.dispatchAttendanceConfirmation({
      studentId,
      sessionId,
      status: 'VERIFIED',
    }).catch(() => {});

    return {
      status: 'VERIFIED',
      attendance: 'PRESENT',
      message: '✓ ATTENDANCE MARKED SUCCESSFULLY (Face + GPS + Ultrasonic Verified)',
      gps: {
        verified: true,
        distanceMeters: gpsResult.distanceMeters,
        allowedRadius: session.allowedRadius,
      },
      face: {
        verified: true,
        similarity: faceResult.similarity,
        distance: faceResult.distance,
      },
      liveness: {
        verified: true,
        score: livenessResult.score,
      },
      audio: {
        verified: true,
        detected: true,
      },
      duplicate: false,
      attendanceRecord: record,
    };
    } finally {
      SystemCacheService.releaseLock(lockKey);
    }
  }

  private static async reject(
    studentId: string,
    sessionId: string,
    gpsDistance: number,
    faceSimilarity: number,
    livenessScore: number,
    failureReason: string,
    message: string,
    gpsResult?: any,
    faceResult?: any,
    livenessResult?: any
  ): Promise<VerificationResponse> {
    // Audit attempt
    if (studentId && sessionId) {
      await prisma.verificationAttempt.create({
        data: {
          studentId,
          sessionId,
          attemptTime: new Date(),
          gpsVerified: gpsResult?.verified || false,
          gpsDistance: gpsDistance || 0,
          faceVerified: faceResult?.verified || false,
          faceSimilarity: faceSimilarity || 0,
          livenessVerified: livenessResult?.verified || false,
          finalStatus: 'REJECTED',
          failureReason,
        },
      }).catch(() => {});
    }

    const canRetry = Boolean(failureReason === 'NO_FACE_DETECTED' || faceResult?.canRetry);

    return {
      status: 'REJECTED',
      attendance: 'ABSENT',
      message,
      gps: {
        verified: gpsResult?.verified || false,
        distanceMeters: gpsDistance,
        allowedRadius: gpsResult?.allowedRadius || 50,
      },
      face: {
        verified: faceResult?.verified || false,
        similarity: faceSimilarity,
      },
      liveness: {
        verified: livenessResult?.verified || false,
        score: livenessScore,
      },
      duplicate: false,
      failureReason,
      canRetry,
    };
  }

  /**
   * Teacher 1-tap bulk approval for all pending students in a session.
   */
  public static async approveAllPendingAttendance(sessionId: string) {
    const pendingRecords = await prisma.attendanceRecord.findMany({
      where: {
        sessionId,
        verificationStatus: 'PENDING',
      },
      include: {
        student: { include: { user: true } },
      },
    });

    const approved = [];
    for (const record of pendingRecords) {
      const updated = await prisma.attendanceRecord.update({
        where: { id: record.id },
        data: {
          status: 'PRESENT',
          verificationStatus: 'VERIFIED',
          teacherApproved: true,
          checkInTime: new Date(),
        },
        include: {
          student: { include: { user: true } },
          subject: true,
          class: true,
        },
      });

      await prisma.verificationAttempt.create({
        data: {
          studentId: record.studentId,
          sessionId,
          attemptTime: new Date(),
          gpsVerified: record.gpsVerified,
          gpsDistance: record.gpsDistance,
          faceVerified: record.faceVerified,
          faceSimilarity: record.faceSimilarity,
          livenessVerified: record.livenessVerified,
          audioVerified: record.audioVerified,
          finalStatus: 'VERIFIED',
          failureReason: 'TEACHER_BULK_APPROVED',
        },
      });

      approved.push(updated);
    }

    return approved;
  }

  /**
   * Teacher 1-tap approval for students whose acoustic signal was missed,
   * but whose Face and GPS are verified.
   */
  public static async approvePendingAttendance(sessionId: string, studentId: string) {
    const record = await prisma.attendanceRecord.findUnique({
      where: {
        studentId_sessionId: { studentId, sessionId },
      },
      include: {
        student: { include: { user: true } },
        session: true,
      },
    });

    if (!record) {
      throw new Error('Attendance record not found.');
    }

    const updated = await prisma.attendanceRecord.update({
      where: { id: record.id },
      data: {
        status: 'PRESENT',
        verificationStatus: 'VERIFIED',
        teacherApproved: true,
        checkInTime: new Date(),
      },
      include: {
        student: { include: { user: true } },
        subject: true,
        class: true,
      },
    });

    // Update or create verification attempt audit
    await prisma.verificationAttempt.create({
      data: {
        studentId,
        sessionId,
        attemptTime: new Date(),
        gpsVerified: record.gpsVerified,
        gpsDistance: record.gpsDistance,
        faceVerified: record.faceVerified,
        faceSimilarity: record.faceSimilarity,
        livenessVerified: record.livenessVerified,
        audioVerified: false,
        finalStatus: 'VERIFIED',
        failureReason: 'TEACHER_1TAP_APPROVED',
      },
    });

    return updated;
  }

  /**
   * Teacher rejection for pending attendance request.
   */
  public static async rejectPendingAttendance(sessionId: string, studentId: string) {
    const record = await prisma.attendanceRecord.findUnique({
      where: {
        studentId_sessionId: { studentId, sessionId },
      },
    });

    if (!record) {
      throw new Error('Attendance record not found.');
    }

    const updated = await prisma.attendanceRecord.update({
      where: { id: record.id },
      data: {
        status: 'ABSENT',
        verificationStatus: 'REJECTED',
        teacherApproved: false,
      },
      include: {
        student: { include: { user: true } },
      },
    });

    await prisma.verificationAttempt.create({
      data: {
        studentId,
        sessionId,
        attemptTime: new Date(),
        gpsVerified: record.gpsVerified,
        gpsDistance: record.gpsDistance,
        faceVerified: record.faceVerified,
        faceSimilarity: record.faceSimilarity,
        livenessVerified: record.livenessVerified,
        audioVerified: false,
        finalStatus: 'REJECTED',
        failureReason: 'TEACHER_REJECTED',
      },
    });

    return updated;
  }
}
