import React, { useState, useMemo } from 'react';
import { Calculator, AlertTriangle, CheckCircle2, TrendingDown, TrendingUp, Sliders, Sparkles } from 'lucide-react';
import { Tilt3DCard } from '../3d/Tilt3DCard';

interface SubjectInfo {
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  conducted: number;
  attended: number;
  missed: number;
  percentage: number;
}

interface BunkCalculatorProps {
  subjects: SubjectInfo[];
  overallConducted: number;
  overallAttended: number;
  overallPercentage: number;
}

export const BunkCalculator: React.FC<BunkCalculatorProps> = ({
  subjects,
  overallConducted,
  overallAttended,
  overallPercentage,
}) => {
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('OVERALL');
  const [missClasses, setMissClasses] = useState<number>(0);
  const [attendClasses, setAttendClasses] = useState<number>(0);

  // Active base data
  const activeData = useMemo(() => {
    if (selectedSubjectId === 'OVERALL' || subjects.length === 0) {
      return {
        name: 'Overall Semester Attendance',
        code: 'ALL',
        conducted: overallConducted,
        attended: overallAttended,
        currentPct: overallConducted > 0 ? overallPercentage : 0,
      };
    }
    const found = subjects.find((s) => s.subjectId === selectedSubjectId);
    if (!found) {
      return {
        name: 'Overall Semester Attendance',
        code: 'ALL',
        conducted: overallConducted,
        attended: overallAttended,
        currentPct: overallConducted > 0 ? overallPercentage : 0,
      };
    }
    return {
      name: found.subjectName,
      code: found.subjectCode,
      conducted: found.conducted,
      attended: found.attended,
      currentPct: found.conducted > 0 ? found.percentage : 0,
    };
  }, [selectedSubjectId, subjects, overallConducted, overallAttended, overallPercentage]);

  // Recalculated simulated metrics
  const simulated = useMemo(() => {
    const baseC = activeData.conducted;
    const baseA = activeData.attended;

    const newConducted = baseC + missClasses + attendClasses;
    const newAttended = baseA + attendClasses;
    const simulatedPct = newConducted > 0 ? Math.round((newAttended / newConducted) * 1000) / 10 : 0;

    // Maximum safe bunks before falling below 75%
    // (baseA - bunks) / baseC >= 0.75  =>  bunks <= (4*baseA - 3*baseC)/3
    const maxSafeBunks = Math.max(0, Math.floor((4 * baseA - 3 * baseC) / 3));

    // Recovery classes needed if currently below 75%
    // (baseA + x) / (baseC + x) >= 0.75  =>  x >= 3*baseC - 4*baseA
    const recoveryNeeded = simulatedPct < 75 ? Math.max(1, Math.ceil(3 * newConducted - 4 * newAttended)) : 0;

    // Classes needed to reach 85% buffer
    const classesFor85 = Math.max(0, Math.ceil((0.85 * newConducted - newAttended) / 0.15));

    return {
      newConducted,
      newAttended,
      simulatedPct,
      pctDelta: Math.round((simulatedPct - activeData.currentPct) * 10) / 10,
      maxSafeBunks,
      recoveryNeeded,
      classesFor85,
    };
  }, [activeData, missClasses, attendClasses]);

  return (
    <Tilt3DCard
      className="glass-panel p-5 sm:p-7 rounded-2xl border border-indigo-500/30 bg-gradient-to-br from-indigo-950/25 via-[#0b0f1d] to-slate-900 shadow-2xl relative overflow-hidden"
      glowColor="rgba(99, 102, 241, 0.25)"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/[0.08] pb-4 mb-5">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400 shrink-0">
            <Calculator className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-bold text-white flex items-center space-x-2">
              <span>Smart Bunk &amp; Attendance Simulator</span>
              <span className="text-[10px] bg-indigo-500/20 text-indigo-300 font-mono px-2 py-0.5 rounded-full border border-indigo-500/30">
                Interactive
              </span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Simulate missing future lectures or attending consecutive classes to predict exact exam standing.
            </p>
          </div>
        </div>

        {/* Course Filter Dropdown */}
        <select
          value={selectedSubjectId}
          onChange={(e) => {
            setSelectedSubjectId(e.target.value);
            setMissClasses(0);
            setAttendClasses(0);
          }}
          className="bg-slate-900 border border-white/[0.12] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-400 cursor-pointer self-start sm:self-auto"
        >
          <option value="OVERALL">Overall Attendance Summary</option>
          {subjects.map((s) => (
            <option key={s.subjectId} value={s.subjectId}>
              {s.subjectCode} — {s.subjectName} ({s.percentage}%)
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* Left Column: Interactive Simulation Sliders */}
        <div className="lg:col-span-7 space-y-5">
          {/* Slider 1: Miss Upcoming Classes */}
          <div className="bg-white/[0.02] p-4 rounded-xl border border-white/[0.06] space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300 font-medium flex items-center space-x-1.5">
                <TrendingDown className="w-4 h-4 text-rose-400" />
                <span>Simulate Missing Future Classes:</span>
              </span>
              <span className="font-mono font-bold text-rose-400 text-sm bg-rose-500/10 px-2.5 py-0.5 rounded border border-rose-500/20">
                {missClasses} {missClasses === 1 ? 'class' : 'classes'}
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="10"
              step="1"
              value={missClasses}
              onChange={(e) => setMissClasses(parseInt(e.target.value) || 0)}
              className="w-full accent-rose-500 cursor-pointer bg-white/10 h-2 rounded-lg"
            />
            <div className="flex justify-between text-[10px] text-slate-400 font-mono">
              <span>0 (None)</span>
              <span>5 classes</span>
              <span>10 classes</span>
            </div>
          </div>

          {/* Slider 2: Attend Future Consecutive Classes */}
          <div className="bg-white/[0.02] p-4 rounded-xl border border-white/[0.06] space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300 font-medium flex items-center space-x-1.5">
                <TrendingUp className="w-4 h-4 text-emerald-400" />
                <span>Simulate Attending Extra Classes:</span>
              </span>
              <span className="font-mono font-bold text-emerald-400 text-sm bg-emerald-500/10 px-2.5 py-0.5 rounded border border-emerald-500/20">
                +{attendClasses} {attendClasses === 1 ? 'class' : 'classes'}
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="15"
              step="1"
              value={attendClasses}
              onChange={(e) => setAttendClasses(parseInt(e.target.value) || 0)}
              className="w-full accent-emerald-500 cursor-pointer bg-white/10 h-2 rounded-lg"
            />
            <div className="flex justify-between text-[10px] text-slate-400 font-mono">
              <span>0 (None)</span>
              <span>+7 classes</span>
              <span>+15 classes</span>
            </div>
          </div>

          {/* Instant Reset Button */}
          {(missClasses > 0 || attendClasses > 0) && (
            <button
              onClick={() => {
                setMissClasses(0);
                setAttendClasses(0);
              }}
              className="text-xs text-indigo-400 hover:text-indigo-300 underline font-medium cursor-pointer"
            >
              Reset simulator to current standing
            </button>
          )}
        </div>

        {/* Right Column: Dynamic Projected Impact Card */}
        <div className="lg:col-span-5 bg-black/40 border border-white/[0.08] p-5 rounded-2xl space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 uppercase tracking-wider font-semibold font-mono">
              Projected Standing
            </span>
            <span
              className={`text-xs px-2.5 py-0.5 rounded-full font-bold border ${
                simulated.simulatedPct >= 75
                  ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                  : simulated.simulatedPct >= 65
                  ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                  : 'bg-rose-500/15 text-rose-400 border-rose-500/30'
              }`}
            >
              {simulated.simulatedPct >= 75 ? '✓ Exam Eligible' : simulated.simulatedPct >= 65 ? '⚠️ Condonation' : '⛔ Detained'}
            </span>
          </div>

          {/* Big Simulated Percentage Display */}
          <div className="flex items-baseline space-x-3">
            <span className="text-3xl sm:text-4xl font-extrabold text-white font-mono">
              {simulated.simulatedPct.toFixed(1)}%
            </span>
            <span
              className={`text-xs font-mono font-bold ${
                simulated.pctDelta > 0
                  ? 'text-emerald-400'
                  : simulated.pctDelta < 0
                  ? 'text-rose-400'
                  : 'text-slate-400'
              }`}
            >
              {simulated.pctDelta > 0 ? `+${simulated.pctDelta}%` : simulated.pctDelta < 0 ? `${simulated.pctDelta}%` : 'Current'}
            </span>
          </div>

          {/* Explanatory Math Summary */}
          <p className="text-xs text-slate-300">
            {simulated.newAttended} attended out of {simulated.newConducted} total classes.
          </p>

          {/* Actionable Insights */}
          <div className="pt-2 border-t border-white/[0.06] space-y-2 text-xs">
            {simulated.simulatedPct < 75 ? (
              <div className="flex items-start space-x-2 text-rose-300 bg-rose-500/10 p-2.5 rounded-xl border border-rose-500/20">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                <span>
                  <strong>Detention Risk!</strong> You must attend the next{' '}
                  <strong className="text-white underline">{simulated.recoveryNeeded}</strong> consecutive lectures without absence to reach 75%.
                </span>
              </div>
            ) : (
              <div className="flex items-start space-x-2 text-emerald-300 bg-emerald-500/10 p-2.5 rounded-xl border border-emerald-500/20">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
                <span>
                  <strong>Safe Bunk Buffer:</strong> You can safely miss up to{' '}
                  <strong className="text-white underline">{simulated.maxSafeBunks}</strong> more classes while staying above the 75% requirement.
                </span>
              </div>
            )}

            {simulated.simulatedPct >= 75 && simulated.classesFor85 > 0 && (
              <p className="text-[11px] text-slate-400 flex items-center space-x-1.5 pt-1">
                <Sparkles className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                <span>
                  Attend <strong className="text-indigo-300">{simulated.classesFor85}</strong> more classes to achieve 85% Distinction standing.
                </span>
              </p>
            )}
          </div>
        </div>
      </div>
    </Tilt3DCard>
  );
};
