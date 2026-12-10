'use client';

import { useEffect, useRef } from 'react';
import { ArrowDownRight, ArrowUpRight, ChevronDown } from 'lucide-react';
import { BRAND, HERO_STAGES } from '@/lib/config';
import { scrollStore, scrollToHeroProgress } from '@/lib/scroll-store';

interface HeroTypographyProps {
  onOpenBooking: (serviceTitle?: string) => void;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * Computes clean bell-curve visibility opacity for a scroll stage window.
 */
function stageEnvelope(
  progress: number,
  inStart: number,
  inEnd: number,
  outStart: number,
  outEnd: number
): number {
  const fadeIn = inStart === inEnd ? 1 : smoothstep(inStart, inEnd, progress);
  const fadeOut = outStart === outEnd ? 1 : 1 - smoothstep(outStart, outEnd, progress);
  return fadeIn * fadeOut;
}

export default function HeroTypography({ onOpenBooking }: HeroTypographyProps) {
  const backdropWordRef = useRef<HTMLDivElement>(null);
  const stage1Ref = useRef<HTMLDivElement>(null);
  const stage2Ref = useRef<HTMLDivElement>(null);
  const stage3Ref = useRef<HTMLDivElement>(null);
  const stage4TopRef = useRef<HTMLDivElement>(null);
  const stage4BottomRef = useRef<HTMLDivElement>(null);
  const scrollHintRef = useRef<HTMLDivElement>(null);

  // Direct DOM compositor updates (opacity + transform only) driven by scrollStore — zero React re-renders per frame
  useEffect(() => {
    let rafId = 0;

    const updateTypography = () => {
      const p = scrollStore.smoothProgress;

      // Oversized background wordmark "MONSTERS" — Stage 01
      if (backdropWordRef.current) {
        const op = stageEnvelope(p, 0, 0, 0.14, 0.27);
        const yShift = p * -56;
        backdropWordRef.current.style.opacity = op.toFixed(4);
        backdropWordRef.current.style.transform = `translate3d(0, ${yShift.toFixed(1)}px, 0)`;
      }

      // Stage 01: The First Impression (0% - 25%)
      if (stage1Ref.current) {
        const op = stageEnvelope(p, 0, 0, 0.15, 0.25);
        const yShift = smoothstep(0.12, 0.25, p) * -28;
        stage1Ref.current.style.opacity = op.toFixed(4);
        stage1Ref.current.style.transform = `translate3d(0, ${yShift.toFixed(1)}px, 0)`;
        stage1Ref.current.style.pointerEvents = op > 0.35 ? 'auto' : 'none';
      }

      // Scroll cue arrow fades out smoothly as soon as user starts scrolling
      if (scrollHintRef.current) {
        const op = 1 - smoothstep(0.02, 0.1, p);
        scrollHintRef.current.style.opacity = op.toFixed(4);
      }

      // Stage 02: Ceramic Coating (25% - 50%)
      if (stage2Ref.current) {
        const op = stageEnvelope(p, 0.23, 0.32, 0.43, 0.51);
        const enterY = (1 - smoothstep(0.23, 0.33, p)) * 28;
        const exitY = smoothstep(0.43, 0.51, p) * -24;
        stage2Ref.current.style.opacity = op.toFixed(4);
        stage2Ref.current.style.transform = `translate3d(0, ${(enterY + exitY).toFixed(1)}px, 0)`;
        stage2Ref.current.style.pointerEvents = op > 0.35 ? 'auto' : 'none';
      }

      // Stage 03: Paint Protection Film (50% - 75%)
      if (stage3Ref.current) {
        const op = stageEnvelope(p, 0.5, 0.58, 0.69, 0.76);
        const enterY = (1 - smoothstep(0.5, 0.59, p)) * 28;
        const exitY = smoothstep(0.69, 0.76, p) * -24;
        stage3Ref.current.style.opacity = op.toFixed(4);
        stage3Ref.current.style.transform = `translate3d(0, ${(enterY + exitY).toFixed(1)}px, 0)`;
        stage3Ref.current.style.pointerEvents = op > 0.35 ? 'auto' : 'none';
      }

      // Stage 04: Complete Detailing Experience — Top Headline & Bottom CTA (75% - 100%)
      const s4Op = smoothstep(0.77, 0.88, p);
      const s4Enter = (1 - smoothstep(0.77, 0.89, p)) * 22;

      if (stage4TopRef.current) {
        stage4TopRef.current.style.opacity = s4Op.toFixed(4);
        stage4TopRef.current.style.transform = `translate3d(0, ${(-s4Enter * 0.6).toFixed(1)}px, 0)`;
      }

      if (stage4BottomRef.current) {
        stage4BottomRef.current.style.opacity = s4Op.toFixed(4);
        stage4BottomRef.current.style.transform = `translate3d(0, ${s4Enter.toFixed(1)}px, 0)`;
        stage4BottomRef.current.style.pointerEvents = s4Op > 0.45 ? 'auto' : 'none';
      }

      rafId = window.requestAnimationFrame(updateTypography);
    };

    rafId = window.requestAnimationFrame(updateTypography);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const [stage1, stage2, stage3, stage4] = HERO_STAGES;

  return (
    <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden select-none">
      {/* Subtle cinematic studio vignette framing the viewport corners without darkening the vehicle */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 72% 68% at 50% 48%, rgba(8,8,8,0) 52%, rgba(8,8,8,0.58) 100%)',
        }}
      />

      {/* Soft bottom studio contrast scrim for crisp headline legibility */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-52 bg-gradient-to-t from-[#080808]/90 via-[#080808]/40 to-transparent"
      />

      {/* STAGE 01: Refined Architectural Background Typography ("MONSTERS") with subtle outline & depth */}
      <div
        ref={backdropWordRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-[13%] flex justify-center px-4 will-change-transform sm:top-[10%] lg:top-[8.5%]"
      >
        <span
          className="font-display text-center font-semibold uppercase leading-[0.82] tracking-[0.09em] text-transparent bg-clip-text bg-gradient-to-b from-[#F5F5F5]/14 via-[#A1A1AA]/6 to-transparent"
          style={{
            fontSize: 'clamp(4.5rem, 17vw, 16.5rem)',
            WebkitTextStroke: '1px rgba(245, 245, 245, 0.12)',
          }}
        >
          {BRAND.shortMark}
        </span>
      </div>

      {/* STAGE 01 CONTENT: Bottom Editorial Composition */}
      <div
        ref={stage1Ref}
        className="absolute inset-x-0 bottom-8 z-20 mx-auto max-w-[1440px] px-5 will-change-transform sm:bottom-11 sm:px-8 lg:bottom-12 lg:px-12 select-text"
      >
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div className="max-w-xl">
            <p className="text-xs font-medium tracking-[0.2em] text-[#A1A1AA]">
              {BRAND.tagline} · {BRAND.city}
            </p>
            <h1
              className="mt-2.5 font-display font-bold uppercase leading-[0.94] tracking-[0.02em] text-[#F5F5F5] text-balance"
              style={{ fontSize: 'clamp(2.35rem, 4.6vw, 4.25rem)' }}
            >
              {stage1.headline}
            </h1>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-[#A1A1AA] sm:text-[15px]">
              {stage1.supporting}
            </p>
          </div>

          <div className="flex flex-col items-start gap-4 md:items-end">
            <button
              type="button"
              onClick={() => scrollToHeroProgress(0.96)}
              className="group inline-flex min-h-[44px] items-center gap-3 border border-[#F5F5F5]/80 bg-[#080808]/80 px-6 py-3 text-xs font-semibold tracking-[0.18em] text-[#F5F5F5] whitespace-nowrap transition-colors duration-200 hover:bg-[#F5F5F5] hover:text-[#080808] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5F5F5] cursor-pointer"
            >
              <span>{stage1.ctaLabel}</span>
              <ArrowDownRight
                className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:translate-y-0.5"
                aria-hidden="true"
              />
            </button>
          </div>
        </div>
      </div>

      {/* Subtle initial scroll prompt at bottom center */}
      <div
        ref={scrollHintRef}
        aria-hidden="true"
        className="pointer-events-none absolute bottom-3 left-1/2 hidden -translate-x-1/2 items-center gap-1.5 text-[11px] tracking-[0.22em] uppercase text-[#A1A1AA]/80 md:flex"
      >
        <span>Scroll</span>
        <ChevronDown className="h-3.5 w-3.5" />
      </div>

      {/* STAGE 02 CONTENT: Ceramic Coating — Left Editorial Flank */}
      <div
        ref={stage2Ref}
        style={{ opacity: 0, pointerEvents: 'none' }}
        className="absolute inset-x-0 bottom-10 z-20 mx-auto max-w-[1440px] px-5 will-change-transform sm:px-8 md:top-[42%] md:bottom-auto md:-translate-y-1/2 lg:px-12 select-text"
      >
        <div className="max-w-xs sm:max-w-[340px] lg:max-w-[380px]">
          <p className="font-mono text-xs tracking-[0.2em] text-[#A1A1AA] tabular-nums">
            {stage2.index} · {stage2.label}
          </p>
          <h2
            className="mt-3 font-display font-bold uppercase leading-[0.94] tracking-[0.02em] text-[#F5F5F5] text-balance"
            style={{ fontSize: 'clamp(2.35rem, 4.2vw, 3.85rem)' }}
          >
            {stage2.headline}
          </h2>
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-[#D4D4D8] sm:text-[15px]">
            {stage2.supporting}
          </p>
          <div className="mt-6 h-px w-16 bg-[#52525B]" aria-hidden="true" />
        </div>
      </div>

      {/* STAGE 03 CONTENT: Paint Protection Film — Bottom-Left Architectural Composition */}
      <div
        ref={stage3Ref}
        style={{ opacity: 0, pointerEvents: 'none' }}
        className="absolute inset-x-0 bottom-10 z-20 mx-auto max-w-[1440px] px-5 will-change-transform sm:bottom-12 sm:px-8 lg:px-12 select-text"
      >
        <div className="max-w-lg">
          <p className="font-mono text-xs tracking-[0.2em] text-[#A1A1AA] tabular-nums">
            {stage3.index} · {stage3.label}
          </p>
          <h2
            className="mt-3 font-display font-bold uppercase leading-[0.94] tracking-[0.02em] text-[#F5F5F5] text-balance"
            style={{ fontSize: 'clamp(2.25rem, 4.4vw, 4rem)' }}
          >
            {stage3.headline}
          </h2>
          <p className="mt-3.5 max-w-md text-sm leading-relaxed text-[#A1A1AA] sm:text-[15px]">
            {stage3.supporting}
          </p>
        </div>
      </div>

      {/* STAGE 04 TOP HEADLINE: Overhead Symmetrical Header */}
      <div
        ref={stage4TopRef}
        style={{ opacity: 0 }}
        className="absolute inset-x-0 top-[76px] z-20 mx-auto flex max-w-[1440px] flex-col items-center px-5 text-center will-change-transform sm:top-[88px] lg:top-[92px] select-text"
      >
        <p className="font-mono text-[11px] tracking-[0.22em] text-[#A1A1AA] tabular-nums">
          {stage4.index} · {BRAND.city}
        </p>
        <h2
          className="mt-1.5 font-display font-bold uppercase leading-[0.94] tracking-[0.04em] text-[#F5F5F5] text-balance"
          style={{ fontSize: 'clamp(1.85rem, 3.6vw, 3.25rem)' }}
        >
          {stage4.headline}
        </h2>
      </div>

      {/* STAGE 04 BOTTOM CTA: Final Action */}
      <div
        ref={stage4BottomRef}
        style={{ opacity: 0, pointerEvents: 'none' }}
        className="absolute inset-x-0 bottom-5 z-30 flex justify-center px-5 will-change-transform sm:bottom-7 lg:bottom-8"
      >
        <button
          type="button"
          onClick={() => onOpenBooking()}
          className="group inline-flex min-h-[44px] items-center gap-3 border border-[#F5F5F5] bg-[#F5F5F5] px-6 py-3 text-xs font-semibold tracking-[0.18em] text-[#080808] whitespace-nowrap transition-colors duration-200 hover:bg-[#080808] hover:text-[#F5F5F5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5F5F5] cursor-pointer"
        >
          <span>{stage4.ctaLabel}</span>
          <ArrowUpRight
            className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            aria-hidden="true"
          />
        </button>
      </div>
    </div>
  );
}
