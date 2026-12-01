import React, { useState, useEffect } from 'react';
import { Wifi, WifiOff, RefreshCw, CheckCircle2 } from 'lucide-react';

export const NetworkStatusPill: React.FC = () => {
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [showReconnected, setShowReconnected] = useState<boolean>(false);
  const [cachedHitCount, setCachedHitCount] = useState<number>(0);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setShowReconnected(true);
      const timer = setTimeout(() => {
        setShowReconnected(false);
      }, 4000);
      return () => clearTimeout(timer);
    };

    const handleOffline = () => {
      setIsOnline(false);
      setShowReconnected(false);
    };

    const handleCacheHit = () => {
      setCachedHitCount((prev) => prev + 1);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('attendai:cached_data', handleCacheHit);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('attendai:cached_data', handleCacheHit);
    };
  }, []);

  if (isOnline && !showReconnected) {
    return null;
  }

  return (
    <aside
      role="status"
      aria-live="polite"
      aria-label={!isOnline ? 'Offline mode notification' : 'Online connection restored'}
      className="fixed top-20 sm:top-24 left-1/2 -translate-x-1/2 z-50 pointer-events-auto transition-all duration-300 transform animate-in fade-in slide-in-from-top-4"
    >
      {!isOnline ? (
        <div className="flex items-center gap-2.5 px-4 py-2 rounded-full bg-slate-950/90 backdrop-blur-md border border-amber-500/40 text-amber-300 shadow-2xl shadow-amber-950/50 text-xs sm:text-sm font-medium">
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-amber-500"></span>
          </span>
          <WifiOff className="w-3.5 h-3.5 text-amber-400" />
          <span>
            Offline Mode &mdash; Viewing Local Cached Data
            {cachedHitCount > 0 && (
              <span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200 text-[10px] font-mono">
                {cachedHitCount} cached
              </span>
            )}
          </span>
          <button
            onClick={() => window.location.reload()}
            title="Retry connection"
            aria-label="Retry network connection"
            className="ml-1 p-1 hover:bg-white/10 rounded-full transition-colors text-amber-200"
          >
            <RefreshCw className="w-3 h-3" />
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-slate-950/90 backdrop-blur-md border border-emerald-500/40 text-emerald-300 shadow-2xl shadow-emerald-950/50 text-xs sm:text-sm font-medium animate-out fade-out duration-1000 delay-3000">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
          <Wifi className="w-3.5 h-3.5 text-emerald-400" />
          <span>Back Online &mdash; Data Stream Synchronized</span>
        </div>
      )}
    </aside>
  );
};
