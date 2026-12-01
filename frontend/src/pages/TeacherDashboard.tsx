import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Play, Users, CheckCircle2, AlertTriangle, BarChart3, Radio, ArrowRight, ShieldCheck, Sparkles, Plus, Bell } from 'lucide-react';
import { api } from '../services/api';
import { StartSessionModal } from '../components/StartSessionModal';
import { NotificationDispatcherModal } from '../components/NotificationDispatcherModal';
import { Tilt3DCard } from '../components/3d/Tilt3DCard';

export const TeacherDashboard: React.FC = () => {
  const navigate = useNavigate();
  const [activeSessions, setActiveSessions] = useState<any[]>([]);
  const [classReport, setClassReport] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isNotificationModalOpen, setIsNotificationModalOpen] = useState(false);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const [sessions, report] = await Promise.all([
        api.getActiveSessions(),
        api.getClassReport().catch(() => null),
      ]);
      setActiveSessions(sessions || []);
      setClassReport(report);
    } catch (err) {
      console.error('Failed to load teacher dashboard:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header & Primary Action */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 glass-panel p-6 sm:p-8 rounded-2xl border border-white/[0.08]">
        <div>
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-white/[0.04] border border-white/[0.08] text-slate-300 text-xs font-medium mb-3">
            <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
            <span>Faculty Management Workspace</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">Instructor Dashboard</h1>
          <p className="text-sm text-slate-400 mt-1 max-w-xl">
            Monitor real-time classroom check-ins, approve acoustic exceptions, and analyze department compliance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => setIsNotificationModalOpen(true)}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 hover:from-amber-600 hover:to-rose-600 font-semibold text-white shadow-sm shadow-amber-500/20 flex items-center space-x-2 text-sm transition cursor-pointer"
          >
            <Bell className="w-4 h-4" />
            <span>Dispatch Alerts</span>
          </button>

          <button
            onClick={() => setIsModalOpen(true)}
            className="btn-primary px-5 py-2.5 rounded-xl font-medium text-white shadow-sm flex items-center space-x-2 text-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Attendance Session</span>
          </button>
        </div>
      </div>

      {/* KPI Metrics with 3D Holographic Tilt */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Active Session Status */}
        <Tilt3DCard className="glass-card p-5 rounded-2xl border border-white/[0.07] flex flex-col justify-between" glowColor="rgba(16, 185, 129, 0.25)">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Active Sessions</span>
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${activeSessions.length > 0 ? 'bg-emerald-500/10 text-emerald-400' : 'bg-white/[0.05] text-slate-400'}`}>
              <Radio className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4">
            <p className="text-3xl font-bold tracking-tight text-white">{activeSessions.length}</p>
            <p className="text-xs text-slate-400 mt-1 flex items-center space-x-1.5">
              <span className={`w-1.5 h-1.5 rounded-full ${activeSessions.length > 0 ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'}`}></span>
              <span>{activeSessions.length > 0 ? 'Live session in progress' : 'No active sessions'}</span>
            </p>
          </div>
        </Tilt3DCard>

        {/* Total Students */}
        <Tilt3DCard className="glass-card p-5 rounded-2xl border border-white/[0.07] flex flex-col justify-between" glowColor="rgba(59, 130, 246, 0.25)">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Enrolled Students</span>
            <div className="w-8 h-8 rounded-lg bg-blue-500/10 text-blue-400 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4">
            <p className="text-3xl font-bold tracking-tight text-white">{classReport?.totalStudents ?? 0}</p>
            <p className="text-xs text-slate-400 mt-1">Class roster count</p>
          </div>
        </Tilt3DCard>

        {/* Semester Average Attendance Rate */}
        <Tilt3DCard className="glass-card p-5 rounded-2xl border border-white/[0.07] flex flex-col justify-between" glowColor="rgba(99, 102, 241, 0.25)">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Average Attendance</span>
            <div className="w-8 h-8 rounded-lg bg-indigo-500/10 text-indigo-400 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4">
            <p className="text-3xl font-bold tracking-tight text-white">
              {classReport?.averagePercentage != null ? `${classReport.averagePercentage}%` : '0.0%'}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              {classReport?.totalSessions ? `Across ${classReport.totalSessions} conducted sessions` : 'No sessions recorded yet'}
            </p>
          </div>
        </Tilt3DCard>

        {/* Low Attendance Defaulter Alerts */}
        <Tilt3DCard className="glass-card p-5 rounded-2xl border border-white/[0.07] flex flex-col justify-between" glowColor="rgba(245, 158, 11, 0.25)">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">At-Risk Students (&lt;75%)</span>
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-400 flex items-center justify-center">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4">
            <p className="text-3xl font-bold tracking-tight text-amber-400">
              {classReport?.lowAttendanceCount ?? 0}
            </p>
            <p className="text-xs text-slate-400 mt-1">Require academic review</p>
          </div>
        </Tilt3DCard>
      </div>

      {/* Active Session Live Feed Cards */}
      {activeSessions.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white">Live Attendance Sessions</h2>
            <span className="text-xs text-emerald-400 font-medium flex items-center space-x-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
              <span>Accepting Check-ins</span>
            </span>
          </div>

          {activeSessions.map((session) => (
            <div key={session.id} className="glass-panel p-6 rounded-2xl border border-indigo-500/30 shadow-lg space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center space-x-3">
                  <div className="w-3 h-3 rounded-full bg-emerald-500 relative flex items-center justify-center">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-white">{session.subject?.name}</h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {session.subject?.code} • {session.class?.name} (Section {session.section})
                    </p>
                  </div>
                </div>
                <Link
                  to={`/live-session/${session.id}`}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-xs transition flex items-center space-x-1.5 self-start sm:self-auto"
                >
                  <span>Open Live Session</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                <div className="bg-white/[0.03] p-3.5 rounded-xl border border-white/[0.06]">
                  <span className="text-[11px] text-slate-400 uppercase tracking-wider block font-medium">Subject</span>
                  <p className="text-sm font-semibold text-white mt-1">{session.subject?.name}</p>
                </div>
                <div className="bg-white/[0.03] p-3.5 rounded-xl border border-white/[0.06]">
                  <span className="text-[11px] text-slate-400 uppercase tracking-wider block font-medium">Class / Section</span>
                  <p className="text-sm font-semibold text-white mt-1">{session.class?.name} - {session.section}</p>
                </div>
                <div className="bg-white/[0.03] p-3.5 rounded-xl border border-white/[0.06]">
                  <span className="text-[11px] text-slate-400 uppercase tracking-wider block font-medium">Classroom Radius</span>
                  <p className="text-sm font-semibold text-indigo-300 mt-1">{session.allowedRadius} meters</p>
                </div>
                <div className="bg-white/[0.03] p-3.5 rounded-xl border border-white/[0.06]">
                  <span className="text-[11px] text-slate-400 uppercase tracking-wider block font-medium">Status</span>
                  <p className="text-sm font-semibold text-emerald-400 mt-1">Active</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Low Attendance Defaulters Banner */}
      {classReport && classReport.lowAttendanceStudents?.length > 0 && (
        <div className="glass-card p-6 rounded-2xl border border-amber-500/20 bg-amber-500/[0.03] space-y-4">
          <div className="flex items-center space-x-2 text-amber-400">
            <AlertTriangle className="w-5 h-5" />
            <h3 className="text-sm font-semibold text-white">Attendance Defaulter Warning (&lt;75% Requirement)</h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {classReport.lowAttendanceStudents.map((st: any) => (
              <div key={st.studentId} className="bg-white/[0.03] p-3.5 rounded-xl border border-amber-500/20 flex justify-between items-center text-xs">
                <div>
                  <p className="font-medium text-white">{st.name}</p>
                  <p className="text-[11px] text-slate-400 font-mono mt-0.5">{st.rollNumber}</p>
                </div>
                <span className="font-mono font-semibold text-amber-400 text-xs bg-amber-500/10 px-2.5 py-1 rounded-lg border border-amber-500/20">
                  {st.percentage}%
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Quick Navigation Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Link
          to="/reports"
          className="glass-card p-6 rounded-2xl border border-white/[0.07] glass-card-hover flex items-center justify-between group"
        >
          <div className="flex items-center space-x-4">
            <div className="w-11 h-11 rounded-xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center group-hover:scale-105 transition">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-base font-semibold text-white">Semester Analytics & Reports</h4>
              <p className="text-xs text-slate-400 mt-0.5">View subject-wise trends, class distributions, and export official PDF</p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-white group-hover:translate-x-0.5 transition" />
        </Link>

        <button
          onClick={() => setIsModalOpen(true)}
          className="glass-card p-6 rounded-2xl border border-white/[0.07] glass-card-hover flex items-center justify-between group text-left"
        >
          <div className="flex items-center space-x-4">
            <div className="w-11 h-11 rounded-xl bg-blue-500/10 text-blue-400 flex items-center justify-center group-hover:scale-105 transition">
              <Play className="w-5 h-5 fill-blue-400" />
            </div>
            <div>
              <h4 className="text-base font-semibold text-white">Start New Session</h4>
              <p className="text-xs text-slate-400 mt-0.5">Configure live GPS coordinates, session timer, and classroom boundary</p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-white group-hover:translate-x-0.5 transition" />
        </button>
      </div>

      {/* Modals */}
      <StartSessionModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSessionCreated={(session: any) => {
          setIsModalOpen(false);
          const targetId = session?.id || session?.session?.id;
          if (targetId) {
            navigate(`/live-session/${targetId}`);
          }
        }}
      />

      <NotificationDispatcherModal
        isOpen={isNotificationModalOpen}
        onClose={() => setIsNotificationModalOpen(false)}
      />
    </div>
  );
};
