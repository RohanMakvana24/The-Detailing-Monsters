'use client';

import { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { BRAND } from '@/lib/config';
import { scrollToHeroProgress, subscribeActiveStage } from '@/lib/scroll-store';

interface NavbarProps {
  onOpenBooking: (serviceTitle?: string) => void;
}

export default function Navbar({ onOpenBooking }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeStage, setActiveStage] = useState(0);

  useEffect(() => {
    return subscribeActiveStage((stage) => {
      setActiveStage(stage);
    });
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleNavClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    stageProgress: number | null
  ) => {
    e.preventDefault();
    setMobileOpen(false);
    if (stageProgress === null) {
      onOpenBooking();
    } else {
      scrollToHeroProgress(stageProgress);
    }
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-40 bg-gradient-to-b from-[#080808]/95 via-[#080808]/60 to-transparent">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-8 px-5 sm:h-20 sm:px-8 lg:px-12">
        {/* Zone 1: Single-line brand wordmark */}
        <a
          href="#hero-stage-1"
          onClick={(e) => handleNavClick(e, 0)}
          className="font-display text-lg font-semibold tracking-[0.22em] text-[#F5F5F5] whitespace-nowrap shrink-0 transition-opacity duration-200 hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F5F5F5] sm:text-xl"
        >
          {BRAND.name}
        </a>

        {/* Zone 2: Clean single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 lg:gap-9"
        >
          {BRAND.navItems.map((item) => {
            const isActive =
              (item.label === 'Home' && activeStage === 0) ||
              (item.label === 'About' && activeStage === 1) ||
              (item.label === 'Gallery' && activeStage === 2) ||
              (item.label === 'Services' && activeStage === 3);

            return (
              <a
                key={item.label}
                href={item.href}
                onClick={(e) => handleNavClick(e, item.stageProgress)}
                className={`group relative py-1 text-xs font-medium tracking-[0.16em] uppercase whitespace-nowrap shrink-0 transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F5F5F5] ${
                  isActive ? 'text-[#F5F5F5]' : 'text-[#A1A1AA] hover:text-[#F5F5F5]'
                }`}
              >
                {item.label}
                <span
                  aria-hidden="true"
                  className={`absolute right-0 bottom-0 left-0 h-px bg-[#F5F5F5] transition-transform duration-200 origin-left ${
                    isActive ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100'
                  }`}
                />
              </a>
            );
          })}
        </nav>

        {/* Zone 3: Primary CTA + Mobile Trigger */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onOpenBooking()}
            className="hidden sm:inline-flex items-center justify-center border border-[#F5F5F5]/85 bg-[#F5F5F5] px-5 py-2.5 text-[11px] font-semibold tracking-[0.18em] text-[#080808] whitespace-nowrap shrink-0 transition-colors duration-200 hover:bg-transparent hover:text-[#F5F5F5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5F5F5] cursor-pointer"
          >
            {BRAND.ctaPrimary}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-10 w-10 items-center justify-center border border-[#303030] bg-[#080808]/90 text-[#F5F5F5] transition-colors duration-200 hover:border-[#A1A1AA] md:hidden cursor-pointer"
          >
            {mobileOpen ? (
              <X className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Menu className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Subtle top hairline separator */}
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
        <div className="h-px w-full bg-[#303030]/45" />
      </div>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            key="mobile-nav"
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="border-b border-[#303030] bg-[#080808]/98 px-6 py-6 md:hidden"
          >
            <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
              {BRAND.navItems.map((item) => (
                <a
                  key={item.label}
                  href={item.href}
                  onClick={(e) => handleNavClick(e, item.stageProgress)}
                  className="flex min-h-[44px] items-center border-b border-[#171717] text-sm font-medium tracking-[0.16em] uppercase text-[#F5F5F5] transition-colors hover:text-[#A1A1AA]"
                >
                  {item.label}
                </a>
              ))}
            </nav>

            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenBooking();
              }}
              className="mt-5 flex min-h-[44px] w-full items-center justify-center border border-[#F5F5F5] bg-[#F5F5F5] px-5 py-3 text-xs font-semibold tracking-[0.18em] text-[#080808] transition-colors hover:bg-transparent hover:text-[#F5F5F5] cursor-pointer"
            >
              {BRAND.ctaPrimary}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
