import React from 'react';
import { X, Sparkles, Clock } from 'lucide-react';

interface ComingSoonModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  message?: string;
}

export const ComingSoonModal: React.FC<ComingSoonModalProps> = ({
  isOpen,
  onClose,
  title = 'Feature Coming Soon',
  message = 'This feature will be implemented soon! Automated WhatsApp, SMS & Email notification dispatching is currently in progress.',
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-sm bg-slate-900/95 border border-white/[0.12] rounded-3xl shadow-2xl p-6 text-center space-y-4 overflow-hidden">
        {/* Glow effect */}
        <div className="absolute -top-16 -left-16 w-32 h-32 bg-amber-500/20 rounded-full blur-3xl pointer-events-none"></div>
        <div className="absolute -bottom-16 -right-16 w-32 h-32 bg-indigo-500/20 rounded-full blur-3xl pointer-events-none"></div>

        {/* Close button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-xl text-slate-400 hover:text-white bg-white/[0.04] hover:bg-white/[0.08] transition cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Icon */}
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-amber-500 to-rose-500 mx-auto flex items-center justify-center shadow-lg shadow-amber-500/25 border border-amber-400/30">
          <Sparkles className="w-7 h-7 text-white animate-pulse" />
        </div>

        {/* Text */}
        <div className="space-y-1.5 pt-1">
          <div className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-300 text-[11px] font-semibold">
            <Clock className="w-3 h-3" />
            <span>Under Development</span>
          </div>
          <h3 className="text-lg font-bold text-white pt-1">{title}</h3>
          <p className="text-xs text-slate-300 leading-relaxed max-w-xs mx-auto">
            {message}
          </p>
        </div>

        {/* Action Button */}
        <button
          onClick={onClose}
          className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 hover:from-amber-600 hover:to-rose-600 text-white text-xs font-bold shadow-lg shadow-rose-500/20 transition cursor-pointer"
        >
          Okay, Got It
        </button>
      </div>
    </div>
  );
};
