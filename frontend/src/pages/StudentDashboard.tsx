import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import {
  CheckCircle2,
  Clock,
  MapPin,
  Camera,
  AlertCircle,
  ArrowRight,
  ShieldCheck,
  UserCheck,
  Calendar,
  BookOpen,
  AlertTriangle,
  XCircle,
  Filter,
  Sparkles,
  TrendingUp,
  Download,
  Smartphone,
} from 'lucide-react';
import { api } from '../services/api';
import { Tilt3DCard } from '../components/3d/Tilt3DCard';
import { FlowFieldCanvas } from '../components/3d/FlowFieldCanvas';
import { BunkCalculator } from '../components/student/BunkCalculator';
import { GamificationBadges } from '../components/student/GamificationBadges';
import { LiveClassroomRadar3D } from '../components/student/LiveClassroomRadar3D';
import { SubjectEligibilityMatrix } from '../components/student/SubjectEligibilityMatrix';

// Reusable SVG Circular Attendance Health Ring
const CircularProgressRing: React.FC<{
  percentage: number;
  size?: number;
  strokeWidth?: number;
  showText?: boolean;
}> = ({ percentage, size = 110, strokeWidth = 8, showText = true }) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const validPct = Math.max(0, Math.min(100, isNaN(percentage) ? 0 : percentage));
  const offset = circumference - (validPct / 100) * circumference;

  let strokeColor = '#10b981'; // Emerald >= 75%
  let badgeColor = 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
  let statusText = 'Eligible (≥75%)';

  if (validPct < 65) {
    strokeColor = '#ef4444'; // Rose < 65%
    badgeColor = 'bg-red-500/10 text-red-400 border-red-500/20';
    statusText = 'Detained (<65%)';
  } else if (validPct < 75) {
    strokeColor = '#f59e0b'; // Amber 65-74.9%
    badgeColor = 'bg-amber-500/10 text-amber-400 border-amber-500/20';
    statusText = 'Condonation (65-74%)';
  }

  return (
    <div className="flex flex-col items-center justify-center">
      <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="transform -rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke="currentColor"
            strokeWidth={strokeWidth}
            className="text-white/[0.06]"
            fill="transparent"
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            fill="transparent"
            className="transition-all duration-1000 ease-out"
          />
        </svg>

        {showText && (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-xl sm:text-2xl font-bold text-white font-mono">{validPct.toFixed(1)}%</span>
            <span className="text-[9px] uppercase tracking-wider text-slate-400 font-medium">Standing</span>
          </div>
        )}
      </div>

      {showText && (
        <span className={`mt-2.5 px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${badgeColor}`}>
          {statusText}
        </span>
      )}
    </div>
  );
};

