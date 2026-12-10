'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import * as THREE from 'three';
import { Canvas, useThree } from '@react-three/fiber';
import { QUALITY_SETTINGS } from '@/lib/config';
import { scrollStore } from '@/lib/scroll-store';
import { detectWebGLCapabilities } from '@/lib/webgl-utils';
import AudiR8Model from './AudiR8Model';
import StudioLighting from './StudioLighting';
import ReflectiveGround from './ReflectiveGround';
import CinematicCamera from './CinematicCamera';
import ModelErrorFallback from './ModelErrorFallback';

const emptySubscribe = () => () => {};

/**
 * Paces WebGL frame rendering on software WebGL (SwiftShader/llvmpipe) so the
 * browser compositor and UI never stall while still rendering smooth scroll updates.
 */
function SoftwareFramePacer({ active }: { active: boolean }) {
  const invalidate = useThree((s) => s.invalidate);

  useEffect(() => {
    if (!active) return;

    let timerId = 0;
    let lastProgress = -1;
    let settleTicks = 8;

    const tick = () => {
      if (!scrollStore.isPageHidden) {
        const diff = Math.abs(scrollStore.targetProgress - scrollStore.smoothProgress);
        if (
          settleTicks > 0 ||
          diff > 0.004 ||
          Math.abs(scrollStore.targetProgress - lastProgress) > 0.004
        ) {
          lastProgress = scrollStore.targetProgress;
          if (settleTicks > 0) settleTicks -= 1;
          invalidate();
        }
      }
      timerId = window.setTimeout(tick, 180);
    };

    invalidate();
    timerId = window.setTimeout(tick, 180);

    const onScroll = () => {
      // Snap smoothProgress gently closer on software WebGL so scroll destinations settle cleanly
      scrollStore.smoothProgress += (scrollStore.targetProgress - scrollStore.smoothProgress) * 0.45;
      settleTicks = Math.max(settleTicks, 6);
      invalidate();
    };
    const onResize = () => {
      settleTicks = 10;
      invalidate();
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });

    return () => {
      window.clearTimeout(timerId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
    };
  }, [active, invalidate]);

  return null;
}

export default function HeroScene() {
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const containerRef = useRef<HTMLDivElement>(null);
  const [contextLost, setContextLost] = useState(false);
  const [modelError, setModelError] = useState<string | null>(null);
  const [isHidden, setIsHidden] = useState(false);
  const [isOffscreen, setIsOffscreen] = useState(false);

  // Pause unnecessary WebGL rendering when the browser tab is hidden
  useEffect(() => {
    const handleVisibility = () => {
      const hidden = document.hidden;
      scrollStore.isPageHidden = hidden;
      setIsHidden(hidden);
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  // Pause the hero WebGL loop when the user has scrolled completely past the hero into subsequent sections
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsOffscreen(!entry.isIntersecting);
      },
      { rootMargin: '240px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [isClient]);

  const handleModelError = useCallback((msg: string) => {
    setModelError(msg);
  }, []);

  const handleModelReady = useCallback(() => {
    setModelError(null);
  }, []);

  if (!isClient) {
    return <div className="absolute inset-0 bg-[#080808]" aria-hidden="true" />;
  }

  const caps = detectWebGLCapabilities();

  if (!caps.supported || contextLost) {
    return (
      <ModelErrorFallback
        reason={!caps.supported ? 'webgl-unsupported' : 'webgl-lost'}
      />
    );
  }

  if (modelError) {
    return <ModelErrorFallback reason="model-failed" errorMessage={modelError} />;
  }

  const enableShadows = !caps.isSoftwareGl;
  const antialias = !caps.isSoftwareGl;
  const dpr = caps.isSoftwareGl
    ? QUALITY_SETTINGS.softwareDpr
    : caps.isMobile
    ? QUALITY_SETTINGS.mobileDpr
    : QUALITY_SETTINGS.desktopDpr;

  const frameloop =
    isHidden || isOffscreen ? 'never' : caps.isSoftwareGl ? 'demand' : 'always';

  return (
    <div ref={containerRef} className="absolute inset-0 h-full w-full bg-[#111216]">
      <Canvas
        frameloop={frameloop}
        dpr={dpr}
        shadows={enableShadows ? 'soft' : false}
        camera={{ position: [8.15, 1.06, 0.1], fov: 28.5, near: 0.1, far: 90 }}
        gl={{
          antialias,
          powerPreference: 'high-performance',
          alpha: false,
          stencil: false,
          depth: true,
        }}
        onCreated={({ gl }) => {
          gl.outputColorSpace = THREE.SRGBColorSpace;
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.08;

          const canvasEl = gl.domElement;
          const onLost = (e: Event) => {
            e.preventDefault();
            setContextLost(true);
          };
          const onRestored = () => {
            setContextLost(false);
          };
          canvasEl.addEventListener('webglcontextlost', onLost, false);
          canvasEl.addEventListener('webglcontextrestored', onRestored, false);
        }}
      >
        <SoftwareFramePacer active={caps.isSoftwareGl} />
        <StudioLighting />
        <ReflectiveGround />
        <AudiR8Model
          onModelReady={handleModelReady}
          onModelError={handleModelError}
        />
        <CinematicCamera />
      </Canvas>
    </div>
  );
}
