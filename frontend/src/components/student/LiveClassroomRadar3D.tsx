import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Radio, MapPin, Volume2, ArrowRight, ShieldCheck, Camera, Sparkles, Activity } from 'lucide-react';
import { Tilt3DCard } from '../3d/Tilt3DCard';

interface ActiveSessionItem {
  id: string;
  subject?: { code: string; name: string };
  class?: { name: string; section?: string };
  allowedRadius?: number;
  alreadyMarked?: boolean;
  ultrasonicToken?: string;
  teacher?: { user?: { name?: string } };
}

interface LiveClassroomRadar3DProps {
  activeSessions: ActiveSessionItem[];
}

export const LiveClassroomRadar3D: React.FC<LiveClassroomRadar3DProps> = ({ activeSessions }) => {
  const navigate = useNavigate();
  const [radarPulse, setRadarPulse] = useState(0);

  // Simulated beacon scan frequency telemetry
  const active = activeSessions.length > 0 ? activeSessions[0] : null;

  useEffect(() => {
    const timer = setInterval(() => {
      setRadarPulse((p) => (p + 1) % 100);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <Tilt3DCard
      className="glass-panel p-5 sm:p-7 rounded-2xl border border-cyan-500/30 bg-gradient-to-br from-cyan-950/20 via-[#0a0f1d] to-slate-900 shadow-2xl relative overflow-hidden"
      glowColor="rgba(6, 182, 212, 0.25)"
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/[0.08] pb-4 mb-5">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shrink-0">
            <Radio className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-bold text-white flex items-center space-x-2">
              <span>Campus Acoustic Beacon Scanner</span>
              <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${
                active ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30 animate-pulse' : 'bg-white/[0.05] text-slate-400 border-white/[0.1]'
              }`}>
                {active ? '● BEACON ACTIVE' : '○ RADAR STANDBY'}
              </span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Real-time inaudible ultrasonic audio sensor &amp; campus geofence locator
            </p>
          </div>
        </div>

        {active && !active.alreadyMarked && (
          <button
            onClick={() => navigate(`/mark-attendance/${active.id}`)}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 via-indigo-600 to-blue-600 hover:from-cyan-400 hover:to-indigo-500 text-white font-semibold text-xs shadow-lg shadow-cyan-500/25 transition flex items-center space-x-2 cursor-pointer self-start md:self-auto"
          >
            <Camera className="w-4 h-4" />
            <span>Launch 3D Check-in Cockpit</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
        {/* Interactive Spatial Circular Radar Scanner Display */}
        <div className="md:col-span-5 flex justify-center">
          <div className="relative w-48 h-48 rounded-full bg-slate-950 border border-cyan-500/40 flex items-center justify-center overflow-hidden shadow-2xl">
            {/* Rotating Conic Laser Sweep */}
            <div
              className="absolute inset-0 rounded-full bg-[conic-gradient(from_0deg,transparent_0_310deg,rgba(6,182,212,0.35)_360deg)] animate-spin pointer-events-none"
              style={{ animationDuration: '3s' }}
            />

            {/* Radar concentric rings */}
            <div className="absolute w-36 h-36 rounded-full border border-cyan-500/20 pointer-events-none" />
            <div className="absolute w-24 h-24 rounded-full border border-cyan-500/30 pointer-events-none" />
            <div className="absolute w-12 h-12 rounded-full border border-cyan-500/40 pointer-events-none" />

            {/* Crosshairs */}
            <div className="absolute inset-x-0 h-px bg-cyan-500/20 pointer-events-none" />
            <div className="absolute inset-y-0 w-px bg-cyan-500/20 pointer-events-none" />

            {/* Center Beacon Transmitter Node */}
            <div className="relative z-10 w-9 h-9 rounded-full bg-cyan-500/20 border border-cyan-400 flex items-center justify-center text-cyan-300 shadow-lg shadow-cyan-500/30">
              <Radio className="w-4 h-4 animate-ping" />
            </div>

            {/* If Active Session: Blip Target Node */}
            {active && (
              <div
                className="absolute z-20 w-4 h-4 flex items-center justify-center transition-all duration-1000"
                style={{ transform: 'translate(28px, -24px)' }}
              >
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-[0_0_12px_#34d399]" />
                <span className="absolute w-6 h-6 rounded-full border border-emerald-400 animate-ping" />
              </div>
            )}

            {/* Live Telemetry Pill at bottom of radar */}
            <div className="absolute bottom-2 inset-x-4 text-center pointer-events-none">
              <span className="px-2 py-0.5 rounded-full bg-black/85 backdrop-blur-md border border-white/10 text-[9px] font-mono text-cyan-300">
                {active ? 'Lock: 17,800 Hz • ~12m' : 'Sweep: 17.2 - 18.2 kHz'}
              </span>
            </div>
          </div>
        </div>

        {/* Right Details Panel */}
        <div className="md:col-span-7 space-y-3.5">
          {active ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-mono text-cyan-400 uppercase tracking-widest block font-semibold">
                    Detected Active Lecture
                  </span>
                  <h4 className="text-base sm:text-lg font-bold text-white">
                    {active.subject?.name} <span className="text-xs font-mono text-slate-400">({active.subject?.code})</span>
                  </h4>
                </div>
                {active.alreadyMarked ? (
                  <span className="px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs font-semibold">
                    ✓ Attendance Marked
                  </span>
                ) : (
                  <span className="px-3 py-1 rounded-full bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-xs font-semibold animate-pulse">
                    Broadcasting Live
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs font-mono">
                <div className="bg-white/[0.03] p-2.5 rounded-xl border border-white/[0.06]">
                  <span className="text-[10px] text-slate-400 block uppercase">Classroom</span>
                  <span className="font-semibold text-white">{active.class?.name || 'LH-204'}</span>
                </div>
                <div className="bg-white/[0.03] p-2.5 rounded-xl border border-white/[0.06]">
                  <span className="text-[10px] text-slate-400 block uppercase">Ultrasonic Beacon</span>
                  <span className="font-semibold text-cyan-400">17,800 Hz Carrier</span>
                </div>
                <div className="bg-white/[0.03] p-2.5 rounded-xl border border-white/[0.06]">
                  <span className="text-[10px] text-slate-400 block uppercase">Max Boundary</span>
                  <span className="font-semibold text-emerald-400">{active.allowedRadius || 25} meters</span>
                </div>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed">
                The instructor is currently transmitting an inaudible ultrasonic acoustic token inside the room. Physical walls contain the signal. Tap above to verify presence.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 text-center md:text-left">
              <span className="text-[11px] font-mono text-slate-400 uppercase tracking-wider block font-semibold">
                Classroom Monitoring
              </span>
              <h4 className="text-base font-bold text-white">No Active Session in Progress Right Now</h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                The radar is actively listening for classroom audio beacons in the background. When your professor initiates attendance, the live frequency blip will appear automatically.
              </p>
              <div className="flex items-center justify-center md:justify-start space-x-2 text-[11px] font-mono text-cyan-400 pt-1">
                <Activity className="w-3.5 h-3.5 animate-pulse" />
                <span>Background Web Audio FFT listener standby</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </Tilt3DCard>
  );
};
