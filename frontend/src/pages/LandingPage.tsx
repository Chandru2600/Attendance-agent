import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  MapPin,
  Camera,
  Sparkles,
  CheckCircle2,
  ArrowRight,
  Database,
  UserCheck,
  Radio,
  Lock,
  Volume2,
  Activity,
  Layers,
  Clock,
  Zap,
  Globe,
  Sliders,
  AlertTriangle,
  Play,
  RotateCcw,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { BiometricHologram3D } from '../components/3d/BiometricHologram3D';
import { GeofenceGlobe3D } from '../components/3d/GeofenceGlobe3D';
import { AcousticWaveform3D } from '../components/3d/AcousticWaveform3D';
import { FlowFieldCanvas } from '../components/3d/FlowFieldCanvas';

export const LandingPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  // Active 3D Visualizer Tab
  const [active3DTab, setActive3DTab] = useState<'biometric' | 'geofence' | 'acoustic'>('biometric');

  // Interactive Live Simulator State
  const [simState, setSimState] = useState<{
    face: 'idle' | 'checking' | 'pass';
    gps: 'idle' | 'checking' | 'pass';
    acoustic: 'idle' | 'checking' | 'pass';
    overall: 'idle' | 'verifying' | 'granted';
  }>({
    face: 'idle',
    gps: 'idle',
    acoustic: 'idle',
    overall: 'idle',
  });

  const runSimulation = () => {
    setSimState({ face: 'checking', gps: 'idle', acoustic: 'idle', overall: 'verifying' });
    setActive3DTab('biometric');

    setTimeout(() => {
      setSimState((prev) => ({ ...prev, face: 'pass', gps: 'checking' }));
      setActive3DTab('geofence');
    }, 900);

    setTimeout(() => {
      setSimState((prev) => ({ ...prev, gps: 'pass', acoustic: 'checking' }));
      setActive3DTab('acoustic');
    }, 1800);

    setTimeout(() => {
      setSimState({ face: 'pass', gps: 'pass', acoustic: 'pass', overall: 'granted' });
    }, 2600);
  };

  const resetSimulation = () => {
    setSimState({ face: 'idle', gps: 'idle', acoustic: 'idle', overall: 'idle' });
  };

  return (
    <div className="relative min-h-screen bg-[#0a0f1c] text-slate-100 flex flex-col selection:bg-indigo-500 selection:text-white overflow-hidden">
      <FlowFieldCanvas particleCount={110} color="#6366f1" showRadarScan={true} />
      {/* Hero Section */}
      <section className="relative z-10 pt-12 sm:pt-16 pb-16 sm:pb-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Left Column: Headlines & Controls */}
            <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
              {/* Badge */}
              <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-white/[0.04] border border-white/10 text-slate-300 text-xs font-medium">
                <span>SDMCET Institutional Attendance Portal</span>
              </div>

              {/* Title */}
              <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-white leading-[1.15]">
                Verified Classroom{' '}
                <span className="text-indigo-400 block sm:inline">
                  Attendance Management.
                </span>
              </h1>

              {/* Subtitle */}
              <p className="text-sm sm:text-base text-slate-400 max-w-2xl leading-relaxed">
                Multi-factor classroom attendance using face verification, campus GPS geofencing, and room acoustic confirmation.
              </p>

              {/* Primary Portal Actions */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center lg:justify-start gap-3 pt-2">
                <button
                  onClick={() => navigate('/login')}
                  className="px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 font-semibold text-white transition flex items-center justify-center space-x-2 text-xs cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Sign In to Portal</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>

                <button
                  onClick={() => navigate('/register')}
                  className="px-5 py-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 font-semibold text-white transition flex items-center justify-center space-x-2 text-xs cursor-pointer"
                >
                  <UserCheck className="w-4 h-4 text-emerald-400" />
                  <span>Create Account</span>
                </button>
              </div>

              {/* Live Metric Pills */}
              <div className="grid grid-cols-3 gap-2.5 pt-4 max-w-lg mx-auto lg:mx-0">
                <div className="bg-white/[0.03] border border-white/[0.08] p-3 rounded-xl text-center lg:text-left">
                  <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider block">Identity</span>
                  <span className="text-sm font-semibold text-white">Face Match</span>
                </div>
                <div className="bg-white/[0.03] border border-white/[0.08] p-3 rounded-xl text-center lg:text-left">
                  <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider block">Location</span>
                  <span className="text-sm font-semibold text-white">Campus GPS</span>
                </div>
                <div className="bg-white/[0.03] border border-white/[0.08] p-3 rounded-xl text-center lg:text-left">
                  <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider block">Room</span>
                  <span className="text-sm font-semibold text-white">18 kHz Beacon</span>
                </div>
              </div>
            </div>

            {/* Right Column: Interactive 3D Viewport */}
            <div className="lg:col-span-5">
              <div className="bg-[#111622] border border-white/10 rounded-2xl p-5 shadow-xl">
                {/* 3D Viewport Header & Selector Tabs */}
                <div className="flex items-center justify-between border-b border-white/[0.08] pb-3 mb-3">
                  <div className="flex items-center space-x-2">
                    <span className="text-xs font-semibold text-slate-200">Verification Preview</span>
                  </div>
                  <div className="flex items-center space-x-1 bg-black/40 p-1 rounded-xl border border-white/[0.08]">
                    <button
                      onClick={() => setActive3DTab('biometric')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition ${
                        active3DTab === 'biometric' ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Face
                    </button>
                    <button
                      onClick={() => setActive3DTab('geofence')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition ${
                        active3DTab === 'geofence' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Geofence
                    </button>
                    <button
                      onClick={() => setActive3DTab('acoustic')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition ${
                        active3DTab === 'acoustic' ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Acoustic
                    </button>
                  </div>
                </div>

                {/* Dynamic 3D Element Viewport */}
                <div className="h-[280px] sm:h-[320px] w-full rounded-2xl bg-black/50 border border-white/[0.06] relative overflow-hidden flex items-center justify-center">
                  {active3DTab === 'biometric' && <BiometricHologram3D scanning={true} activeColor="#22d3ee" />}
                  {active3DTab === 'geofence' && <GeofenceGlobe3D radiusMeters={25} activeColor="#10b981" />}
                  {active3DTab === 'acoustic' && <AcousticWaveform3D frequencyHz={17800} active={true} />}
                </div>

                {/* Interactive Multi-Factor Simulator Controls */}
                <div className="mt-4 pt-3 border-t border-white/[0.08] space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-300 font-medium">Interactive Multi-Factor Simulator</span>
                    {simState.overall !== 'idle' ? (
                      <button
                        onClick={resetSimulation}
                        className="text-[11px] text-slate-400 hover:text-white flex items-center space-x-1"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Reset</span>
                      </button>
                    ) : (
                      <button
                        onClick={runSimulation}
                        className="px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-semibold flex items-center space-x-1.5 transition"
                      >
                        <Play className="w-3 h-3 fill-white" />
                        <span>Simulate Verification</span>
                      </button>
                    )}
                  </div>

                  {/* Simulator Step Progress */}
                  <div className="grid grid-cols-3 gap-2 text-[11px] font-mono">
                    <div
                      className={`p-2 rounded-xl border text-center transition ${
                        simState.face === 'pass'
                          ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                          : simState.face === 'checking'
                          ? 'bg-cyan-500/15 border-cyan-500/30 text-cyan-300 animate-pulse'
                          : 'bg-white/[0.02] border-white/[0.06] text-slate-400'
                      }`}
                    >
                      <span>1. Face 98%</span>
                    </div>

                    <div
                      className={`p-2 rounded-xl border text-center transition ${
                        simState.gps === 'pass'
                          ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                          : simState.gps === 'checking'
                          ? 'bg-cyan-500/15 border-cyan-500/30 text-cyan-300 animate-pulse'
                          : 'bg-white/[0.02] border-white/[0.06] text-slate-400'
                      }`}
                    >
                      <span>2. GPS 12m</span>
                    </div>

                    <div
                      className={`p-2 rounded-xl border text-center transition ${
                        simState.acoustic === 'pass'
                          ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                          : simState.acoustic === 'checking'
                          ? 'bg-purple-500/15 border-purple-500/30 text-purple-300 animate-pulse'
                          : 'bg-white/[0.02] border-white/[0.06] text-slate-400'
                      }`}
                    >
                      <span>3. Beacon 18kHz</span>
                    </div>
                  </div>

                  {/* Simulator Outcome Result */}
                  {simState.overall === 'granted' && (
                    <div className="p-2.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-semibold flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        <span>ATTENDANCE GRANTED (Audit #AAA-90218)</span>
                      </div>
                      <span className="font-mono text-[10px] bg-emerald-500/30 px-2 py-0.5 rounded">0.42s latency</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3-Layer Verification Section */}
      <section className="relative z-10 py-16 sm:py-20 border-t border-white/[0.06] bg-[#080c17]/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Three-Factor Verification
            </h2>
            <p className="text-sm text-slate-400 mt-2">
              Identity, campus location, and classroom presence verified together.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Layer 1: Face Biometrics */}
            <div className="bg-[#111622] p-6 rounded-2xl border border-white/10">
              <div className="w-10 h-10 rounded-xl bg-cyan-500/10 text-cyan-400 flex items-center justify-center mb-4 border border-cyan-500/20">
                <Camera className="w-5 h-5" />
              </div>
              <span className="text-[11px] font-mono text-cyan-400 uppercase tracking-wider block font-semibold">Layer 1 · Identity</span>
              <h3 className="text-base font-bold text-white mt-1 mb-2">128-D Face Recognition</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Extracts facial descriptors in-browser and checks cosine similarity with blink and chromatic flash liveness.
              </p>
            </div>

            {/* Layer 2: GPS Geofence */}
            <div className="bg-[#111622] p-6 rounded-2xl border border-white/10">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center mb-4 border border-emerald-500/20">
                <MapPin className="w-5 h-5" />
              </div>
              <span className="text-[11px] font-mono text-emerald-400 uppercase tracking-wider block font-semibold">Layer 2 · Campus</span>
              <h3 className="text-base font-bold text-white mt-1 mb-2">GPS Geofencing</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Multi-sample geolocation lock using Haversine distance against the instructor's classroom radius.
              </p>
            </div>

            {/* Layer 3: Acoustic Beacon */}
            <div className="bg-[#111622] p-6 rounded-2xl border border-white/10">
              <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center mb-4 border border-indigo-500/20">
                <Volume2 className="w-5 h-5" />
              </div>
              <span className="text-[11px] font-mono text-indigo-400 uppercase tracking-wider block font-semibold">Layer 3 · Room</span>
              <h3 className="text-base font-bold text-white mt-1 mb-2">Ultrasonic Beacon</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Session-bound 17.2–18.2 kHz audio tone contained by classroom walls and filtered out by VoIP calls.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Legacy vs AttendAI Comparison Matrix */}
      <section className="py-16 sm:py-24 relative z-10 border-t border-white/[0.06]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white">Vulnerability vs. Zero-Trust Comparison</h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-2">How AttendAI eliminates every conventional proxy attack vector.</p>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-white/[0.08] bg-slate-900/60 backdrop-blur-xl">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-white/[0.04] text-slate-300 font-semibold border-b border-white/[0.08]">
                <tr>
                  <th className="p-4">Mechanism</th>
                  <th className="p-4">Common Bypass Method</th>
                  <th className="p-4 text-cyan-400">AttendAI Multi-Layer Defense</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05] text-slate-300">
                <tr>
                  <td className="p-4 font-semibold text-white">Paper Roll-Call</td>
                  <td className="p-4 text-rose-400">Buddy punching &amp; forged signature sheets</td>
                  <td className="p-4 text-emerald-400 font-medium">128-D Biometric Face Lock + Liveness</td>
                </tr>
                <tr>
                  <td className="p-4 font-semibold text-white">Projected QR Codes</td>
                  <td className="p-4 text-rose-400">Photo shared on WhatsApp groups in 5 seconds</td>
                  <td className="p-4 text-emerald-400 font-medium">Ultrasonic sound cannot travel over WhatsApp/VoIP</td>
                </tr>
                <tr>
                  <td className="p-4 font-semibold text-white">RFID / NFC Cards</td>
                  <td className="p-4 text-rose-400">Handing 5 student IDs to one classmate</td>
                  <td className="p-4 text-emerald-400 font-medium">Biometric facial match linked to student ID</td>
                </tr>
                <tr>
                  <td className="p-4 font-semibold text-white">Simple GPS Apps</td>
                  <td className="p-4 text-rose-400">Android Fake GPS / Mock Location apps</td>
                  <td className="p-4 text-emerald-400 font-medium">Classroom ultrasonic acoustic verification</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto border-t border-white/[0.06] bg-[#05080f] py-8 relative z-10 text-xs text-slate-400">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center space-x-2">
            <ShieldCheck className="w-4 h-4 text-cyan-400" />
            <span className="font-bold text-white">Autonomous Attendance Agent</span>
            <span>&bull; Smart &bull; Secure &bull; Reliable</span>
          </div>
          <div className="flex items-center space-x-4">
            <span className="font-mono text-[11px] text-cyan-400/80">3D WebGL Multi-Factor Engine</span>
            <span className="text-slate-500">&copy; 2026 Institutional Platform</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
