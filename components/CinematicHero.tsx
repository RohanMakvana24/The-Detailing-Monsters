'use client';

import { useCallback, useEffect, useState } from 'react';
import { HERO_STAGES } from '@/lib/config';
import { scrollToHeroProgress, subscribeActiveStage } from '@/lib/scroll-store';
import LoadingScreen from './LoadingScreen';
import Navbar from './Navbar';
import ScrollAnimationController from './ScrollAnimationController';
import HeroScene from './HeroScene';
import HeroTypography from './HeroTypography';
import ServiceInformationCards from './ServiceInformationCards';
import BookingDrawer from './BookingDrawer';
import ArtOfDetailingRibbon from './ArtOfDetailingRibbon';

export default function CinematicHero() {
  const [bookingOpen, setBookingOpen] = useState(false);
  const [selectedService, setSelectedService] = useState<string | undefined>(undefined);
  const [activeStage, setActiveStage] = useState(0);

  useEffect(() => {
    return subscribeActiveStage((stage) => {
      setActiveStage(stage);
    });
  }, []);

  const handleOpenBooking = useCallback((serviceTitle?: string) => {
    setSelectedService(serviceTitle);
    setBookingOpen(true);
  }, []);

  const handleCloseBooking = useCallback(() => {
    setBookingOpen(false);
  }, []);

  return (
    <div className="relative min-h-screen w-full bg-[#080808] text-[#F5F5F5]">
      <LoadingScreen />
      <Navbar onOpenBooking={handleOpenBooking} />

      <main>
        <ScrollAnimationController>
          {/* Single persistent WebGL canvas containing the studio and Audi R8 */}
          <HeroScene />

          {/* Synchronized editorial typography for Stages 01 - 04 */}
          <HeroTypography onOpenBooking={handleOpenBooking} />

          {/* Overhead Stage 04 service panels flanking the centered Audi R8 */}
          <ServiceInformationCards onSelectService={handleOpenBooking} />

          {/* Minimal right-edge chapter index for direct navigation & reduced-motion accessibility */}
          <aside
            aria-label="Story chapters"
            className="pointer-events-auto absolute top-1/2 right-2.5 z-30 hidden -translate-y-1/2 flex-col items-end gap-3 md:flex lg:right-3.5"
          >
            {HERO_STAGES.map((stage, idx) => {
              const isCurrent = activeStage === idx;
              const hideIndexOnStage4 = activeStage === 3;
              return (
                <button
                  key={stage.id}
                  type="button"
                  onClick={() => scrollToHeroProgress(stage.scrollTarget)}
                  aria-label={`Jump to ${stage.label}`}
                  aria-current={isCurrent ? 'step' : undefined}
                  className="group flex items-center gap-2 py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5F5F5] cursor-pointer"
                >
                  <span
                    className={`font-mono text-[10px] tracking-[0.14em] tabular-nums transition-opacity duration-200 ${
                      isCurrent && !hideIndexOnStage4
                        ? 'text-[#F5F5F5] opacity-100'
                        : 'text-[#A1A1AA] opacity-0 group-hover:opacity-100'
                    }`}
                  >
                    {stage.index}
                  </span>
                  <span
                    aria-hidden="true"
                    className={`block h-px transition-all duration-200 ${
                      isCurrent
                        ? 'w-4 bg-[#F5F5F5]'
                        : 'w-2 bg-[#303030] group-hover:w-3.5 group-hover:bg-[#A1A1AA]'
                    }`}
                  />
                </button>
              );
            })}
          </aside>
        </ScrollAnimationController>

        {/* Silent pure-black cinematic 3D nine-image detailing ribbon & final gallery */}
        <ArtOfDetailingRibbon />
      </main>

      <BookingDrawer
        open={bookingOpen}
        initialService={selectedService}
        onClose={handleCloseBooking}
      />
    </div>
  );
}
