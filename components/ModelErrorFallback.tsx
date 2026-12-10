'use client';

import { AlertTriangle, RotateCcw } from 'lucide-react';
import { BRAND, MODEL_CONFIG } from '@/lib/config';

interface ModelErrorFallbackProps {
  reason: 'webgl-unsupported' | 'webgl-lost' | 'model-failed';
  errorMessage?: string;
}

export default function ModelErrorFallback({
  reason,
  errorMessage,
}: ModelErrorFallbackProps) {
  const isModelIssue = reason === 'model-failed';
  const isWebGLLost = reason === 'webgl-lost';

  const heading = isModelIssue
    ? '3D Vehicle Asset Unavailable'
    : isWebGLLost
    ? 'Graphics Context Interrupted'
    : 'Interactive 3D Studio Requires WebGL';

  const body = isModelIssue
    ? `The Audi R8 studio model could not be loaded from ${MODEL_CONFIG.glbPath}. Ensure the converted GLB asset is present at public${MODEL_CONFIG.glbPath} and its textures reside in public/models/r8.textures/.`
    : isWebGLLost
    ? 'Your browser paused the hardware graphics context. Reload the viewport to resume the 3D showcase.'
    : 'Your current device or browser does not expose hardware-accelerated WebGL. You can still explore our detailing services and schedule an appointment in Rajkot.';

  return (
    <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#080808] px-6 text-center text-[#F5F5F5]">
      <div className="max-w-lg border border-[#303030] bg-[#171717]/80 p-8 sm:p-10">
        <div className="mx-auto mb-5 flex h-11 w-11 items-center justify-center border border-[#303030] bg-[#080808] text-[#A1A1AA]">
          <AlertTriangle className="h-5 w-5" aria-hidden="true" />
        </div>

        <p className="text-xs tracking-[0.2em] text-[#A1A1AA]">
          {BRAND.name} · {BRAND.city}
        </p>
        <h2 className="mt-3 font-display text-3xl font-semibold tracking-wide text-[#F5F5F5]">
          {heading}
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-[#A1A1AA]">{body}</p>

        {errorMessage && (
          <p className="mt-4 border border-[#303030] bg-[#080808] px-3 py-2 font-mono text-xs text-[#A1A1AA] break-all">
            {errorMessage}
          </p>
        )}

        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-6 inline-flex items-center gap-2 border border-[#F5F5F5] bg-[#F5F5F5] px-5 py-2.5 text-xs font-semibold tracking-[0.16em] text-[#080808] transition-colors duration-200 hover:bg-transparent hover:text-[#F5F5F5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5F5F5]"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          RELOAD STUDIO
        </button>
      </div>
    </div>
  );
}
