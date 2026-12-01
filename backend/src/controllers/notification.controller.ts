import { Request, Response } from 'express';
import { NotificationDispatcherService, NotificationChannel } from '../services/notification.service';
import { SystemCacheService } from '../services/cache.service';

export class NotificationController {
  /**
   * Returns list of defaulters with calculated percentages and preview data.
   */
  public static async getDefaulters(req: Request, res: Response): Promise<void> {
    try {
      const threshold = req.query.threshold ? parseFloat(req.query.threshold as string) : 75.0;
      const defaulters = await NotificationDispatcherService.getDefaultersList(threshold);
      res.json({
        success: true,
        count: defaulters.length,
        threshold,
        defaulters,
      });
    } catch (error: any) {
      console.error('[NotificationController] getDefaulters error:', error);
      res.status(500).json({ error: error.message || 'Failed to fetch defaulters' });
    }
  }

  /**
   * Dispatches automated alerts to defaulters across selected channels (WhatsApp, Email, SMS).
   */
  public static async dispatchDefaulters(req: Request, res: Response): Promise<void> {
    try {
      const threshold = req.body.threshold ? parseFloat(req.body.threshold) : 75.0;
      const channels: NotificationChannel[] = req.body.channels || ['WHATSAPP', 'EMAIL'];

      const result = await NotificationDispatcherService.dispatchBatchDefaulterAlerts({
        threshold,
        channels,
      });

      res.json({
        success: true,
        message: `Successfully dispatched ${result.dispatchedCount} notification(s) to ${result.studentsNotified} defaulter student(s).`,
        ...result,
      });
    } catch (error: any) {
      console.error('[NotificationController] dispatchDefaulters error:', error);
      res.status(500).json({ error: error.message || 'Failed to dispatch defaulter notifications' });
    }
  }

  /**
   * Returns notification delivery history logs.
   */
  public static async getHistory(req: Request, res: Response): Promise<void> {
    try {
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 50;
      const channel = req.query.channel as string;

      const logs = await NotificationDispatcherService.getNotificationLogs(limit, channel);
      res.json({
        success: true,
        count: logs.length,
        logs,
      });
    } catch (error: any) {
      console.error('[NotificationController] getHistory error:', error);
      res.status(500).json({ error: error.message || 'Failed to fetch notification history' });
    }
  }

  /**
   * Returns real-time system performance metrics (cache hit rate, memory, concurrency).
   */
  public static async getSystemMetrics(req: Request, res: Response): Promise<void> {
    try {
      const metrics = SystemCacheService.getMetrics();
      res.json({
        success: true,
        metrics,
      });
    } catch (error: any) {
      console.error('[NotificationController] getSystemMetrics error:', error);
      res.status(500).json({ error: error.message || 'Failed to fetch system metrics' });
    }
  }

  /**
   * Dispatches or drafts a live test alert to a custom phone number or email.
   */
  public static async sendTestNotification(req: Request, res: Response): Promise<void> {
    try {
      const { phone, email, channel = 'WHATSAPP', studentName = 'Test Student' } = req.body;

      if (channel === 'SMS') {
        const smsMessage = NotificationDispatcherService.formatSmsMessage({
          studentName,
          rollNumber: 'DEMO2026',
          percentage: 64.5,
          isCritical: true,
        });

        const smsResult = await NotificationDispatcherService.sendCellularSMS(phone, smsMessage);

        res.json({
          success: smsResult.success,
          channel: 'SMS',
          phone,
          status: smsResult.status,
          provider: smsResult.provider,
          error: smsResult.error,
          message: smsMessage,
          instructions: smsResult.success
            ? `Cellular SMS dispatched via ${smsResult.provider}!`
            : smsResult.error || 'Configure FAST2SMS_API_KEY or Twilio in backend/.env to transmit cellular SMS.',
        });
        return;
      }

      // Default: WhatsApp
      const message = NotificationDispatcherService.formatWhatsAppMessage({
        studentName,
        rollNumber: 'DEMO2026',
        percentage: 64.5,
        attended: 14,
        conducted: 22,
        atRiskSubjects: ['22UAIE721 Applied AI (62%)', '22CS401 Machine Learning (66%)'],
        isCritical: true,
      });

      let cleanDigits = (phone || '').replace(/\D/g, '');
      if (cleanDigits.length === 10) cleanDigits = '91' + cleanDigits;
      const whatsappDirectUrl = cleanDigits ? `https://wa.me/${cleanDigits}?text=${encodeURIComponent(message)}` : null;

      res.json({
        success: true,
        channel: 'WHATSAPP',
        phone,
        email,
        whatsappDirectUrl,
        message,
        instructions: whatsappDirectUrl
          ? 'Click the direct link to open WhatsApp with the formatted alert ready to send.'
          : 'Please provide a valid phone number for WhatsApp test.',
      });
    } catch (error: any) {
      console.error('[NotificationController] sendTestNotification error:', error);
      res.status(500).json({ error: error.message || 'Failed to dispatch test notification' });
    }
  }
}
