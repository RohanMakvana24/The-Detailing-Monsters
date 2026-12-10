'use client';

import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { BRAND } from '@/lib/config';
import { AssetLoadState, subscribeAssetLoad } from '@/lib/scroll-store';

export default function LoadingScreen() {
  const [loadState, setLoadState] = useState<AssetLoadState>({
    status: 'loading',
    progress: 0,
    bytesLoaded: 0,
    bytesTotal: 0,
    errorMessage: null,
  });
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    return subscribeAssetLoad((next) => {
      setLoadState(next);
      if (next.status === 'ready' || next.status === 'error') {
        // Immediate clean exit once asset finishes loading (no artificial delay)
        const id = window.setTimeout(() => setDismissed(true), 240);
        return () => window.clearTimeout(id);
      }
    });
  }, []);

  const isVisible = !dismissed && loadState.status !== 'error';
  const hasByteMetrics = loadState.bytesTotal > 0;
  const loadedMb = (loadState.bytesLoaded / (1024 * 1024)).toFixed(1);
  const totalMb = (loadState.bytesTotal / (1024 * 1024)).toFixed(1);

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          key="tdm-loading-screen"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#080808] px-6 text-[#F5F5F5]"
          role="status"
          aria-live="polite"
          aria-label="Loading 3D studio experience"
        >
          <div className="flex w-full max-w-md flex-col items-center">
            <h1 className="font-display text-center text-2xl font-semibold tracking-[0.26em] text-[#F5F5F5] sm:text-3xl">
              {BRAND.name}
            </h1>

            <div className="mt-8 h-px w-full max-w-[260px] overflow-hidden bg-[#171717]">
              <div
                className="h-full bg-[#F5F5F5] transition-transform duration-150 ease-out origin-left"
                style={{
                  transform: `scaleX(${Math.max(0.03, loadState.progress / 100)})`,
                }}
              />
            </div>

            <div className="mt-4 flex items-center gap-3 text-xs tracking-[0.16em] text-[#A1A1AA] tabular-nums">
              <span>{hasByteMetrics ? `${loadState.progress}%` : 'Preparing studio'}</span>
              {hasByteMetrics && (
                <>
                  <span aria-hidden="true" className="text-[#303030]">
                    /
                  </span>
                  <span>
                    {loadedMb} of {totalMb} MB
                  </span>
                </>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