export const StudentDashboard: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [activeSessions, setActiveSessions] = useState<any[]>([]);
  const [attendanceData, setAttendanceData] = useState<any>(null);
  const [faceStatus, setFaceStatus] = useState<any>(null);
  const [availableSubjects, setAvailableSubjects] = useState<any[]>([]);
  const [enrollingId, setEnrollingId] = useState<string | null>(null);
  const [enrollSuccess, setEnrollSuccess] = useState<string | null>(null);
  const [historyFilter, setHistoryFilter] = useState<'ALL' | 'PRESENT' | 'ABSENT'>('ALL');
  const [loading, setLoading] = useState(true);
  const [installPrompt, setInstallPrompt] = useState<any>(null);

  useEffect(() => {
    const handleBeforeInstall = (e: any) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
  }, []);

  const handleInstallClick = async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    const result = await installPrompt.userChoice;
    if (result?.outcome === 'accepted') {
      setInstallPrompt(null);
    }
  };

  useEffect(() => {
    fetchStudentData();
  }, []);

  const fetchStudentData = async () => {
    try {
      setLoading(true);
      const [sessions, att, face, avail] = await Promise.all([
        api.getActiveSessions(),
        api.getStudentAttendance('me'),
        api.getFaceStatus().catch(() => ({ registered: false })),
        api.getAvailableSubjects().catch(() => []),
      ]);

      setActiveSessions(sessions || []);
      setAttendanceData(att);
      setFaceStatus(face);
      setAvailableSubjects(Array.isArray(avail) ? avail : (avail?.subjects || []));
    } catch (err) {
      console.error('Failed to load student dashboard:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleEnroll = async (subjectId: string) => {
    try {
      setEnrollingId(subjectId);
      await api.enrollInSubject(subjectId);
      setEnrollSuccess('Successfully enrolled in course!');
      setTimeout(() => setEnrollSuccess(null), 3500);
      await fetchStudentData();
    } catch (err: any) {
      alert(err.message || 'Failed to enroll in subject.');
    } finally {
      setEnrollingId(null);
    }
  };

  const summary = attendanceData?.summary;
  const history = attendanceData?.history || [];
  const subjects = summary?.subjects || [];

  const presentCount = history.filter((r: any) => r.status === 'PRESENT').length;
  const absentCount = history.filter((r: any) => r.status === 'ABSENT').length;

  const filteredHistory = history.filter((rec: any) => {
    if (historyFilter === 'ALL') return true;
    return rec.status === historyFilter;
  });

  return (
    <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 py-4 sm:py-8 space-y-4 sm:space-y-8">
      {/* Welcome Banner */}
      <div className="glass-panel p-4 sm:p-7 rounded-2xl border border-white/[0.08] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-white/[0.04] border border-white/[0.08] text-slate-300 text-xs font-medium mb-3">
            <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
            <span>Student Workspace</span>
          </div>
          <h1 className="text-xl sm:text-3xl font-bold tracking-tight text-white">{user?.name}</h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>USN: <strong className="text-slate-200 font-mono">{user?.collegeId || 'N/A'}</strong></span>
            <span>•</span>
            <span>{user?.department || 'AIML'}</span>
            <span>•</span>
            <span className="text-indigo-300 font-medium">Semester {user?.semester || 7}</span>
            {user?.section && (
              <>
                <span>•</span>
                <span>Section {user.section}</span>
              </>
            )}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2.5">
          {/* Face Registration Warning Badge if not registered */}
          {!faceStatus?.registered && (
            <div className="glass-card p-3 rounded-xl border border-amber-500/20 bg-amber-500/[0.04] flex items-center space-x-2.5">
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
              <div>
                <p className="text-[11px] font-semibold text-amber-300">Biometric Profile Pending</p>
                <Link to="/face-register" className="text-[10px] text-indigo-300 hover:text-indigo-200 underline block">
                  Register face &rarr;
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 3D Spatial Acoustic Classroom Beacon Scanner */}
      <LiveClassroomRadar3D activeSessions={activeSessions} />

      {/* Gamified Daily Streak & Biometric Badges */}
      <GamificationBadges
        totalAttended={summary?.overallAttended ?? 0}
        overallPercentage={summary?.overallPercentage ?? 0}
        hasRegisteredFace={faceStatus?.registered}
      />

      {/* Available Subjects for Semester Section */}
      <div className="glass-panel p-4 sm:p-6 rounded-2xl border border-white/[0.08] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-white flex items-center space-x-2">
              <BookOpen className="w-4 h-4 text-indigo-400" />
              <span>Available Courses for Semester {user?.semester || 7}</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Enroll in your registered courses to track live verified attendance
            </p>
          </div>
          {enrollSuccess && (
            <span className="text-xs font-medium text-emerald-400 bg-emerald-500/10 px-3 py-1 rounded-lg border border-emerald-500/20 self-start sm:self-auto">
              ✓ {enrollSuccess}
            </span>
          )}
        </div>

        {availableSubjects.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {availableSubjects.map((sub: any) => (
              <div
                key={sub.id}
                className="bg-white/[0.02] p-4 rounded-xl border border-white/[0.06] flex flex-col justify-between space-y-4 hover:border-indigo-500/30 transition"
              >
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-mono text-indigo-400 font-semibold">
                      {sub.code}
                    </span>
                    <span className="text-[10px] font-medium bg-white/[0.04] text-slate-400 px-2 py-0.5 rounded border border-white/[0.06]">
                      Sem {sub.semesterNumber}
                    </span>
                  </div>
                  <h4 className="text-sm font-semibold text-white">{sub.name}</h4>
                  <p className="text-xs text-slate-400 mt-1">
                    Instructor: <span className="text-slate-300">{sub.instructor || 'S R Biradar'}</span>
                  </p>
                </div>

                <div>
                  {sub.isEnrolled ? (
                    <div className="w-full py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-medium flex items-center justify-center space-x-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Enrolled</span>
                    </div>
                  ) : (
                    <button
                      onClick={() => handleEnroll(sub.id)}
                      disabled={enrollingId === sub.id}
                      className="w-full py-2 rounded-lg btn-primary text-white text-xs font-medium shadow-sm transition disabled:opacity-50"
                    >
                      {enrollingId === sub.id ? 'Enrolling...' : 'Enroll in Course'}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-6 text-xs text-slate-400 bg-white/[0.02] rounded-xl border border-white/[0.06]">
            No courses currently configured for Semester {user?.semester || 7}.
          </div>
        )}
      </div>


      {/* PWA Install Banner (If available on mobile) */}
      {installPrompt && (
        <div className="glass-panel p-3.5 sm:p-4 rounded-xl border border-indigo-500/30 bg-gradient-to-r from-indigo-950/40 via-indigo-900/20 to-slate-900 flex items-center justify-between gap-3 shadow-lg">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs sm:text-sm font-bold text-white">Install AttendAI App</p>
              <p className="text-[11px] text-slate-300">Add to your home screen for full-screen biometric check-in</p>
            </div>
          </div>
          <button
            onClick={handleInstallClick}
            className="px-3.5 py-1.5 rounded-lg btn-primary text-white text-xs font-semibold shadow-sm transition shrink-0 flex items-center space-x-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Install</span>
          </button>
        </div>
      )}

      {/* Attendance Health & Academic Intelligence Hero Panel */}
      {(() => {
        const conducted = summary?.overallConducted ?? 0;
        const attended = summary?.overallAttended ?? 0;
        const currentPct = conducted > 0 ? summary.overallPercentage : 0;
        const safeBunks = Math.max(0, Math.floor((4 * attended - 3 * conducted) / 3));
        const recoveryNeeded = currentPct < 75 ? Math.max(1, Math.ceil(3 * conducted - 4 * attended)) : 0;
        const goal85Needed = Math.max(1, Math.ceil((0.85 * conducted - attended) / 0.15));

        return (
          <div className="glass-panel p-4 sm:p-7 rounded-2xl border border-white/[0.08] grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            {/* Left Column: Visual Attendance Health Ring */}
            <div className="lg:col-span-4 flex flex-col items-center justify-center p-4 rounded-xl bg-white/[0.02] border border-white/[0.05] text-center">
              <CircularProgressRing
                percentage={conducted > 0 ? currentPct : 0}
                size={120}
                strokeWidth={9}
              />
              <p className="text-xs text-slate-400 mt-2 font-medium">
                {conducted > 0
                  ? `${attended} of ${conducted} total classes attended`
                  : 'No conducted sessions recorded yet'}
              </p>
            </div>

            {/* Right Column: Academic Intelligence Advice & Safe Bunk Engine */}
            <div className="lg:col-span-8 space-y-3.5">
              <div className="flex items-center space-x-2 text-indigo-400 text-xs font-semibold uppercase tracking-wider">
                <Sparkles className="w-4 h-4 text-indigo-400" />
                <span>Academic Standing &amp; Attendance Intelligence</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Safe Bunk / Leave Margin Card */}
                <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/[0.06] space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400 font-medium">Safe Bunk / Leave Margin</span>
                    <span className={`font-mono text-xs font-bold ${safeBunks > 0 ? 'text-emerald-400' : 'text-amber-400'}`}>
                      {conducted > 0 ? `${safeBunks} class${safeBunks === 1 ? '' : 'es'}` : 'N/A'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {conducted === 0 ? (
                      'Enroll in courses and attend sessions to start tracking your safe leave margin.'
                    ) : safeBunks > 0 ? (
                      <>
                        You can safely miss up to <strong className="text-emerald-400">{safeBunks} upcoming class(es)</strong> and still maintain &ge;75% exam eligibility.
                      </>
                    ) : currentPct >= 75 ? (
                      <>
                        <strong className="text-amber-400">Zero buffer margin!</strong> Missing even 1 upcoming class will immediately drop your standing below 75%.
                      </>
                    ) : (
                      <>
                        <strong className="text-red-400">Below requirement!</strong> You have 0 buffer margin until you recover above 75%.
                      </>
                    )}
                  </p>
                </div>

                {/* Recovery or 85% Target Goal Card */}
                <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/[0.06] space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400 font-medium">
                      {currentPct < 75 ? 'Recovery Path' : 'Goal to Reach >85%'}
                    </span>
                    <span className="font-mono text-xs font-bold text-indigo-400">
                      {conducted === 0
                        ? 'N/A'
                        : currentPct < 75
                        ? `${recoveryNeeded} classes`
                        : `${goal85Needed} classes`}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {conducted === 0 ? (
                      'Attendance analytics will project your goal trajectories after your first recorded session.'
                    ) : currentPct < 75 ? (
                      <>
                        Attend the next <strong className="text-indigo-300">{recoveryNeeded} consecutive class(es)</strong> without missing to restore your standing to 75%.
                      </>
                    ) : currentPct >= 85 ? (
                      <>
                        <strong className="text-emerald-400">Target Achieved!</strong> Your attendance is above 85% (Distinction tier). Keep up the great consistency!
                      </>
                    ) : (
                      <>
                        Attend the next <strong className="text-indigo-300">{goal85Needed} consecutive class(es)</strong> in a row to elevate your standing past 85%.
                      </>
                    )}
                  </p>
                </div>
              </div>

              <div className="pt-1 flex items-center justify-between">
                <span className="text-[11px] text-slate-500 hidden sm:inline">
                  University Policy: Minimum 75% required for exam hall ticket issuance
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const btn = document.querySelector('button[aria-label="Open AI Agent"]') as HTMLButtonElement;
                    if (btn) btn.click();
                  }}
                  className="text-xs text-indigo-300 hover:text-indigo-200 font-medium inline-flex items-center space-x-1.5 transition cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Ask AI Agent for custom what-if simulation &rarr;</span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Smart Bunk & Attendance Leave Simulator */}
      <BunkCalculator
        subjects={subjects}
        overallConducted={summary?.overallConducted ?? 0}
        overallAttended={summary?.overallAttended ?? 0}
        overallPercentage={summary?.overallPercentage ?? 0}
      />

      {/* Exam Eligibility Danger Matrix */}
      <SubjectEligibilityMatrix subjects={subjects} />

      {/* Semester Overall Attendance Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        {/* Overall Attendance Percentage */}
        <div className="glass-card p-3.5 sm:p-5 rounded-xl sm:rounded-2xl border border-white/[0.07]">
          <span className="text-xs font-medium text-slate-400">Overall Attendance Rate</span>
          <p className="text-2xl sm:text-3xl font-bold tracking-tight text-white mt-1.5 sm:mt-3">
            {summary?.overallConducted && summary.overallConducted > 0
              ? `${summary.overallPercentage}%`
              : '0.0%'}
          </p>
          <p className={`text-[11px] font-medium mt-1 ${summary?.isLowAttendance ? 'text-amber-400' : 'text-emerald-400'}`}>
            {summary?.overallConducted && summary.overallConducted > 0
              ? (summary.isLowAttendance ? '⚠ Below 75% Requirement' : '✓ Satisfies requirement (≥75%)')
              : 'No sessions recorded yet'}
          </p>
        </div>

        {/* Lectures Attended */}
        <div className="glass-card p-3.5 sm:p-5 rounded-xl sm:rounded-2xl border border-white/[0.07]">
          <span className="text-xs font-medium text-slate-400">Classes Attended</span>
          <p className="text-2xl sm:text-3xl font-bold tracking-tight text-emerald-400 mt-1.5 sm:mt-3">{summary?.overallAttended ?? 0}</p>
          <p className="text-[11px] text-slate-400 mt-1">Verified check-in records</p>
        </div>

        {/* Lectures Missed */}
        <div className="glass-card p-3.5 sm:p-5 rounded-xl sm:rounded-2xl border border-white/[0.07]">
          <span className="text-xs font-medium text-slate-400">Classes Missed</span>
          <p className="text-2xl sm:text-3xl font-bold tracking-tight text-red-400 mt-1.5 sm:mt-3">{summary?.overallMissed ?? 0}</p>
          <p className="text-[11px] text-slate-400 mt-1">Absent or unverified sessions</p>
        </div>

        {/* Total Lectures Conducted */}
        <div className="glass-card p-3.5 sm:p-5 rounded-xl sm:rounded-2xl border border-white/[0.07]">
          <span className="text-xs font-medium text-slate-400">Total Held</span>
          <p className="text-2xl sm:text-3xl font-bold tracking-tight text-white mt-1.5 sm:mt-3">{summary?.overallConducted ?? 0}</p>
          <p className="text-[11px] text-slate-400 mt-1">Across enrolled courses</p>
        </div>
      </div>

      {/* Real Subject Breakdown Grid */}
      <div className="glass-panel p-4 sm:p-6 rounded-2xl border border-white/[0.08] space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-white flex items-center space-x-2">
            <BookOpen className="w-4 h-4 text-indigo-400" />
            <span>Course Attendance Breakdown</span>
          </h3>
          <span className="text-xs text-slate-400">Minimum: &ge; 75%</span>
        </div>

        {subjects.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {subjects.map((sub: any) => {
              const isLow = sub.conducted > 0 && sub.percentage < 75;
              const courseSafeBunks = Math.max(0, Math.floor((4 * sub.attended - 3 * sub.conducted) / 3));
              const courseRecovery = sub.percentage < 75 ? Math.max(1, Math.ceil(3 * sub.conducted - 4 * sub.attended)) : 0;

              return (
                <div
                  key={sub.subjectId}
                  className={`bg-white/[0.02] p-4 rounded-xl border space-y-3 transition ${
                    isLow ? 'border-amber-500/20' : 'border-white/[0.06]'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-xs font-mono text-indigo-400 font-semibold">{sub.subjectCode}</span>
                      <h4 className="text-sm font-semibold text-white mt-0.5">{sub.subjectName}</h4>
                    </div>
                    <span
                      className={`text-xs font-mono font-medium px-2 py-0.5 rounded border ${
                        sub.conducted === 0
                          ? 'bg-white/[0.04] text-slate-400 border-white/[0.06]'
                          : isLow
                          ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                          : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                      }`}
                    >
                      {sub.conducted === 0 ? '0%' : `${sub.percentage}%`}
                    </span>
                  </div>

                  {/* Progress Bar */}
                  <div className="w-full h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        sub.conducted === 0
                          ? 'bg-slate-700'
                          : isLow
                          ? 'bg-amber-500'
                          : 'bg-emerald-500'
                      }`}
                      style={{ width: `${sub.conducted === 0 ? 0 : Math.min(100, sub.percentage)}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-xs text-slate-400 font-mono">
                    <span>Attended: <strong className="text-white">{sub.attended}</strong> / {sub.conducted}</span>
                    <span>Missed: <strong className={sub.missed > 0 ? 'text-red-400' : 'text-slate-400'}>{sub.missed}</strong></span>
                  </div>

                  {/* Course Academic Advice Footnote */}
                  <div className="pt-2 border-t border-white/[0.04] flex items-center justify-between text-[11px]">
                    <span className="text-slate-500">Margin:</span>
                    <span className={sub.conducted === 0 ? 'text-slate-500' : sub.percentage >= 75 ? 'text-emerald-400 font-medium' : 'text-amber-400 font-medium'}>
                      {sub.conducted === 0
                        ? 'No sessions'
                        : sub.percentage >= 75
                        ? courseSafeBunks > 0
                          ? `${courseSafeBunks} safe bunk(s)`
                          : 'Zero buffer'
                        : `Need ${courseRecovery} classes`}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-8 text-xs text-slate-400 bg-white/[0.02] rounded-xl border border-white/[0.06] space-y-1">
            <p className="font-medium text-slate-300">You have not enrolled in any courses for Semester {user?.semester || 7} yet.</p>
            <p>Enroll in a course above to start tracking your verified attendance.</p>
          </div>
        )}
      </div>

      {/* Real Date-Wise Attendance History (Present and Absent with Date) */}
      <div className="glass-panel p-4 sm:p-6 rounded-2xl border border-white/[0.08] space-y-4 sm:space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
          <div>
            <h3 className="text-base font-semibold text-white flex items-center space-x-2">
              <Calendar className="w-4 h-4 text-indigo-400" />
              <span>Attendance History (Present &amp; Absent by Date)</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Chronological log of all conducted sessions and your verification records
            </p>
          </div>

          {/* Filter Tabs */}
          <div className="flex items-center space-x-1 sm:space-x-1.5 bg-white/[0.04] p-1 rounded-xl border border-white/[0.08] text-[11px] sm:text-xs font-medium overflow-x-auto max-w-full">
            <button
              onClick={() => setHistoryFilter('ALL')}
              className={`px-2.5 sm:px-3 py-1 rounded-lg transition shrink-0 ${
                historyFilter === 'ALL'
                  ? 'bg-white/[0.1] text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              All ({history.length})
            </button>
            <button
              onClick={() => setHistoryFilter('PRESENT')}
              className={`px-2.5 sm:px-3 py-1 rounded-lg transition flex items-center space-x-1 shrink-0 ${
                historyFilter === 'PRESENT'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <span>Present ({presentCount})</span>
            </button>
            <button
              onClick={() => setHistoryFilter('ABSENT')}
              className={`px-2.5 sm:px-3 py-1 rounded-lg transition flex items-center space-x-1 shrink-0 ${
                historyFilter === 'ABSENT'
                  ? 'bg-red-500/20 text-red-300 border border-red-500/30'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <span>Absent ({absentCount})</span>
            </button>
          </div>
        </div>

        {/* Chronological List of Date-Wise Sessions */}
        <div className="space-y-2.5">
          {filteredHistory.length > 0 ? (
            filteredHistory.map((rec: any) => {
              const sessionDate = new Date(rec.date || rec.sessionStartTime);
              const formattedDate = sessionDate.toLocaleDateString('en-US', {
                weekday: 'short',
                year: 'numeric',
                month: 'short',
                day: 'numeric',
              });

              const formattedTime = rec.checkInTime
                ? new Date(rec.checkInTime).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
                : new Date(rec.sessionStartTime).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

              const isPresent = rec.status === 'PRESENT';
              const isPending = rec.status === 'PENDING';

              return (
                <div
                  key={rec.id}
                  className={`p-4 rounded-xl border transition flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                    isPresent
                      ? 'border-emerald-500/20 bg-emerald-500/[0.02] hover:border-emerald-500/30'
                      : isPending
                      ? 'border-amber-500/20 bg-amber-500/[0.02] hover:border-amber-500/30'
                      : 'border-red-500/20 bg-red-500/[0.02] hover:border-red-500/30'
                  }`}
                >
                  <div className="flex items-start space-x-3.5">
                    {/* Calendar Badge Icon */}
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                        isPresent
                          ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                          : isPending
                          ? 'bg-amber-500/10 border-amber-500/20 text-amber-400'
                          : 'bg-red-500/10 border-red-500/20 text-red-400'
                      }`}
                    >
                      <Calendar className="w-4 h-4" />
                    </div>

                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-sm font-semibold text-white">
                          {rec.subject?.name || 'Applied AI'}
                        </h4>
                        <span className="text-[11px] font-mono text-indigo-300 font-medium bg-white/[0.04] px-2 py-0.5 rounded border border-white/[0.08]">
                          {rec.subject?.code || '22UAIE721'}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-slate-400">
                        <span className="text-slate-200">{formattedDate}</span>
                        <span>•</span>
                        <span>{formattedTime}</span>
                        <span>•</span>
                        <span>Instructor: {rec.teacherName || 'S R Biradar'}</span>
                      </div>
                    </div>
                  </div>

                  {/* Status Badges & Verification Telemetry */}
                  <div className="flex flex-col md:items-end space-y-1">
                    <div className="flex items-center space-x-2">
                      {isPresent ? (
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs font-medium flex items-center space-x-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Present</span>
                        </span>
                      ) : isPending ? (
                        <span className="px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 text-xs font-medium flex items-center space-x-1">
                          <Clock className="w-3.5 h-3.5" />
                          <span>Pending Approval</span>
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full bg-red-500/10 text-red-400 border border-red-500/20 text-xs font-medium flex items-center space-x-1">
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Absent</span>
                        </span>
                      )}
                    </div>

                    <div className="text-[11px] text-slate-400">
                      {isPresent ? (
                        <span className="text-emerald-300/90">
                          Verified check-in {rec.faceSimilarity ? `(Face: ${(rec.faceSimilarity * 100).toFixed(0)}%)` : ''}
                          {rec.gpsDistance != null ? ` • GPS: ${Math.round(rec.gpsDistance)}m` : ''}
                          {rec.audioVerified ? ' • Acoustic Beacon' : rec.teacherApproved ? ' • Instructor Approved' : ''}
                        </span>
                      ) : isPending ? (
                        <span className="text-amber-300/90">
                          Awaiting instructor approval
                        </span>
                      ) : (
                        <span className="text-slate-500">
                          No check-in recorded for this lecture
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="text-center py-10 text-xs text-slate-400 bg-white/[0.02] rounded-xl border border-white/[0.06]">
              No {historyFilter !== 'ALL' ? historyFilter.toLowerCase() : ''} sessions recorded.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
