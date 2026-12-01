import { Router } from 'express';
import { AuthController } from '../controllers/auth.controller';
import { AttendanceController } from '../controllers/attendance.controller';
import { NotificationController } from '../controllers/notification.controller';
import { authenticateJWT, requireRole } from '../middleware/auth';

const router = Router();

// Authentication Routes
router.post('/auth/register', AuthController.register);
router.post('/auth/login', AuthController.login);
router.post('/auth/reset-password', AuthController.resetPassword);
router.post('/auth/change-password', authenticateJWT, AuthController.changePassword);
router.get('/auth/me', authenticateJWT, AuthController.me);
router.put('/auth/profile', authenticateJWT, AuthController.updateProfile);
router.delete('/auth/profile', authenticateJWT, AuthController.deleteProfile);

// Meta dropdowns for forms
router.get('/meta', authenticateJWT, AttendanceController.getMeta);
router.post('/meta/subjects', authenticateJWT, requireRole('TEACHER', 'ADMIN'), AttendanceController.createSubject);

// Session Routes
router.post(
  '/attendance/sessions',
  authenticateJWT,
  requireRole('TEACHER', 'ADMIN'),
  AttendanceController.createSession
);
router.get('/attendance/sessions/active', authenticateJWT, AttendanceController.getActiveSessions);
router.post(
  '/attendance/sessions/:id/end',
  authenticateJWT,
  requireRole('TEACHER', 'ADMIN'),
  AttendanceController.endSession
);
router.get('/attendance/session/:sessionId', authenticateJWT, AttendanceController.getSessionLiveView);
router.post(
  '/attendance/sessions/:sessionId/approve/:studentId',
  authenticateJWT,
  requireRole('TEACHER', 'ADMIN'),
  AttendanceController.approvePendingAttendance
);
router.post(
  '/attendance/sessions/:sessionId/approve-all',
  authenticateJWT,
  requireRole('TEACHER', 'ADMIN'),
  AttendanceController.approveAllPendingAttendance
);
router.post(
  '/attendance/sessions/:sessionId/reject/:studentId',
  authenticateJWT,
  requireRole('TEACHER', 'ADMIN'),
  AttendanceController.rejectPendingAttendance
);

// Face Registration & Verification Routes
router.post('/face/register', authenticateJWT, requireRole('STUDENT'), AttendanceController.registerFace);
router.get('/face/status', authenticateJWT, requireRole('STUDENT'), AttendanceController.getFaceStatus);

// Student Attendance Verification & Analytics Routes
router.post(
  '/attendance/verify',
  authenticateJWT,
  requireRole('STUDENT'),
  AttendanceController.verifyAttendance
);
router.get('/attendance/student/:studentId', authenticateJWT, AttendanceController.getStudentAttendance);
router.get(
  '/attendance/subjects/available',
  authenticateJWT,
  requireRole('STUDENT'),
  AttendanceController.getAvailableSubjects
);
router.post(
  '/attendance/student/enroll',
  authenticateJWT,
  requireRole('STUDENT'),
  AttendanceController.enrollInSubject
);

// Reports & Low Attendance Indicators
router.get('/reports/attendance', authenticateJWT, requireRole('TEACHER', 'ADMIN'), AttendanceController.getClassReport);
router.get(
  '/reports/low-attendance',
  authenticateJWT,
  requireRole('TEACHER', 'ADMIN'),
  AttendanceController.getLowAttendanceReport
);

// AI Attendance Agent Route
router.post('/agent/chat', authenticateJWT, AttendanceController.processAgentChat);

// Automated Notification Dispatcher & System Metrics Routes
router.get(
  '/notifications/defaulters',
  authenticateJWT,
  requireRole('TEACHER', 'ADMIN'),
  NotificationController.getDefaulters
);
router.post(
  '/notifications/dispatch-defaulters',
  authenticateJWT,
  requireRole('TEACHER', 'ADMIN'),
  NotificationController.dispatchDefaulters
);
router.get(
  '/notifications/history',
  authenticateJWT,
  requireRole('TEACHER', 'ADMIN'),
  NotificationController.getHistory
);
router.post(
  '/notifications/test-dispatch',
  authenticateJWT,
  requireRole('TEACHER', 'ADMIN'),
  NotificationController.sendTestNotification
);
router.get('/system/metrics', authenticateJWT, NotificationController.getSystemMetrics);

export default router;

