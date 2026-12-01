import React from 'react';
import { BookOpen, CheckCircle2, AlertTriangle, XCircle, ArrowUpRight, ShieldCheck, Sparkles } from 'lucide-react';
import { Tilt3DCard } from '../3d/Tilt3DCard';

interface SubjectRecord {
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  conducted: number;
  attended: number;
  missed: number;
  percentage: number;
}

interface SubjectEligibilityMatrixProps {
  subjects: SubjectRecord[];
}

export const SubjectEligibilityMatrix: React.FC<SubjectEligibilityMatrixProps> = ({ subjects }) => {
  if (!subjects || subjects.length === 0) return null;

  const eligibleCount = subjects.filter((s) => s.percentage >= 75).length;
  const condonationCount = subjects.filter((s) => s.percentage >= 65 && s.percentage < 75).length;
  const detainedCount = subjects.filter((s) => s.percentage < 65).length;

  return (
    <Tilt3DCard
      className="glass-panel p-5 sm:p-7 rounded-2xl border border-white/[0.08] shadow-2xl space-y-6"
      glowColor="rgba(56, 189, 248, 0.2)"
    >
      {/* Header & Status Overview */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center text-blue-400 shrink-0">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-bold text-white flex items-center space-x-2">
              <span>Exam Eligibility &amp; Danger Matrix</span>
              <span className="text-[10px] font-mono bg-blue-500/20 text-blue-300 px-2 py-0.5 rounded-full border border-blue-500/30">
                Course Roster
              </span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Subject-wise semester compliance, safe bunk buffers, and exam hall ticket status.
            </p>
          </div>
        </div>

        {/* Tier Badges */}
        <div className="flex items-center space-x-2 self-start sm:self-auto text-xs font-mono">
          <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-semibold flex items-center space-x-1">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{eligibleCount} Safe</span>
          </span>
          {condonationCount > 0 && (
            <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-400 border border-amber-500/30 font-semibold flex items-center space-x-1">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>{condonationCount} At Risk</span>
            </span>
          )}
          {detainedCount > 0 && (
            <span className="px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-400 border border-rose-500/30 font-semibold flex items-center space-x-1">
              <XCircle className="w-3.5 h-3.5" />
              <span>{detainedCount} Detained</span>
            </span>
          )}
        </div>
      </div>

      {/* Grid of Subject Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {subjects.map((sub) => {
          const pct = sub.percentage;
          const isEligible = pct >= 75;
          const isCondonation = pct >= 65 && pct < 75;
          const isDetained = pct < 65;

          // Safe bunks or recovery needed
          const safeBunks = Math.max(0, Math.floor((4 * sub.attended - 3 * sub.conducted) / 3));
          const recoveryNeeded = !isEligible ? Math.max(1, Math.ceil(3 * sub.conducted - 4 * sub.attended)) : 0;

          return (
            <div
              key={sub.subjectId}
              className={`p-4 rounded-xl border transition-all duration-300 flex flex-col justify-between space-y-3 ${
                isEligible
                  ? 'bg-white/[0.02] border-white/[0.08] hover:border-emerald-500/40 hover:bg-white/[0.04]'
                  : isCondonation
                  ? 'bg-amber-500/[0.04] border-amber-500/30 hover:border-amber-500/50'
                  : 'bg-rose-500/[0.04] border-rose-500/30 hover:border-rose-500/50'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-mono font-bold text-indigo-300">
                    {sub.subjectCode}
                  </span>
                  <span
                    className={`text-[10px] font-mono px-2 py-0.5 rounded font-semibold border ${
                      isEligible
                        ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/25'
                        : isCondonation
                        ? 'bg-amber-500/15 text-amber-300 border-amber-500/25'
                        : 'bg-rose-500/15 text-rose-400 border-rose-500/25'
                    }`}
                  >
                    {isEligible ? '✓ Safe' : isCondonation ? '⚠️ Condonation' : '⛔ Detained'}
                  </span>
                </div>

                <h4 className="text-sm font-bold text-white leading-snug">{sub.subjectName}</h4>
              </div>

              {/* Attendance Progress Bar & Score */}
              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between text-xs">
                  <span className="text-slate-400 font-medium">
                    {sub.attended} / {sub.conducted} classes
                  </span>
                  <span
                    className={`font-mono text-base font-extrabold ${
                      isEligible ? 'text-emerald-400' : isCondonation ? 'text-amber-400' : 'text-rose-400'
                    }`}
                  >
                    {pct}%
                  </span>
                </div>

                <div className="w-full bg-white/[0.08] h-2 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-700 ${
                      isEligible
                        ? 'bg-emerald-500 shadow-[0_0_8px_#10b981]'
                        : isCondonation
                        ? 'bg-amber-500 shadow-[0_0_8px_#f59e0b]'
                        : 'bg-rose-500 shadow-[0_0_8px_#ef4444]'
                    }`}
                    style={{ width: `${Math.min(100, Math.max(5, pct))}%` }}
                  />
                </div>
              </div>

              {/* Actionable Advice Pill */}
              <div className="pt-2 border-t border-white/[0.06] text-[11px]">
                {isEligible ? (
                  <p className="text-emerald-300 font-medium flex items-center space-x-1">
                    <span>Safe to miss up to</span>
                    <strong className="text-white underline">{safeBunks}</strong>
                    <span>more classes.</span>
                  </p>
                ) : (
                  <p className="text-rose-300 font-semibold flex items-center space-x-1">
                    <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    <span>Must attend next</span>
                    <strong className="text-white underline">{recoveryNeeded}</strong>
                    <span>classes consecutively!</span>
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </Tilt3DCard>
  );
};
