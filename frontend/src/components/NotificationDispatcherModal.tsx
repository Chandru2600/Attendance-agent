import React, { useState, useEffect } from 'react';
import {
  X,
  Send,
  Bell,
  CheckCircle2,
  AlertTriangle,
  Mail,
  MessageSquare,
  Smartphone,
  Activity,
  History,
  RefreshCw,
  Clock,
  Sparkles,
  Users,
} from 'lucide-react';
import { api } from '../services/api';

interface NotificationDispatcherModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const NotificationDispatcherModal: React.FC<NotificationDispatcherModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'dispatch' | 'history' | 'metrics'>('dispatch');
  const [threshold, setThreshold] = useState<number>(75);
  const [selectedChannels, setSelectedChannels] = useState<string[]>(['WHATSAPP', 'EMAIL']);
  const [defaulters, setDefaulters] = useState<any[]>([]);
  const [historyLogs, setHistoryLogs] = useState<any[]>([]);
  const [systemMetrics, setSystemMetrics] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [dispatching, setDispatching] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);
  const [previewChannel, setPreviewChannel] = useState<'WHATSAPP' | 'EMAIL' | 'SMS'>('WHATSAPP');

  /*
  // =========================================================================
  // RESERVED FOR FUTURE RELEASE: DIRECT DEVICE TEST DISPATCHERS
  // Uncomment when live carrier gateway / SMTP integration is finalized.
  // =========================================================================
  const [testPhone, setTestPhone] = useState('');
  const [testSending, setTestSending] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);

  const handleSendTestWhatsApp = async () => { ... };
  const handleSendTestSMS = async () => { ... };
  */

  useEffect(() => {
    if (isOpen) {
      loadDefaulters();
      loadHistory();
      loadMetrics();
    }
  }, [isOpen, threshold]);

  const loadDefaulters = async () => {
    setLoading(true);
    try {
      const res = await api.getDefaulters(threshold);
      setDefaulters(res.defaulters || []);
    } catch (e) {
      console.error('Failed to load defaulters:', e);
    } finally {
      setLoading(false);
    }
  };

  const loadHistory = async () => {
    try {
      const res = await api.getNotificationHistory(50);
      setHistoryLogs(res.logs || []);
    } catch (e) {
      console.error('Failed to load history:', e);
    }
  };

  const loadMetrics = async () => {
    try {
      const res = await api.getSystemMetrics();
      setSystemMetrics(res.metrics || null);
    } catch (e) {
      console.error('Failed to load metrics:', e);
    }
  };

  const toggleChannel = (channel: string) => {
    if (selectedChannels.includes(channel)) {
      if (selectedChannels.length === 1) return; // keep at least 1
      setSelectedChannels(selectedChannels.filter((c) => c !== channel));
    } else {
      setSelectedChannels([...selectedChannels, channel]);
    }
  };

  const handleDispatch = async () => {
    if (defaulters.length === 0) {
      setStatusMsg({ type: 'error', text: 'No defaulters found below the selected threshold.' });
      return;
    }

    setDispatching(true);
    setStatusMsg(null);

    /*
    // =========================================================================
    // FEATURE RESERVED FOR FUTURE RELEASE:
    // Live multi-channel telecom & email dispatching logic is preserved below:
    // =========================================================================
    try {
      const res = await api.dispatchDefaulters(selectedChannels, threshold);
      let extraNotice = '';
      if (selectedChannels.includes('WHATSAPP')) {
        extraNotice += ' Click "Open WhatsApp" on any student below for instant 1-tap delivery.';
      }
      if (selectedChannels.includes('EMAIL') && !res.deliveryStatus?.emailSmtpConfigured) {
        extraNotice += ' (Add GMAIL_USER & GMAIL_APP_PASSWORD in backend/.env for live email inbox delivery).';
      }
      setStatusMsg({
        type: 'success',
        text: `✓ Processed ${res.dispatchedCount} notification(s) across ${selectedChannels.join(', ')} for ${res.studentsNotified} students!${extraNotice}`,
      });
      loadHistory();
      loadMetrics();
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message || 'Failed to dispatch notifications.' });
    } finally {
      setDispatching(false);
    }
    */

    // Display coming soon message to user:
    setTimeout(() => {
      setDispatching(false);
      setStatusMsg({
        type: 'info',
        text: '🚀 Automated Message Dispatching will be implemented soon! Live WhatsApp, SMS & Email gateway integration is currently in progress for the upcoming release.',
      });
    }, 500);
  };

  if (!isOpen) return null;

  const sampleStudent = defaulters[0] || {
    studentName: 'Rahul Verma',
    rollNumber: '22AI014',
    overallPercentage: 68.5,
    department: 'Artificial Intelligence',
    attendedClasses: 14,
    conductedClasses: 22,
    atRiskSubjects: [{ subjectCode: '22UAIE721', subjectName: 'Applied AI', percentage: 65.0 }],
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md overflow-y-auto">
      <div className="relative w-full max-w-4xl bg-slate-900/95 border border-white/[0.12] rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="p-5 sm:p-6 border-b border-white/[0.08] flex items-center justify-between bg-white/[0.02]">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-amber-500 to-rose-500 flex items-center justify-center shadow-lg shadow-amber-500/20">
              <Bell className="w-5 h-5 text-white animate-bounce" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white flex items-center space-x-2">
                <span>Automated Multi-Channel Notification Dispatcher</span>
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                  v2.0 Enterprise
                </span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Dispatch WhatsApp, Email & SMS alerts to defaulter students and parents
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Selector */}
        <div className="flex border-b border-white/[0.08] px-6 bg-slate-950/40 text-xs font-semibold">
          <button
            onClick={() => setActiveTab('dispatch')}
            className={`py-3 px-4 border-b-2 flex items-center space-x-2 cursor-pointer transition ${
              activeTab === 'dispatch'
                ? 'border-indigo-400 text-indigo-300'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <Send className="w-3.5 h-3.5" />
            <span>Dispatch Campaign</span>
          </button>

          <button
            onClick={() => setActiveTab('history')}
            className={`py-3 px-4 border-b-2 flex items-center space-x-2 cursor-pointer transition ${
              activeTab === 'history'
                ? 'border-indigo-400 text-indigo-300'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Audit History ({historyLogs.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('metrics')}
            className={`py-3 px-4 border-b-2 flex items-center space-x-2 cursor-pointer transition ${
              activeTab === 'metrics'
                ? 'border-indigo-400 text-indigo-300'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Architecture & Cache Metrics</span>
          </button>
        </div>

        {/* Tab Contents */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1 text-slate-200 text-xs">
          {activeTab === 'dispatch' && (
            <div className="space-y-6">
              {/* Upcoming Feature Notice Banner */}
              <div className="bg-gradient-to-r from-amber-500/10 via-slate-900/60 to-indigo-500/10 border border-amber-500/30 rounded-2xl p-4 space-y-1.5">
                <div className="flex items-center space-x-2 text-amber-300 font-bold text-xs">
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  <span>Feature Notice: Automated Message Dispatcher</span>
                  <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                    Coming Soon
                  </span>
                </div>
                <p className="text-slate-300 text-[11px] leading-relaxed">
                  Automated background message dispatching (WhatsApp, SMS & Email) will be implemented soon. You can currently monitor defaulter thresholds, identify students at risk, and preview notification message templates below.
                </p>
              </div>

              {/* 
              // =========================================================================
              // DIRECT DEVICE TEST SENDER (COMMENTED OUT FOR FUTURE USE):
              // Uncomment when carrier gateway credentials (Twilio/Fast2SMS) are active.
              // =========================================================================
              <div className="bg-white/[0.02] border border-emerald-500/30 rounded-2xl p-4 space-y-3">
                ... (device test sender preserved in source history)
              </div>
              */}

              {/* Controls Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Threshold selector */}
                <div className="bg-white/[0.02] border border-white/[0.06] rounded-2xl p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-300">Defaulter Threshold</span>
                    <span className="text-amber-400 font-bold font-mono text-sm">{threshold}%</span>
                  </div>
                  <div className="flex space-x-2">
                    <button
                      onClick={() => setThreshold(75)}
                      className={`flex-1 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer transition ${
                        threshold === 75
                          ? 'bg-rose-500/20 border-rose-500/40 text-rose-300'
                          : 'bg-white/[0.02] border-white/[0.08] text-slate-400 hover:text-white'
                      }`}
                    >
                      &lt; 75% (Critical)
                    </button>
                    <button
                      onClick={() => setThreshold(80)}
                      className={`flex-1 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer transition ${
                        threshold === 80
                          ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                          : 'bg-white/[0.02] border-white/[0.08] text-slate-400 hover:text-white'
                      }`}
                    >
                      &lt; 80% (Warning)
                    </button>
                  </div>
                </div>

                {/* Channel Selector */}
                <div className="bg-white/[0.02] border border-white/[0.06] rounded-2xl p-4 space-y-2">
                  <span className="font-semibold text-slate-300 block">Dispatch Channels</span>
                  <div className="flex space-x-2">
                    <button
                      onClick={() => toggleChannel('WHATSAPP')}
                      className={`flex-1 py-1.5 rounded-xl border text-xs font-semibold flex items-center justify-center space-x-1 cursor-pointer transition ${
                        selectedChannels.includes('WHATSAPP')
                          ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                          : 'bg-white/[0.02] border-white/[0.08] text-slate-500'
                      }`}
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>WhatsApp</span>
                    </button>

                    <button
                      onClick={() => toggleChannel('EMAIL')}
                      className={`flex-1 py-1.5 rounded-xl border text-xs font-semibold flex items-center justify-center space-x-1 cursor-pointer transition ${
                        selectedChannels.includes('EMAIL')
                          ? 'bg-blue-500/20 border-blue-500/40 text-blue-300'
                          : 'bg-white/[0.02] border-white/[0.08] text-slate-500'
                      }`}
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>Email</span>
                    </button>

                    <button
                      onClick={() => toggleChannel('SMS')}
                      className={`flex-1 py-1.5 rounded-xl border text-xs font-semibold flex items-center justify-center space-x-1 cursor-pointer transition ${
                        selectedChannels.includes('SMS')
                          ? 'bg-purple-500/20 border-purple-500/40 text-purple-300'
                          : 'bg-white/[0.02] border-white/[0.08] text-slate-500'
                      }`}
                    >
                      <Smartphone className="w-3.5 h-3.5" />
                      <span>SMS</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Defaulters summary & action */}
              <div className="bg-white/[0.02] border border-white/[0.06] rounded-2xl p-4 flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <Users className="w-5 h-5 text-indigo-400" />
                  <div>
                    <span className="text-white font-bold">
                      {loading ? 'Scanning students...' : `${defaulters.length} Student(s) Identified`}
                    </span>
                    <p className="text-[11px] text-slate-400">
                      Attendance below {threshold}% threshold in one or more subjects
                    </p>
                  </div>
                </div>

                <button
                  onClick={handleDispatch}
                  disabled={dispatching || loading || defaulters.length === 0}
                  className="py-2.5 px-5 rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 hover:from-rose-600 hover:to-amber-600 font-bold text-white shadow-lg shadow-rose-500/25 transition disabled:opacity-50 flex items-center space-x-2 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{dispatching ? 'Dispatching...' : `Dispatch Alerts (${selectedChannels.length} Channels)`}</span>
                </button>
              </div>

              {statusMsg && (
                <div
                  className={`p-3.5 rounded-xl border flex items-center space-x-2.5 text-xs font-medium ${
                    statusMsg.type === 'success'
                      ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
                      : statusMsg.type === 'info'
                      ? 'bg-indigo-500/10 border-indigo-500/20 text-indigo-300'
                      : 'bg-rose-500/10 border-rose-500/20 text-rose-300'
                  }`}
                >
                  {statusMsg.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : statusMsg.type === 'info' ? (
                    <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                  )}
                  <span>{statusMsg.text}</span>
                </div>
              )}

              {/* Template Preview Section */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-300 flex items-center space-x-2">
                    <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                    <span>Live Message Preview</span>
                  </span>
                  <div className="flex space-x-1.5 bg-white/[0.04] p-1 rounded-xl border border-white/[0.08]">
                    <button
                      onClick={() => setPreviewChannel('WHATSAPP')}
                      className={`px-2.5 py-1 rounded-lg font-semibold text-[11px] cursor-pointer transition ${
                        previewChannel === 'WHATSAPP'
                          ? 'bg-emerald-500 text-white shadow-sm'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      WhatsApp
                    </button>
                    <button
                      onClick={() => setPreviewChannel('EMAIL')}
                      className={`px-2.5 py-1 rounded-lg font-semibold text-[11px] cursor-pointer transition ${
                        previewChannel === 'EMAIL'
                          ? 'bg-blue-500 text-white shadow-sm'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Email
                    </button>
                    <button
                      onClick={() => setPreviewChannel('SMS')}
                      className={`px-2.5 py-1 rounded-lg font-semibold text-[11px] cursor-pointer transition ${
                        previewChannel === 'SMS'
                          ? 'bg-purple-500 text-white shadow-sm'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      SMS
                    </button>
                  </div>
                </div>

                <div className="bg-slate-950 border border-white/[0.08] rounded-2xl p-4 font-mono text-[11px] leading-relaxed overflow-x-auto max-h-56">
                  {previewChannel === 'WHATSAPP' && (
                    <div className="text-emerald-300 whitespace-pre-wrap">
{`🚨 *URGENT ATTENDANCE DEFAULTER ALERT* 🚨
College Academic Advisory & Attendance System

Dear *${sampleStudent.studentName}* (${sampleStudent.rollNumber}),

Your semester attendance has dropped to *${sampleStudent.overallPercentage}%* (${sampleStudent.attendedClasses}/${sampleStudent.conductedClasses} classes attended).
🛑 You are currently *BELOW the mandatory 75% threshold*. Failure to improve attendance immediately will lead to semester exam debarment.

*Defaulter Subjects:*
${sampleStudent.atRiskSubjects?.map((s: any) => `• ${s.subjectCode} - ${s.subjectName} (${s.percentage}%)`).join('\n') || '• Aggregate attendance deficiency'}

*Action Required:*
Please report to your Faculty Advisor / Department HOD within 48 hours to discuss attendance remediation.

_Autonomous Attendance Agent • Automated Notification System_`}
                    </div>
                  )}

                  {previewChannel === 'EMAIL' && (
                    <div className="text-slate-300 space-y-2">
                      <div className="text-indigo-300 font-bold border-b border-white/10 pb-1">
                        Subject: [URGENT] Academic Attendance Defaulter Notice: {sampleStudent.rollNumber}
                      </div>
                      <p>Dear {sampleStudent.studentName} ({sampleStudent.rollNumber}),</p>
                      <p>
                        Our biometrically verified institutional records indicate that your cumulative attendance is currently at{' '}
                        <span className="text-rose-400 font-bold">{sampleStudent.overallPercentage}%</span> ({sampleStudent.attendedClasses} out of {sampleStudent.conductedClasses} sessions conducted).
                      </p>
                      <p className="text-amber-300">
                        Warning: University regulations mandate a minimum of 75% attendance to be eligible for semester end examinations.
                      </p>
                    </div>
                  )}

                  {previewChannel === 'SMS' && (
                    <div className="text-purple-300 whitespace-pre-wrap">
{`[COLLEGE ATTENDANCE CRITICAL] Dear ${sampleStudent.studentName} (${sampleStudent.rollNumber}), your attendance is ${sampleStudent.overallPercentage}% (<75% DEFAULTER). Attend all classes to avoid exam debarment.`}
                    </div>
                  )}
                </div>
              </div>

              {/* Identified Defaulters Table */}
              <div className="space-y-2">
                <span className="font-bold text-slate-300">Current Defaulter Students</span>
                <div className="border border-white/[0.08] rounded-2xl overflow-hidden bg-white/[0.01]">
                  <table className="w-full text-left">
                    <thead className="bg-white/[0.03] text-[11px] text-slate-400 uppercase font-semibold border-b border-white/[0.06]">
                      <tr>
                        <th className="py-2.5 px-4">Student</th>
                        <th className="py-2.5 px-4">Roll No</th>
                        <th className="py-2.5 px-4">Dept / Sem</th>
                        <th className="py-2.5 px-4">Attendance</th>
                        <th className="py-2.5 px-4">Deficit Subjects</th>
                        {/* <th className="py-2.5 px-4 text-right">Instant WhatsApp</th> */}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.04]">
                      {defaulters.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-4 px-4 text-center text-slate-500">
                            No students below {threshold}% attendance threshold.
                          </td>
                        </tr>
                      ) : (
                        defaulters.map((s) => (
                          <tr key={s.studentId} className="hover:bg-white/[0.02]">
                            <td className="py-2.5 px-4 font-medium text-white">{s.studentName}</td>
                            <td className="py-2.5 px-4 font-mono text-slate-400">{s.rollNumber}</td>
                            <td className="py-2.5 px-4 text-slate-400">{s.department} (Sem {s.semester})</td>
                            <td className="py-2.5 px-4">
                              <span className={`px-2 py-0.5 rounded-full font-bold font-mono text-[11px] ${
                                s.overallPercentage < 75
                                  ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                                  : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                              }`}>
                                {s.overallPercentage}%
                              </span>
                            </td>
                            <td className="py-2.5 px-4 text-slate-400">
                              {s.atRiskSubjects?.map((sub: any) => sub.subjectCode).join(', ') || 'Overall'}
                            </td>
                            {/* Reserved for future release:
                            <td className="py-2.5 px-4 text-right">
                              {s.whatsappDirectUrl && (
                                <button onClick={() => window.open(s.whatsappDirectUrl, '_blank')} className="...">
                                  <span>Open WhatsApp</span>
                                </button>
                              )}
                            </td> */}
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'history' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-300">Notification Delivery Audit Trail</span>
                <button
                  onClick={loadHistory}
                  className="p-1.5 rounded-lg bg-white/[0.04] text-slate-400 hover:text-white transition flex items-center space-x-1 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Refresh</span>
                </button>
              </div>

              <div className="border border-white/[0.08] rounded-2xl overflow-hidden bg-white/[0.01]">
                <table className="w-full text-left">
                  <thead className="bg-white/[0.03] text-[11px] text-slate-400 uppercase font-semibold border-b border-white/[0.06]">
                    <tr>
                      <th className="py-2.5 px-4">Time</th>
                      <th className="py-2.5 px-4">Student</th>
                      <th className="py-2.5 px-4">Channel</th>
                      <th className="py-2.5 px-4">Alert Type</th>
                      <th className="py-2.5 px-4">Recipient</th>
                      <th className="py-2.5 px-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.04]">
                    {historyLogs.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-6 text-center text-slate-500">
                          No notifications dispatched yet.
                        </td>
                      </tr>
                    ) : (
                      historyLogs.map((log) => (
                        <tr key={log.id} className="hover:bg-white/[0.02]">
                          <td className="py-2.5 px-4 font-mono text-slate-400 text-[11px]">
                            {new Date(log.sentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </td>
                          <td className="py-2.5 px-4 font-medium text-white">
                            {log.student?.user?.name || log.studentId}
                          </td>
                          <td className="py-2.5 px-4">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              log.channel === 'WHATSAPP'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : log.channel === 'EMAIL'
                                ? 'bg-blue-500/20 text-blue-300'
                                : 'bg-purple-500/20 text-purple-300'
                            }`}>
                              {log.channel}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 font-mono text-[11px] text-slate-300">
                            {log.type}
                          </td>
                          <td className="py-2.5 px-4 font-mono text-slate-400 text-[11px]">
                            {log.recipient}
                          </td>
                          <td className="py-2.5 px-4">
                            <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[10px] font-bold">
                              {log.status}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'metrics' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-300">System Architecture & Scalability Observability</span>
                <button
                  onClick={loadMetrics}
                  className="p-1.5 rounded-lg bg-white/[0.04] text-slate-400 hover:text-white transition flex items-center space-x-1 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Refresh Metrics</span>
                </button>
              </div>

              {systemMetrics ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div className="bg-white/[0.02] border border-white/[0.06] rounded-2xl p-4 space-y-1">
                    <span className="text-slate-400 text-[11px]">Cache Hit Rate</span>
                    <div className="text-emerald-400 font-bold font-mono text-xl">
                      {systemMetrics.hitRatePercent}%
                    </div>
                    <span className="text-[10px] text-slate-500">Hits: {systemMetrics.cacheHits} / Misses: {systemMetrics.cacheMisses}</span>
                  </div>

                  <div className="bg-white/[0.02] border border-white/[0.06] rounded-2xl p-4 space-y-1">
                    <span className="text-slate-400 text-[11px]">Cached Sessions</span>
                    <div className="text-indigo-400 font-bold font-mono text-xl">
                      {systemMetrics.activeCachedSessions}
                    </div>
                    <span className="text-[10px] text-slate-500">In-Memory Active Layer</span>
                  </div>

                  <div className="bg-white/[0.02] border border-white/[0.06] rounded-2xl p-4 space-y-1">
                    <span className="text-slate-400 text-[11px]">Active Concurrency Locks</span>
                    <div className="text-amber-400 font-bold font-mono text-xl">
                      {systemMetrics.activeLocks}
                    </div>
                    <span className="text-[10px] text-slate-500">Race Condition Guards</span>
                  </div>

                  <div className="bg-white/[0.02] border border-white/[0.06] rounded-2xl p-4 space-y-1">
                    <span className="text-slate-400 text-[11px]">Heap Memory</span>
                    <div className="text-cyan-400 font-bold font-mono text-xl">
                      {systemMetrics.memoryUsageMB} MB
                    </div>
                    <span className="text-[10px] text-slate-500">Uptime: {systemMetrics.uptimeSeconds}s</span>
                  </div>
                </div>
              ) : (
                <p className="text-slate-500 text-center py-6">Loading system telemetry...</p>
              )}

              <div className="bg-white/[0.02] border border-white/[0.06] rounded-2xl p-4 space-y-2">
                <span className="font-bold text-white text-xs">High-Throughput Concurrency Architecture</span>
                <p className="text-slate-300 text-[11px] leading-relaxed">
                  • <strong>In-Memory Active Session Cache</strong>: Avoids redundant database queries during student attendance rush hours, achieving &lt;5ms response latency.
                  <br />
                  • <strong>Token-Bucket Rate Limiter</strong>: Enforces max 8 verification attempts per 5-second interval per student to prevent denial-of-service or bot submissions.
                  <br />
                  • <strong>Concurrency Mutex Lock</strong>: Prevents database race conditions when simultaneous check-in attempts are fired from the same device.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
