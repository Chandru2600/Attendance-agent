import { prisma } from '../utils/prisma';
import { AttendanceLogService } from './attendance.service';
import { config } from '../config';

export class ReportService {
  /**
   * Generates class-wide semester attendance report.
   */
  public static async getClassSemesterReport(classId: string) {
    const enrollments = await prisma.classEnrollment.findMany({
      where: { classId },
      include: { student: { include: { user: true } } },
    });

    const studentSummaries = await Promise.all(
      enrollments.map((e) =>
        AttendanceLogService.getStudentSemesterAttendance(e.studentId)
      )
    );

    const totalStudents = studentSummaries.length;
    let sumPercentage = 0;
    let highestPercentage = 0;
    let lowestPercentage = 100;

    const lowAttendanceList: any[] = [];

    studentSummaries.forEach((summary) => {
      sumPercentage += summary.overallPercentage;
      if (summary.overallPercentage > highestPercentage) highestPercentage = summary.overallPercentage;
      if (summary.overallPercentage < lowestPercentage) lowestPercentage = summary.overallPercentage;

      if (summary.overallConducted > 0 && summary.overallPercentage < config.lowAttendanceThreshold) {
        lowAttendanceList.push({
          studentId: summary.studentId,
          name: summary.studentName,
          rollNumber: summary.rollNumber,
          percentage: summary.overallPercentage,
          attended: summary.overallAttended,
          conducted: summary.overallConducted,
        });
      }
    });

    // Fetch real sessions to build real session-by-session trend data
    const sessions = await prisma.attendanceSession.findMany({
      where: {
        classId,
        status: { in: ['COMPLETED', 'ACTIVE'] },
      },
      include: {
        subject: true,
        attendanceRecords: {
          where: { status: 'PRESENT' },
        },
      },
      orderBy: { startTime: 'asc' },
    });

    // If no sessions held yet, average attendance is 0%
    const averagePercentage =
      totalStudents > 0 && sessions.length > 0
        ? Math.round((sumPercentage / totalStudents) * 100) / 100
        : 0;

    const sessionTrends = sessions.map((s, idx) => {
      const present = s.attendanceRecords.length;
      const absent = Math.max(0, totalStudents - present);
      const rate = totalStudents > 0 ? Math.round((present / totalStudents) * 10000) / 100 : 0;
      const dateStr = new Date(s.startTime).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      });

      return {
        sessionId: s.id,
        session: `S-${(idx + 1).toString().padStart(2, '0')} (${dateStr})`,
        subjectId: s.subject.id,
        subjectCode: s.subject.code,
        subjectName: s.subject.name,
        attendanceRate: rate,
        present,
        absent,
        date: s.startTime,
        status: s.status,
      };
    });

    const peakSessionRate = sessionTrends.length > 0
      ? Math.max(...sessionTrends.map((st) => st.attendanceRate))
      : averagePercentage;

    return {
      classId,
      totalStudents,
      totalSessions: sessions.length,
      averagePercentage,
      highestPercentage: peakSessionRate,
      lowestPercentage: totalStudents > 0 ? lowestPercentage : 0,
      lowAttendanceCount: lowAttendanceList.length,
      threshold: config.lowAttendanceThreshold,
      lowAttendanceStudents: lowAttendanceList.sort((a, b) => a.percentage - b.percentage),
      studentSummaries,
      sessionTrends,
    };
  }

  /**
   * Retrieves all students across the institution with low attendance.
   */
  public static async getLowAttendanceStudents(customThreshold?: number) {
    const threshold = customThreshold ?? config.lowAttendanceThreshold;
    const students = await prisma.student.findMany({
      select: { id: true },
    });

    const summaries = await Promise.all(
      students.map((s) => AttendanceLogService.getStudentSemesterAttendance(s.id))
    );

    return summaries
      .filter((s) => s.overallPercentage < threshold)
      .sort((a, b) => a.overallPercentage - b.overallPercentage);
  }
}
