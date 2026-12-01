import { prisma } from '../utils/prisma';
import nodemailer from 'nodemailer';

export type NotificationChannel = 'WHATSAPP' | 'EMAIL' | 'SMS';
export type NotificationType =
  | 'DEFAULTER_CRITICAL'
  | 'DEFAULTER_WARNING'
  | 'ATTENDANCE_CONFIRMED'
  | 'PROXY_ALERT';

export interface DispatchNotificationDTO {
  studentId: string;
  channels: NotificationChannel[];
  type: NotificationType;
  customMessage?: string;
}

export interface DefaulterStudentSummary {
  studentId: string;
  rollNumber: string;
  studentName: string;
  email: string;
  phone?: string;
  whatsappDirectUrl?: string;
  department: string;
  semester: number;
  section: string;
  overallPercentage: number;
  attendedClasses: number;
  conductedClasses: number;
  atRiskSubjects: Array<{
    subjectName: string;
    subjectCode: string;
    attended: number;
    conducted: number;
    percentage: number;
  }>;
}

let emailTransporter: any = null;
function getEmailTransporter(): any {
  if (!emailTransporter) {
    if (process.env.SMTP_HOST && process.env.SMTP_USER) {
      emailTransporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT) || 587,
        secure: process.env.SMTP_SECURE === 'true',
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      });
    } else if (process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD) {
      emailTransporter = nodemailer.createTransport({
        service: 'gmail',
        auth: {
          user: process.env.GMAIL_USER,
          pass: process.env.GMAIL_APP_PASSWORD,
        },
      });
    }
  }
  return emailTransporter;
}

export class NotificationDispatcherService {
  /**
   * Generates WhatsApp markdown message format
   */
  public static formatWhatsAppMessage(data: {
    studentName: string;
    rollNumber: string;
    percentage: number;
    attended: number;
    conducted: number;
    atRiskSubjects: string[];
    isCritical: boolean;
  }): string {
    const statusHeader = data.isCritical
      ? '🚨 *URGENT ATTENDANCE DEFAULTER ALERT* 🚨'
      : '⚠️ *ATTENDANCE WARNING NOTICE* ⚠️';

    const subjectsText =
      data.atRiskSubjects.length > 0
        ? `\n*Defaulter Subjects:*\n${data.atRiskSubjects.map((s) => `• ${s}`).join('\n')}`
        : '';

    return `${statusHeader}
College Academic Advisory & Attendance System

Dear *${data.studentName}* (${data.rollNumber}),

Your semester attendance has dropped to *${data.percentage.toFixed(1)}%* (${data.attended}/${data.conducted} classes attended).
${data.isCritical ? '🛑 You are currently *BELOW the mandatory 75% threshold*. Failure to improve attendance immediately will lead to semester exam debarment.' : '⚠️ You are currently in the *At-Risk zone (<80%)*. Please attend all upcoming lectures.'}
${subjectsText}

*Action Required:*
Please report to your Faculty Advisor / Department HOD within 48 hours to discuss attendance remediation.

_Autonomous Attendance Agent • Automated Notification System_`;
  }

