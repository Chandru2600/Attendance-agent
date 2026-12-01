export interface User {
  id: string;
  name: string;
  email: string;
  collegeId: string;
  role: 'TEACHER' | 'STUDENT' | 'ADMIN';
  department: string;
  phoneNumber?: string;
  parentPhone?: string;
  semester?: number;
  section?: string;
  studentId?: string;
  teacherId?: string;
  hasRegisteredFace?: boolean;
}

export interface AttendanceSession {
  id: string;
  teacherId: string;
  classId: string;
  subjectId: string;
  section: string;
  startTime: string;
  endTime: string;
  latitude: number;
  longitude: number;
  allowedRadius: number;
  status: 'ACTIVE' | 'COMPLETED' | 'CANCELLED';
  alreadyMarked?: boolean;
  class?: { id: string; name: string; section: string };
  subject?: { id: string; code: string; name: string };
  teacher?: { user: { name: string } };
}

export interface VerificationResponse {
  status: 'VERIFIED' | 'REJECTED';
  attendance: 'PRESENT' | 'ABSENT';
  message: string;
  gps: {
    verified: boolean;
    distanceMeters: number;
    allowedRadius: number;
  };
  face: {
    verified: boolean;
    similarity: number;
  };
  liveness: {
    verified: boolean;
    score: number;
  };
  duplicate: boolean;
  failureReason?: string;
}

export interface SubjectAttendance {
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  conducted: number;
  attended: number;
  missed: number;
  percentage: number;
}

export interface StudentSemesterSummary {
  studentId: string;
  studentName: string;
  rollNumber: string;
  overallConducted: number;
  overallAttended: number;
  overallMissed: number;
  overallPercentage: number;
  isLowAttendance: boolean;
  subjects: SubjectAttendance[];
}

export interface AttendanceHistoryRecord {
  id: string;
  checkInTime: string;
  status: 'PRESENT' | 'ABSENT';
  gpsVerified: boolean;
  gpsDistance: number;
  faceVerified: boolean;
  faceSimilarity: number;
  livenessVerified: boolean;
  verificationStatus: string;
  subject: { code: string; name: string };
  class: { name: string; section: string };
}

export interface SessionTrendItem {
  sessionId: string;
  session: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  attendanceRate: number;
  present: number;
  absent: number;
  date: string;
  status: string;
}

export interface ClassSemesterReport {
  classId: string;
  totalStudents: number;
  totalSessions: number;
  averagePercentage: number;
  highestPercentage: number;
  lowestPercentage: number;
  lowAttendanceCount: number;
  threshold: number;
  lowAttendanceStudents: Array<{
    studentId: string;
    name: string;
    rollNumber: string;
    percentage: number;
    attended: number;
    conducted: number;
  }>;
  studentSummaries: StudentSemesterSummary[];
  sessionTrends: SessionTrendItem[];
}
