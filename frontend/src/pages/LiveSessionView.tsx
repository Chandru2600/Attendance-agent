import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import {
  Radio,
  Users,
  CheckCircle2,
  XCircle,
  Clock,
  ArrowLeft,
  MapPin,
  Camera,
  ShieldCheck,
  Volume2,
  VolumeX,
  Sparkles,
  AlertTriangle,
  Check,
  X,
  Activity,
} from 'lucide-react';
import { api } from '../services/api';
import { UltrasonicBroadcaster, BroadcasterTelemetry } from '../utils/ultrasonicAudioEngine';
import { AcousticWaveform3D } from '../components/3d/AcousticWaveform3D';
import { GeofenceGlobe3D } from '../components/3d/GeofenceGlobe3D';

export const LiveSessionView: React.FC = () => {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();

  const [liveData, setLiveData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [ending, setEnding] = useState(false);
  const [isBroadcasting, setIsBroadcasting] = useState(false);
  const [isAudioSuspended, setIsAudioSuspended] = useState(false);
  const [approvingStudentId, setApprovingStudentId] = useState<string | null>(null);
  const [playingTestSound, setPlayingTestSound] = useState(false);

  const [telemetry, setTelemetry] = useState<BroadcasterTelemetry>({
    active: false,
    suspended: false,
    frequencyHz: 17200,
    outputEnergy: 0,
    state: 'uninitialized',
  });

  const broadcasterRef = useRef<UltrasonicBroadcaster | null>(null);
  const initializedRef = useRef(false);

  // Poll broadcaster telemetry every 250ms for live animated UI soundwaves & state sync
  useEffect(() => {
    const timer = setInterval(() => {
      if (broadcasterRef.current) {
        const t = broadcasterRef.current.getTelemetry();
        setTelemetry(t);
        setIsBroadcasting(t.active);
        setIsAudioSuspended(t.suspended);
      }
    }, 250);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    broadcasterRef.current = new UltrasonicBroadcaster();

    if (sessionId) {
      fetchLiveView();

      // Connect to Socket.io for real-time live attendance updates
      const socket = io(import.meta.env.VITE_BACKEND_URL || undefined);
      socket.emit('join_session', sessionId);

      socket.on('ATTENDANCE_EVENT', (data: any) => {
        if (data.sessionId === sessionId) {
          fetchLiveView();
        }
      });

      socket.on('SESSION_ENDED', (data: any) => {
        if (data.sessionId === sessionId) {
          fetchLiveView();
        }
      });

      return () => {
        if (broadcasterRef.current) {
          broadcasterRef.current.stopBroadcast();
        }
        socket.disconnect();
      };
    }
  }, [sessionId]);

  // Global user-gesture handler to resume AudioContext if browser autoplay policy initially suspended it
  useEffect(() => {
    const handleUserGesture = async () => {
      if (broadcasterRef.current && broadcasterRef.current.isSuspended()) {
        const resumed = await broadcasterRef.current.resume();
        if (resumed) {
          setIsBroadcasting(true);
          setIsAudioSuspended(false);
        }
      }
    };

    window.addEventListener('click', handleUserGesture, { passive: true });
    window.addEventListener('keydown', handleUserGesture, { passive: true });
    window.addEventListener('touchstart', handleUserGesture, { passive: true });

    return () => {
      window.removeEventListener('click', handleUserGesture);
      window.removeEventListener('keydown', handleUserGesture);
      window.removeEventListener('touchstart', handleUserGesture);
    };
  }, []);

  const fetchLiveView = async () => {
    try {
      if (!sessionId) return;
      const res = await api.getSessionLiveView(sessionId);
      setLiveData(res);

      // Auto-start ultrasonic beacon once when session is loaded
      if (res.session?.status === 'ACTIVE' && broadcasterRef.current && !initializedRef.current) {
        initializedRef.current = true;
        const tokenStr = res.session.ultrasonicToken || '';
        const freqMatch = tokenStr.match(/-(\d+)$/);
        const freq = freqMatch ? parseInt(freqMatch[1]) : 17200;
        broadcasterRef.current.startBroadcast(freq).then((started) => {
          setIsBroadcasting(started);
          setIsAudioSuspended(broadcasterRef.current?.isSuspended() || false);
        });
      }
    } catch (err) {
      console.error('Failed to fetch live view:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleActivateBeacon = async () => {
    if (!broadcasterRef.current) return;
    if (broadcasterRef.current.isSuspended()) {
      await broadcasterRef.current.resume();
    } else {
      const tokenStr = liveData?.session?.ultrasonicToken || '';
      const freqMatch = tokenStr.match(/-(\d+)$/);
      const freq = freqMatch ? parseInt(freqMatch[1]) : 17200;
      await broadcasterRef.current.startBroadcast(freq);
    }
    const t = broadcasterRef.current.getTelemetry();
    setIsBroadcasting(t.active);
    setIsAudioSuspended(t.suspended);
  };

  const toggleUltrasonicBroadcast = async () => {
    if (!broadcasterRef.current) return;
    if (isBroadcasting) {
      broadcasterRef.current.stopBroadcast();
      setIsBroadcasting(false);
      setIsAudioSuspended(false);
    } else {
      await handleActivateBeacon();
    }
  };

  const handlePlayTestSound = async () => {
    if (!broadcasterRef.current) return;
    setPlayingTestSound(true);
    await broadcasterRef.current.playAudibleTestChirp();
    setTimeout(() => setPlayingTestSound(false), 600);
    if (broadcasterRef.current.isSuspended()) {
      await broadcasterRef.current.resume();
      setIsBroadcasting(broadcasterRef.current.isActive());
      setIsAudioSuspended(false);
    }
  };

  const handleEndSession = async () => {
    if (!sessionId) return;
    try {
      setEnding(true);
      if (broadcasterRef.current) {
        broadcasterRef.current.stopBroadcast();
        setIsBroadcasting(false);
      }
      await api.endSession(sessionId);
      fetchLiveView();
    } catch (err) {
      console.error(err);
    } finally {
      setEnding(false);
    }
  };

  const handle1TapApprove = async (studentId: string) => {
    if (!sessionId) return;
    try {
      setApprovingStudentId(studentId);
      await api.approveAttendance(sessionId, studentId);
      await fetchLiveView();
    } catch (err: any) {
      alert(err.message || 'Failed to approve attendance');
    } finally {
      setApprovingStudentId(null);
    }
  };

  const [isApprovingAll, setIsApprovingAll] = useState(false);

  const handleApproveAll = async () => {
    if (!sessionId) return;
    try {
      setIsApprovingAll(true);
      await api.approveAllPendingAttendance(sessionId);
      await fetchLiveView();
    } catch (err: any) {
      alert(err.message || 'Failed to approve all pending students');
    } finally {
      setIsApprovingAll(false);
    }
  };

  const handle1TapReject = async (studentId: string) => {
    if (!sessionId) return;
    try {
      setApprovingStudentId(studentId);
      await api.rejectAttendance(sessionId, studentId);
      await fetchLiveView();
    } catch (err: any) {
      alert(err.message || 'Failed to reject attendance');
    } finally {
      setApprovingStudentId(null);
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-slate-400 text-sm">Loading live attendance feed...</div>;
  }

  if (!liveData) {
    return <div className="p-8 text-center text-red-400 text-sm">Session not found.</div>;
  }

  const { session, totalEnrolled, presentCount, rejectedCount, pendingCount, students } = liveData;

  // Filter students who are pending teacher 1-tap approval
  const pendingApprovals = students.filter(
    (st: any) =>
      st.status === 'PENDING_APPROVAL' ||
      (st.status === 'PENDING' && st.faceVerified && st.gpsVerified)
  );

  return (
    <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 py-4 sm:py-8 space-y-4 sm:space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 glass-panel p-4 sm:p-7 rounded-2xl border border-white/[0.08]">
        <div className="flex items-center space-x-3.5 sm:space-x-4">
          <div>
            <div className="inline-flex items-center space-x-2 text-indigo-400 text-xs font-medium mb-1">
              <span className={`w-2 h-2 rounded-full ${session.status === 'ACTIVE' ? 'bg-emerald-400 animate-ping' : 'bg-slate-400'}`}></span>
              <span>{session.status === 'ACTIVE' ? 'Live Attendance Session' : 'Attendance Session Concluded'}</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">{session.subject?.name}</h1>
            <p className="text-xs text-slate-400 mt-0.5">
              {session.class?.name} • Section {session.section} • Geofence Radius: {session.allowedRadius}m
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-3">
          {session.status === 'ACTIVE' ? (
            <button
              onClick={handleEndSession}
              disabled={ending}
              className="w-full sm:w-auto px-4 py-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-300 font-medium text-xs transition"
            >
              {ending ? 'Ending...' : 'Conclude Session'}
            </button>
          ) : (
            <button
              onClick={() => navigate('/teacher')}
              className="w-full sm:w-auto px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-xs transition flex items-center space-x-1.5"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Dashboard</span>
            </button>
          )}
        </div>
      </div>

      {/* Browser Autoplay Warning Banner */}
      {session.status === 'ACTIVE' && isAudioSuspended && (
        <div
          onClick={handleActivateBeacon}
          className="p-3.5 sm:p-4 rounded-2xl bg-amber-500/15 border-2 border-amber-500/30 text-amber-300 text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 cursor-pointer hover:bg-amber-500/20 transition shadow-lg shadow-amber-500/5 animate-in fade-in"
        >
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 flex items-center justify-center shrink-0 border border-amber-500/30 text-amber-400">
              <VolumeX className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <p className="font-bold text-white text-xs sm:text-sm">Browser Paused Room Acoustic Beacon (Autoplay Policy)</p>
              <p className="text-[11px] text-amber-200/90 mt-0.5">
                Modern browsers require a physical click on this page to play sound. Tap anywhere here to activate the inaudible room beacon.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleActivateBeacon();
            }}
            className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shrink-0 shadow-sm transition flex items-center space-x-1.5"
          >
            <Volume2 className="w-4 h-4" />
            <span>Start Beacon</span>
          </button>
        </div>
      )}

      {/* Ultrasonic Acoustic Beacon Widget */}
      {session.status === 'ACTIVE' && (
        <div className="glass-panel p-4 sm:p-5 rounded-2xl border border-indigo-500/20 bg-indigo-500/[0.02] flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center space-x-3.5 min-w-0">
            <div
              className={`w-11 h-11 rounded-xl flex items-center justify-center border transition-all shrink-0 ${
                isBroadcasting
                  ? 'bg-indigo-500/20 border-indigo-400/40 text-indigo-300 shadow-[0_0_15px_rgba(99,102,241,0.25)]'
                  : 'bg-white/[0.04] border-white/[0.08] text-slate-400'
              }`}
            >
              {isBroadcasting ? <Volume2 className="w-5 h-5 animate-pulse" /> : <VolumeX className="w-5 h-5" />}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-white">
                  Ultrasonic Room Beacon
                </span>
                <span
                  className={`text-[11px] font-mono px-2 py-0.5 rounded-full font-medium ${
                    isBroadcasting
                      ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                      : isAudioSuspended
                      ? 'bg-amber-500/10 text-amber-300 border border-amber-500/20 animate-pulse'
                      : 'bg-white/[0.05] text-slate-400'
                  }`}
                >
                  {isBroadcasting
                    ? '● Active Carrier (Inaudible)'
                    : isAudioSuspended
                    ? '⚠️ Browser Paused (Tap to Start)'
                    : '○ Standby'}
                </span>
                <span className="text-[10px] text-indigo-400 font-mono bg-indigo-500/[0.08] px-2 py-0.5 rounded border border-indigo-500/20">
                  {session.ultrasonicToken || `AGY-U2-${telemetry.frequencyHz}`}
                </span>
                {isBroadcasting && (
                  <span className="text-[10px] text-emerald-400 font-mono bg-emerald-500/[0.08] px-2 py-0.5 rounded border border-emerald-500/20">
                    {telemetry.frequencyHz.toLocaleString()} Hz ±35Hz FM
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Class-bound inaudible acoustic waves active in this room. Eliminates remote attendance and prevents spoofing.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto shrink-0">
            {/* Live Acoustic Soundwave Visualizer Bars */}
            <div
              title={isBroadcasting ? 'Live Acoustic Spectrum Active' : 'Beacon Inactive'}
              className="flex items-center space-x-1 h-8 px-3 rounded-xl bg-black/40 border border-white/[0.08] shrink-0"
            >
              {[25, 60, 90, 45, 80, 55, 100, 70, 85, 35].map((h, i) => (
                <span
                  key={i}
                  className={`w-1 rounded-full transition-all duration-150 ${
                    isBroadcasting ? 'bg-indigo-400' : 'bg-slate-700'
                  }`}
                  style={{
                    height: isBroadcasting
                      ? `${Math.max(20, Math.min(100, h * 0.85))}%`
                      : '20%',
                    opacity: isBroadcasting ? 0.9 : 0.25,
                  }}
                />
              ))}
            </div>

            <button
              onClick={handlePlayTestSound}
              disabled={playingTestSound}
              title="Plays a brief audible chime so you can confirm your device speaker is on"
              className="px-3 py-2 rounded-xl text-xs font-medium bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-indigo-300 transition flex items-center space-x-1.5"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>{playingTestSound ? 'Chiming...' : '🔊 Test Speaker'}</span>
            </button>

            <button
              onClick={toggleUltrasonicBroadcast}
              className={`px-4 py-2 rounded-xl text-xs font-medium transition flex items-center justify-center space-x-2 shrink-0 ${
                isBroadcasting
                  ? 'bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.1] text-slate-200'
                  : 'btn-primary text-white shadow-sm'
              }`}
            >
              {isBroadcasting ? (
                <>
                  <VolumeX className="w-4 h-4" />
                  <span>Pause Beacon</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-4 h-4" />
                  <span>Activate Acoustic Beacon</span>
                </>
              )}
            </button>
          </div>

          {/* 3D Ultrasonic Waveform Spectrum Visualizer */}
          <div className="w-full h-44 rounded-2xl bg-black/50 border border-indigo-500/30 overflow-hidden relative shadow-lg">
            <AcousticWaveform3D
              frequencyHz={telemetry.frequencyHz || 17200}
              active={isBroadcasting}
              className="w-full h-full"
            />
          </div>
        </div>
      )}

      {/* Real-time KPI Counters */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 sm:gap-4">
        <div className="glass-card p-3.5 sm:p-5 rounded-xl sm:rounded-2xl border border-white/[0.07]">
          <span className="text-xs font-medium text-slate-400">Enrolled Students</span>
          <p className="text-xl sm:text-3xl font-bold tracking-tight text-white mt-1.5 sm:mt-2">{totalEnrolled}</p>
        </div>

        <div className="glass-card p-3.5 sm:p-5 rounded-xl sm:rounded-2xl border border-emerald-500/20 bg-emerald-500/[0.02]">
          <span className="text-xs font-medium text-emerald-400">Verified Present</span>
          <p className="text-xl sm:text-3xl font-bold tracking-tight text-emerald-400 mt-1.5 sm:mt-2">{presentCount}</p>
        </div>

        <div className="glass-card p-3.5 sm:p-5 rounded-xl sm:rounded-2xl border border-amber-500/20 bg-amber-500/[0.02]">
          <span className="text-xs font-medium text-amber-400">Awaiting Approval</span>
          <p className="text-xl sm:text-3xl font-bold tracking-tight text-amber-400 mt-1.5 sm:mt-2">{pendingApprovals.length}</p>
        </div>

        <div className="glass-card p-3.5 sm:p-5 rounded-xl sm:rounded-2xl border border-red-500/20 bg-red-500/[0.02]">
          <span className="text-xs font-medium text-red-400">Failed / Rejected</span>
          <p className="text-xl sm:text-3xl font-bold tracking-tight text-red-400 mt-1.5 sm:mt-2">{rejectedCount}</p>
        </div>
      </div>

      {/* Dedicated 1-Tap Approval Section for Missed Audio */}
      {pendingApprovals.length > 0 && (
        <div className="glass-panel p-4 sm:p-6 rounded-2xl border border-amber-500/30 bg-amber-500/[0.03] space-y-4 animate-in fade-in">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center space-x-2 text-amber-400">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <div>
                <h2 className="text-sm font-semibold text-white">
                  Awaiting Instructor Approval ({pendingApprovals.length})
                </h2>
                <p className="text-[11px] text-amber-300/80">
                  Biometric Face Verified • Acoustic signal missed due to device case/filter
                </p>
              </div>
            </div>

            <button
              onClick={handleApproveAll}
              disabled={isApprovingAll}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md transition flex items-center space-x-1.5 shrink-0 self-start sm:self-auto disabled:opacity-50 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{isApprovingAll ? 'Approving All...' : `1-Tap Approve All (${pendingApprovals.length})`}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {pendingApprovals.map((st: any) => (
              <div
                key={st.studentId}
                className="p-3.5 sm:p-4 rounded-xl bg-slate-900/90 border border-amber-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4"
              >
                <div>
                  <div className="flex items-center space-x-2">
                    <span className="font-medium text-white text-sm">{st.name}</span>
                    <span className="font-mono text-xs text-slate-400">({st.rollNumber})</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 mt-1.5 text-[11px]">
                    <span className="px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-300 font-medium border border-indigo-500/20">
                      Face: {(st.faceSimilarity * 100).toFixed(1)}% Match
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-300 font-medium border border-emerald-500/20">
                      GPS: In Range ({st.gpsDistance ? `${Math.round(st.gpsDistance)}m` : 'Pass'})
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-300 font-medium border border-amber-500/20">
                      Audio Missed
                    </span>
                  </div>
                </div>

                <div className="flex items-center space-x-2 shrink-0 self-end sm:self-center">
                  <button
                    onClick={() => handle1TapApprove(st.studentId)}
                    disabled={approvingStudentId === st.studentId}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-xs shadow-sm transition flex items-center space-x-1.5 disabled:opacity-50"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{approvingStudentId === st.studentId ? 'Approving...' : 'Approve'}</span>
                  </button>

                  <button
                    onClick={() => handle1TapReject(st.studentId)}
                    disabled={approvingStudentId === st.studentId}
                    className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-400 transition disabled:opacity-50"
                    title="Reject Check-in"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Student Verification Stream Table */}
      <div className="glass-panel p-4 sm:p-6 rounded-2xl border border-white/[0.08] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-white">Live Verification Activity</h3>
          <span className="text-xs text-emerald-400 font-medium flex items-center space-x-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
            <span>Real-time Stream Connected</span>
          </span>
        </div>

        <div className="overflow-x-auto -mx-4 sm:mx-0 px-4 sm:px-0">
          <table className="min-w-[680px] w-full text-left text-xs">
            <thead className="bg-white/[0.02] uppercase text-slate-400 border-b border-white/[0.06] font-medium">
              <tr>
                <th className="p-3">Student Name</th>
                <th className="p-3">USN / Roll No</th>
                <th className="p-3 text-center">GPS Fix</th>
                <th className="p-3 text-center">Face Match</th>
                <th className="p-3 text-center">Acoustic Beacon</th>
                <th className="p-3 text-center">Liveness</th>
                <th className="p-3 text-right">Session Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.04]">
              {students.map((st: any) => (
                <tr key={st.studentId} className="hover:bg-white/[0.02] transition">
                  <td className="p-3 font-medium text-white">{st.name}</td>
                  <td className="p-3 font-mono text-slate-400">{st.rollNumber}</td>
                  <td className="p-3 text-center">
                    {st.gpsVerified ? (
                      <span className="text-emerald-400 font-medium">Pass</span>
                    ) : st.status === 'PENDING' ? (
                      <span className="text-slate-500">-</span>
                    ) : (
                      <span className="text-red-400 font-medium">Fail</span>
                    )}
                  </td>
                  <td className="p-3 text-center font-mono">
                    {st.faceSimilarity > 0 ? (
                      <span className="text-indigo-300 font-medium">{(st.faceSimilarity * 100).toFixed(1)}%</span>
                    ) : (
                      <span className="text-slate-500">-</span>
                    )}
                  </td>
                  <td className="p-3 text-center">
                    {st.audioVerified ? (
                      <span className="text-emerald-400 font-medium">Detected</span>
                    ) : st.teacherApproved ? (
                      <span className="text-indigo-300 font-medium">Approved</span>
                    ) : st.status === 'PENDING_APPROVAL' ? (
                      <span className="text-amber-400 font-medium">Pending</span>
                    ) : (
                      <span className="text-slate-500">-</span>
                    )}
                  </td>
                  <td className="p-3 text-center">
                    {st.livenessVerified ? (
                      <span className="text-emerald-400 font-medium">Pass</span>
                    ) : st.status === 'PENDING' ? (
                      <span className="text-slate-500">-</span>
                    ) : (
                      <span className="text-red-400 font-medium">Fail</span>
                    )}
                  </td>
                  <td className="p-3 text-right">
                    {st.status === 'PRESENT' && (
                      <span className="inline-block px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-medium">
                        Present
                      </span>
                    )}
                    {st.status === 'REJECTED' && (
                      <span className="inline-block px-2.5 py-1 rounded-full bg-red-500/10 text-red-400 border border-red-500/20 font-medium">
                        Rejected
                      </span>
                    )}
                    {st.status === 'PENDING_APPROVAL' && (
                      <button
                        onClick={() => handle1TapApprove(st.studentId)}
                        disabled={approvingStudentId === st.studentId}
                        className="inline-block px-2.5 py-1 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 font-medium transition"
                      >
                        Approve
                      </button>
                    )}
                    {st.status === 'PENDING' && (
                      <span className="inline-block px-2.5 py-1 rounded-full bg-white/[0.04] text-slate-400 border border-white/[0.08] font-normal">
                        Pending
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