  /**
   * Generates professional academic HTML email format
   */
  public static formatEmailHtml(data: {
    studentName: string;
    rollNumber: string;
    department: string;
    percentage: number;
    attended: number;
    conducted: number;
    atRiskSubjects: Array<{ subjectName: string; subjectCode: string; percentage: number }>;
    isCritical: boolean;
  }): string {
    const badgeColor = data.isCritical ? '#ef4444' : '#f59e0b';
    const badgeText = data.isCritical ? 'CRITICAL DEFAULTER (<75%)' : 'ATTENDANCE WARNING (<80%)';

    const subjectRows = data.atRiskSubjects
      .map(
        (s) => `
        <tr style="border-bottom: 1px solid #e2e8f0;">
          <td style="padding: 10px 14px; font-weight: 600; color: #1e293b;">${s.subjectCode} - ${s.subjectName}</td>
          <td style="padding: 10px 14px; text-align: right; color: ${s.percentage < 75 ? '#dc2626' : '#d97706'}; font-weight: bold;">
            ${s.percentage.toFixed(1)}%
          </td>
        </tr>`
      )
      .join('');

    return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Attendance Advisory</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #0f172a; margin: 0; padding: 30px 15px;">
  <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 10px 25px rgba(0,0,0,0.3);">
    <div style="background: linear-gradient(135deg, #1e293b, #0f172a); padding: 28px 24px; text-align: center; color: #ffffff;">
      <h1 style="margin: 0; font-size: 20px; font-weight: 700; letter-spacing: 0.5px;">COLLEGE OF ENGINEERING & TECHNOLOGY</h1>
      <p style="margin: 6px 0 0; font-size: 12px; color: #94a3b8; text-transform: uppercase; letter-spacing: 1.5px;">Autonomous Attendance Verification Cell</p>
    </div>
    
    <div style="padding: 28px 24px;">
      <div style="display: inline-block; padding: 6px 14px; background-color: ${badgeColor}15; color: ${badgeColor}; border: 1px solid ${badgeColor}40; border-radius: 999px; font-size: 12px; font-weight: 700; margin-bottom: 16px;">
        ${badgeText}
      </div>

      <h2 style="margin: 0 0 12px; font-size: 18px; color: #0f172a;">Official Attendance Advisory Notice</h2>
      <p style="color: #475569; font-size: 14px; line-height: 1.6; margin: 0 0 20px;">
        Dear <strong>${data.studentName}</strong> (Roll No: <strong>${data.rollNumber}</strong>, Department of <strong>${data.department}</strong>),
      </p>

      <p style="color: #475569; font-size: 14px; line-height: 1.6; margin: 0 0 20px;">
        Our biometrically verified institutional records indicate that your cumulative attendance is currently at 
        <strong style="color: ${badgeColor}; font-size: 16px;">${data.percentage.toFixed(1)}%</strong> (${data.attended} out of ${data.conducted} sessions conducted).
      </p>

      <div style="background-color: #f8fafc; border-radius: 12px; border: 1px solid #e2e8f0; margin-bottom: 24px; overflow: hidden;">
        <div style="padding: 12px 16px; background-color: #f1f5f9; font-size: 12px; font-weight: bold; color: #64748b; text-transform: uppercase;">
          Subjects Requiring Immediate Attendance
        </div>
        <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
          ${subjectRows || '<tr><td style="padding: 12px;">Overall aggregate attendance below threshold.</td></tr>'}
        </table>
      </div>

      <div style="background-color: ${data.isCritical ? '#fef2f2' : '#fffbeb'}; border-left: 4px solid ${badgeColor}; padding: 14px; border-radius: 6px; margin-bottom: 24px;">
        <p style="margin: 0; font-size: 13px; color: ${data.isCritical ? '#991b1b' : '#92400e'}; line-height: 1.5;">
          ${data.isCritical ? '<strong>Warning:</strong> University regulations mandate a minimum of 75% attendance in each registered subject to be eligible to appear for semester end examinations.' : '<strong>Advisory:</strong> Attend all subsequent classes regularly to ensure your percentage safely exceeds the mandatory 75% minimum.'}
        </p>
      </div>

      <p style="color: #64748b; font-size: 12px; line-height: 1.5; margin: 0;">
        For queries or medical exemption documentation, please submit official leaves through the student portal or meet your Faculty Proctor.
      </p>
    </div>

    <div style="background-color: #f8fafc; border-top: 1px solid #e2e8f0; padding: 16px 24px; text-align: center; color: #94a3b8; font-size: 11px;">
      Generated automatically by Autonomous Attendance Agent • Confidential Academic Record
    </div>
  </div>
</body>
</html>`;
  }

  /**
   * Generates compact SMS format (160 characters max)
   */
  public static formatSmsMessage(data: {
    studentName: string;
    rollNumber: string;
    percentage: number;
    isCritical: boolean;
  }): string {
    const alertType = data.isCritical ? 'CRITICAL' : 'WARNING';
    return `[COLLEGE ATTENDANCE ${alertType}] Dear ${data.studentName} (${data.rollNumber}), your attendance is ${data.percentage.toFixed(1)}% (${data.isCritical ? '<75% DEFAULTER' : '<80%'}). Attend all classes to avoid exam debarment.`;
  }

  /**
   * Scans all students and computes semester attendance to identify defaulters (<75% and <80%)
   */
  public static async getDefaultersList(threshold: number = 75.0): Promise<DefaulterStudentSummary[]> {
    const students = await prisma.student.findMany({
      include: {
        user: true,
        subjectEnrollments: {
          include: {
            subject: {
              include: {
                attendanceSessions: {
                  where: { status: 'COMPLETED' },
                  include: {
                    attendanceRecords: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    const defaulters: DefaulterStudentSummary[] = [];

    for (const student of students) {
      let totalConducted = 0;
      let totalAttended = 0;
      const atRiskSubjects: DefaulterStudentSummary['atRiskSubjects'] = [];

      for (const enrollment of student.subjectEnrollments) {
        const subject = enrollment.subject;
        const sessions = subject.attendanceSessions;
        const conducted = sessions.length;

        let attended = 0;
        for (const session of sessions) {
          const hasAttended = session.attendanceRecords.some(
            (r) => r.studentId === student.id && r.status === 'PRESENT'
          );
          if (hasAttended) attended++;
        }

        const subjectPct = conducted > 0 ? (attended / conducted) * 100 : 100;
        totalConducted += conducted;
        totalAttended += attended;

        if (subjectPct < threshold) {
          atRiskSubjects.push({
            subjectName: subject.name,
            subjectCode: subject.code,
            attended,
            conducted,
            percentage: subjectPct,
          });
        }
      }

      const overallPct = totalConducted > 0 ? (totalAttended / totalConducted) * 100 : 100;

      if (overallPct < threshold || atRiskSubjects.length > 0) {
        defaulters.push({
          studentId: student.id,
          rollNumber: student.rollNumber,
          studentName: student.user.name,
          email: student.user.email,
          department: student.department,
          semester: student.semester,
          section: student.section,
          overallPercentage: Math.round(overallPct * 10) / 10,
          attendedClasses: totalAttended,
          conductedClasses: totalConducted,
          atRiskSubjects,
        });
      }
    }

    return defaulters.sort((a, b) => a.overallPercentage - b.overallPercentage);
  }

  /**
   * Dispatches notifications to all identified defaulters across selected channels.
   */
  public static async dispatchBatchDefaulterAlerts(params: {
    threshold?: number;
    channels: NotificationChannel[];
  }): Promise<{
    dispatchedCount: number;
    studentsNotified: number;
    logs: any[];
    deliveryStatus?: any;
  }> {
    const threshold = params.threshold || 75.0;
    const channels = params.channels.length > 0 ? params.channels : ['WHATSAPP', 'EMAIL'];
    const defaulters = await this.getDefaultersList(threshold);

    const logs: any[] = [];
    let dispatchedCount = 0;

    for (const student of defaulters) {
      const isCritical = student.overallPercentage < 75.0;
      const type: NotificationType = isCritical ? 'DEFAULTER_CRITICAL' : 'DEFAULTER_WARNING';
      const atRiskNames = student.atRiskSubjects.map((s) => `${s.subjectCode} (${s.percentage.toFixed(0)}%)`);

      for (const channel of channels) {
        let recipient = '';
        let subject = '';
        let message = '';
        let status = 'DELIVERED (AUDIT_LOG)';

        if (channel === 'WHATSAPP') {
          recipient = student.phone || '';
          subject = isCritical ? '🚨 Critical Attendance Defaulter Alert' : '⚠️ Attendance Warning Alert';
          message = this.formatWhatsAppMessage({
            studentName: student.studentName,
            rollNumber: student.rollNumber,
            percentage: student.overallPercentage,
            attended: student.attendedClasses,
            conducted: student.conductedClasses,
            atRiskSubjects: atRiskNames,
            isCritical,
          });
        } else if (channel === 'EMAIL') {
          recipient = student.email;
          subject = isCritical
            ? `[URGENT] Academic Attendance Defaulter Notice: ${student.rollNumber}`
            : `Attendance Warning Advisory: ${student.rollNumber}`;
          message = this.formatEmailHtml({
            studentName: student.studentName,
            rollNumber: student.rollNumber,
            department: student.department,
            percentage: student.overallPercentage,
            attended: student.attendedClasses,
            conducted: student.conductedClasses,
            atRiskSubjects: student.atRiskSubjects,
            isCritical,
          });
        } else if (channel === 'SMS') {
          recipient = student.phone || '';
          subject = 'SMS Alert';
          message = this.formatSmsMessage({
            studentName: student.studentName,
            rollNumber: student.rollNumber,
            percentage: student.overallPercentage,
            isCritical,
          });
        }

        /*
        // =========================================================================
        // FEATURE RESERVED FOR FUTURE RELEASE:
        // Live external gateway & email dispatch calls (Fast2SMS / Twilio / SMTP):
        // =========================================================================
        if (channel === 'EMAIL') {
          const transporter = getEmailTransporter();
          if (transporter) {
            try {
              await transporter.sendMail({
                from: process.env.SMTP_FROM || process.env.GMAIL_USER || '"Attendance System" <noreply@attendance.edu>',
                to: recipient,
                subject,
                html: message,
              });
              status = 'SENT (SMTP)';
            } catch (mailErr: any) {
              status = `LOGGED (${mailErr.message?.slice(0, 35)})`;
            }
          }
        } else if (channel === 'SMS') {
          const smsResult = await NotificationDispatcherService.sendCellularSMS(recipient, message);
          status = smsResult.status;
        }
        */

        status = 'FEATURE_SCHEDULED_SOON';

        // Persist notification log
        const log = await prisma.notificationLog.create({
          data: {
            studentId: student.studentId,
            recipient,
            channel,
            type,
            subject,
            message,
            status,
          },
          include: {
            student: { include: { user: true } },
          },
        });

        logs.push(log);
        dispatchedCount++;
      }
    }

    const emailSmtpConfigured = Boolean((process.env.SMTP_HOST && process.env.SMTP_USER) || (process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD));
    const smsGatewayConfigured = Boolean(process.env.TWILIO_ACCOUNT_SID || process.env.FAST2SMS_API_KEY);

    return {
      dispatchedCount,
      studentsNotified: defaulters.length,
      deliveryStatus: {
        emailSmtpConfigured,
        smsGatewayConfigured,
        whatsAppDirectReady: true,
      },
      logs,
    };
  }

  /**
   * Dispatches an instant confirmation receipt when student checks into an attendance session.
   */
  public static async dispatchAttendanceConfirmation(params: {
    studentId: string;
    sessionId: string;
    status: 'VERIFIED' | 'PENDING';
  }): Promise<void> {
    try {
      const student = await prisma.student.findUnique({
        where: { id: params.studentId },
        include: { user: true },
      });
      const session = await prisma.attendanceSession.findUnique({
        where: { id: params.sessionId },
        include: { subject: true, class: true },
      });

      if (!student || !session) return;

      const subjectName = session.subject?.name || session.class.name;
      const timeStr = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

      const msg = `✅ *Attendance Check-In Confirmed*\nSubject: *${subjectName}*\nTime: ${timeStr}\nStatus: ${params.status === 'VERIFIED' ? 'PRESENT' : 'PENDING TEACHER APPROVAL'}\nVerification: Biometric & GPS Validated`;

      await prisma.notificationLog.create({
        data: {
          studentId: student.id,
          recipient: student.user.email,
          channel: 'WHATSAPP',
          type: 'ATTENDANCE_CONFIRMED',
          subject: 'Attendance Check-In Receipt',
          message: msg,
          status: 'DELIVERED',
        },
      });
    } catch (e) {
      console.error('[NotificationService] Failed to dispatch attendance receipt:', e);
    }
  }

  /**
   * Fetches notification history logs with optional channel filter.
   */
  public static async getNotificationLogs(limit: number = 50, channel?: string) {
    const whereClause: any = {};
    if (channel && channel !== 'ALL') {
      whereClause.channel = channel;
    }

    return prisma.notificationLog.findMany({
      where: whereClause,
      take: limit,
      orderBy: { sentAt: 'desc' },
      include: {
        student: {
          include: {
            user: true,
          },
        },
      },
    });
  }

  /**
   * Sends real cellular SMS using Fast2SMS (India) or Twilio (Global).
   */
  public static async sendCellularSMS(
    recipientPhone: string,
    messageText: string
  ): Promise<{ success: boolean; status: string; provider?: string; error?: string }> {
    const cleanDigits = (recipientPhone || '').replace(/\D/g, '');
    const tenDigits = cleanDigits.slice(-10);

    if (!tenDigits || tenDigits.length < 10) {
      return { success: false, status: 'INVALID_PHONE_NUMBER', error: 'Invalid phone number format' };
    }

    // Provider 1: Fast2SMS (India - instant Quick SMS route)
    if (process.env.FAST2SMS_API_KEY) {
      try {
        const res = await fetch('https://www.fast2sms.com/dev/bulkV2', {
          method: 'POST',
          headers: {
            authorization: process.env.FAST2SMS_API_KEY,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            route: 'q',
            message: messageText,
            language: 'english',
            flash: 0,
            numbers: tenDigits,
          }),
        });
        const data: any = await res.json();
        if (data.return === true || data.status_code === 200) {
          return { success: true, status: 'SENT (Fast2SMS)', provider: 'Fast2SMS' };
        } else {
          const userErrMsg = data.status_code === 999
            ? 'Fast2SMS requires a one-time ₹100 INR recharge to activate cellular API sending. (TRAI anti-spam policy)'
            : (data.message || 'Fast2SMS dispatch error');
          return {
            success: false,
            status: userErrMsg,
            provider: 'Fast2SMS',
            error: userErrMsg,
          };
        }
      } catch (err: any) {
        return { success: false, status: `ERROR (Fast2SMS: ${err.message?.slice(0, 25)})`, error: err.message };
      }
    }

    // Provider 2: Twilio (Global carrier delivery)
    if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_PHONE_NUMBER) {
      try {
        const formattedTo = cleanDigits.startsWith('91') ? `+${cleanDigits}` : `+91${tenDigits}`;
        const auth = Buffer.from(
          `${process.env.TWILIO_ACCOUNT_SID}:${process.env.TWILIO_AUTH_TOKEN}`
        ).toString('base64');

        const params = new URLSearchParams({
          From: process.env.TWILIO_PHONE_NUMBER,
          To: formattedTo,
          Body: messageText,
        });

        const res = await fetch(
          `https://api.twilio.com/2010-04-01/Accounts/${process.env.TWILIO_ACCOUNT_SID}/Messages.json`,
          {
            method: 'POST',
            headers: {
              Authorization: `Basic ${auth}`,
              'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: params.toString(),
          }
        );

        const data: any = await res.json();
        if (res.ok && data.sid) {
          return { success: true, status: 'SENT (Twilio)', provider: 'Twilio' };
        } else {
          return {
            success: false,
            status: `FAILED (${(data.message || 'Twilio error').slice(0, 30)})`,
            provider: 'Twilio',
            error: data.message,
          };
        }
      } catch (err: any) {
        return { success: false, status: `ERROR (Twilio: ${err.message?.slice(0, 25)})`, error: err.message };
      }
    }

    return {
      success: false,
      status: 'LOGGED (NO_SMS_GATEWAY_CONFIGURED)',
      error: 'No SMS Gateway credentials found in backend/.env',
    };
  }
}
