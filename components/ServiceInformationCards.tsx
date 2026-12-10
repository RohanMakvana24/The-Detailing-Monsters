'use client';

import { useEffect, useRef } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { DETAILING_SERVICES, DetailingService } from '@/lib/config';
import { scrollStore } from '@/lib/scroll-store';

interface ServiceInformationCardsProps {
  onSelectService: (serviceTitle: string) => void;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

const LEFT_SERVICES = DETAILING_SERVICES.filter((s) => s.side === 'left');
const RIGHT_SERVICES = DETAILING_SERVICES.filter((s) => s.side === 'right');

export default function ServiceInformationCards({
  onSelectService,
}: ServiceInformationCardsProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const leftCardRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const rightCardRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const mobileGridRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let rafId = 0;

    const updateCards = () => {
      const p = scrollStore.smoothProgress;
      const baseVisible = smoothstep(0.79, 0.9, p);

      if (containerRef.current) {
        containerRef.current.style.pointerEvents = baseVisible > 0.45 ? 'auto' : 'none';
      }

      // Staggered horizontal reveal for Left 3 services (sliding subtly from left toward center)
      leftCardRefs.current.forEach((el, idx) => {
        if (!el) return;
        const start = 0.78 + idx * 0.032;
        const end = start + 0.095;
        const v = smoothstep(start, end, p);
        const shiftX = (1 - v) * -26;
        el.style.opacity = v.toFixed(4);
        el.style.transform = `translate3d(${shiftX.toFixed(1)}px, 0, 0)`;
      });

      // Staggered horizontal reveal for Right 3 services (sliding subtly from right toward center)
      rightCardRefs.current.forEach((el, idx) => {
        if (!el) return;
        const start = 0.78 + idx * 0.032;
        const end = start + 0.095;
        const v = smoothstep(start, end, p);
        const shiftX = (1 - v) * 26;
        el.style.opacity = v.toFixed(4);
        el.style.transform = `translate3d(${shiftX.toFixed(1)}px, 0, 0)`;
      });

      // Mobile compact service grid reveal
      if (mobileGridRef.current) {
        const mv = smoothstep(0.8, 0.91, p);
        const shiftY = (1 - mv) * 22;
        mobileGridRef.current.style.opacity = mv.toFixed(4);
        mobileGridRef.current.style.transform = `translate3d(0, ${shiftY.toFixed(1)}px, 0)`;
      }

      rafId = window.requestAnimationFrame(updateCards);
    };

    rafId = window.requestAnimationFrame(updateCards);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const renderDesktopCard = (
    service: DetailingService,
    index: number,
    side: 'left' | 'right'
  ) => {
    const isLeft = side === 'left';
    return (
      <button
        key={service.id}
        ref={(el) => {
          if (isLeft) leftCardRefs.current[index] = el;
          else rightCardRefs.current[index] = el;
        }}
        type="button"
        onClick={() => onSelectService(service.title)}
        style={{ opacity: 0 }}
        className={`group relative flex w-full items-center gap-4 text-left will-change-transform focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F5F5F5] cursor-pointer ${
          isLeft ? 'flex-row' : 'flex-row-reverse'
        }`}
      >
        <div
          className={`flex-1 border border-[#303030]/85 bg-[#080808]/88 px-5 py-4 transition-colors duration-200 group-hover:border-[#A1A1AA] group-hover:bg-[#171717]/95 ${
            isLeft ? 'text-left' : 'text-right'
          }`}
        >
          <div
            className={`flex items-center justify-between gap-2 ${
              isLeft ? 'flex-row' : 'flex-row-reverse'
            }`}
          >
            <h3 className="font-display text-lg font-semibold uppercase tracking-[0.08em] text-[#F5F5F5]">
              {service.title}
            </h3>
            <ArrowUpRight
              className="h-3.5 w-3.5 shrink-0 text-[#A1A1AA] transition-transform duration-200 group-hover:text-[#F5F5F5] group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              aria-hidden="true"
            />
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#A1A1AA]">
            {service.description}
          </p>
          <p className="mt-2.5 text-[11px] tracking-[0.14em] text-[#A1A1AA]/75">
            {service.focusArea}
          </p>
        </div>

        {/* Subtle technical hairline connector pointing toward the centered overhead Audi R8 */}
        <div
          aria-hidden="true"
          className={`hidden items-center xl:flex ${
            isLeft ? 'flex-row' : 'flex-row-reverse'
          }`}
        >
          <div
            className={`h-px w-10 transition-colors duration-200 group-hover:bg-[#F5F5F5]/70 ${
              isLeft
                ? 'bg-gradient-to-r from-[#303030] to-[#A1A1AA]/70'
                : 'bg-gradient-to-l from-[#303030] to-[#A1A1AA]/70'
            }`}
          />
          <div className="h-1.5 w-1.5 rotate-45 border border-[#F5F5F5]/80 bg-[#080808] transition-colors duration-200 group-hover:bg-[#F5F5F5]" />
        </div>
      </button>
    );
  };

  return (
    <div
      ref={containerRef}
      style={{ pointerEvents: 'none' }}
      className="pointer-events-none absolute inset-0 z-25"
    >
      {/* Desktop / Laptop Flanking Layout: Keeps center >= 44% wide 100% clear for the top-down Audi R8 */}
      <div className="mx-auto hidden h-full max-w-[1440px] items-center justify-between px-8 pt-24 pb-20 lg:flex lg:px-14 xl:px-16">
        {/* Left Column — 3 Services */}
        <div className="flex w-[270px] flex-col gap-5 xl:w-[335px]">
          {LEFT_SERVICES.map((service, idx) =>
            renderDesktopCard(service, idx, 'left')
          )}
        </div>

        {/* Right Column — 3 Services */}
        <div className="flex w-[270px] flex-col gap-5 xl:w-[335px]">
          {RIGHT_SERVICES.map((service, idx) =>
            renderDesktopCard(service, idx, 'right')
          )}
        </div>
      </div>

      {/* Tablet & Mobile Clean Responsive Layout: Anchored below center car silhouette without overlap */}
      <div
        ref={mobileGridRef}
        style={{ opacity: 0 }}
        className="absolute inset-x-0 bottom-[74px] mx-auto max-w-2xl px-4 will-change-transform sm:bottom-[86px] sm:px-6 lg:hidden"
      >
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3">
          {DETAILING_SERVICES.map((service) => (
            <button
              key={service.id}
              type="button"
              onClick={() => onSelectService(service.title)}
              className="group flex flex-col justify-between border border-[#303030] bg-[#080808]/92 px-3 py-2.5 text-left transition-colors duration-200 hover:border-[#A1A1AA] hover:bg-[#171717] cursor-pointer"
            >
              <div className="flex items-start justify-between gap-1">
                <h3 className="font-display text-sm font-semibold uppercase leading-tight tracking-[0.06em] text-[#F5F5F5] sm:text-base">
                  {service.title}
                </h3>
                <ArrowUpRight
                  className="mt-0.5 h-3 w-3 shrink-0 text-[#A1A1AA]"
                  aria-hidden="true"
                />
              </div>
              <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-[#A1A1AA]">
                {service.focusArea}
              </p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
