'use client';

import { useEffect, useRef } from 'react';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { QUALITY_SETTINGS } from '@/lib/config';
import {
  registerScrollLock,
  registerScrollToProgress,
  scrollStore,
  setTargetScrollProgress,
} from '@/lib/scroll-store';

gsap.registerPlugin(ScrollTrigger);

interface ScrollAnimationControllerProps {
  children: React.ReactNode;
}

export default function ScrollAnimationController({
  children,
}: ScrollAnimationControllerProps) {
  const runwayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let lenis: Lenis | null = null;
    let rafCallback: ((time: number) => void) | null = null;

    const destroyLenis = () => {
      if (rafCallback) {
        gsap.ticker.remove(rafCallback);
        rafCallback = null;
      }
      if (lenis) {
        lenis.destroy();
        lenis = null;
      }
    };

    const initLenis = () => {
      destroyLenis();
      if (scrollStore.isReducedMotion) return;

      const instance = new Lenis({
        lerp: 0.08,
        smoothWheel: true,
        wheelMultiplier: 0.85,
        touchMultiplier: 1.35,
        syncTouch: true,
        syncTouchLerp: 0.09,
        autoRaf: false,
      });

      instance.on('scroll', () => {
        ScrollTrigger.update();
      });

      const tick = (time: number) => {
        instance.raf(time * 1000);
      };

      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);

      lenis = instance;
      rafCallback = tick;
    };

    const syncReducedMotion = () => {
      scrollStore.isReducedMotion = mediaQuery.matches;
      if (scrollStore.isReducedMotion) {
        destroyLenis();
      } else {
        initLenis();
      }
    };
    syncReducedMotion();
    mediaQuery.addEventListener('change', syncReducedMotion);

    const runway = runwayRef.current;
    if (!runway) {
      return () => {
        destroyLenis();
        mediaQuery.removeEventListener('change', syncReducedMotion);
      };
    }

    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: runway,
        start: 'top top',
        end: 'bottom bottom',
        scrub: true,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          setTargetScrollProgress(self.progress);
        },
      });
    }, runwayRef);

    registerScrollToProgress((progress: number) => {
      const rect = runway.getBoundingClientRect();
      const runwayTop = window.scrollY + rect.top;
      const scrollableDistance = Math.max(0, runway.offsetHeight - window.innerHeight);
      const destinationY = runwayTop + scrollableDistance * progress;

      if (lenis && !scrollStore.isReducedMotion) {
        lenis.scrollTo(destinationY, {
          duration: 1.5,
          easing: (t) => 1 - Math.pow(1 - t, 4),
        });
      } else {
        window.scrollTo({
          top: destinationY,
          behavior: scrollStore.isReducedMotion ? 'auto' : 'smooth',
        });
      }
    });

    registerScrollLock((locked: boolean) => {
      if (!lenis) return;
      if (locked) {
        lenis.stop();
      } else {
        lenis.start();
      }
    });

    const handleResize = () => {
      lenis?.resize();
      ScrollTrigger.refresh();
    };
    window.addEventListener('resize', handleResize, { passive: true });

    return () => {
      window.removeEventListener('resize', handleResize);
      mediaQuery.removeEventListener('change', syncReducedMotion);
      destroyLenis();
      ctx.revert();
    };
  }, []);

  return (
    <section
      ref={runwayRef}
      aria-label="The Detailing Monsters Cinematic Experience"
      style={{
        height: `clamp(${QUALITY_SETTINGS.mobileScrollVh}vh, 520vh, ${QUALITY_SETTINGS.desktopScrollVh}vh)`,
      }}
      className="relative w-full bg-[#080808]"
    >
      {/* Scroll anchor targets for clean semantic navigation */}
      <div id="hero-stage-1" className="pointer-events-none absolute top-0 left-0 h-px w-px" />
      <div id="hero-stage-2" className="pointer-events-none absolute top-[36%] left-0 h-px w-px" />
      <div id="hero-stage-3" className="pointer-events-none absolute top-[65%] left-0 h-px w-px" />
      <div id="hero-stage-4" className="pointer-events-none absolute bottom-0 left-0 h-px w-px" />

      {/* Single persistent pinned fullscreen viewport */}
      <div className="sticky top-0 left-0 h-[100dvh] w-full overflow-hidden bg-[#080808]">
        {children}
      </div>
    </section>
  );
}
