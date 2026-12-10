'use client';

import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Check, MapPin, X } from 'lucide-react';
import { BRAND, DETAILING_SERVICES } from '@/lib/config';
import { setScrollLocked } from '@/lib/scroll-store';

interface BookingDrawerProps {
  open: boolean;
  initialService?: string;
  onClose: () => void;
}

export default function BookingDrawer({
  open,
  initialService,
  onClose,
}: BookingDrawerProps) {
  const [userSelectedService, setUserSelectedService] = useState<string | null>(null);
  const selectedService =
    userSelectedService ?? initialService ?? DETAILING_SERVICES[0].title;
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [vehicle, setVehicle] = useState('');
  const [preferredDate, setPreferredDate] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    setScrollLocked(open);
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      setScrollLocked(false);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim() || !vehicle.trim()) return;
    setSubmitted(true);
  };

  const handleResetAndClose = () => {
    setSubmitted(false);
    setUserSelectedService(null);
    setName('');
    setPhone('');
    setVehicle('');
    setPreferredDate('');
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-labelledby="booking-drawer-title"
        >
          {/* Dimmed overlay */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={handleResetAndClose}
            className="absolute inset-0 bg-[#080808]/80"
          />

          {/* Studio panel */}
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            data-lenis-prevent
            className="relative z-10 flex h-full w-full max-w-md flex-col justify-between overflow-y-auto border-l border-[#303030] bg-[#080808] p-6 text-[#F5F5F5] sm:p-8"
          >
            <div>
              <div className="flex items-start justify-between gap-4 border-b border-[#171717] pb-5">
                <div>
                  <p className="text-[11px] tracking-[0.2em] text-[#A1A1AA]">
                    {BRAND.name}
                  </p>
                  <h2
                    id="booking-drawer-title"
                    className="mt-1.5 font-display text-3xl font-semibold uppercase tracking-[0.04em] text-[#F5F5F5]"
                  >
                    Book Detailing
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={handleResetAndClose}
                  aria-label="Close booking panel"
                  className="flex h-10 w-10 items-center justify-center border border-[#303030] text-[#A1A1AA] transition-colors hover:border-[#F5F5F5] hover:text-[#F5F5F5] cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="mt-4 flex items-center gap-2 text-xs text-[#A1A1AA]">
                <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{BRAND.location}</span>
              </div>

              {submitted ? (
                <div className="mt-10 border border-[#303030] bg-[#171717]/60 p-6">
                  <div className="flex h-10 w-10 items-center justify-center border border-[#F5F5F5] text-[#F5F5F5]">
                    <Check className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 font-display text-2xl font-semibold uppercase tracking-[0.04em] text-[#F5F5F5]">
                    Consultation Requested
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#A1A1AA]">
                    Thank you, {name}. Your request for{' '}
                    <span className="text-[#F5F5F5]">{selectedService}</span> on your{' '}
                    <span className="text-[#F5F5F5]">{vehicle}</span> has been noted
                    for our studio in Rajkot.
                  </p>
                  <button
                    type="button"
                    onClick={handleResetAndClose}
                    className="mt-6 w-full border border-[#F5F5F5] bg-[#F5F5F5] py-3 text-xs font-semibold tracking-[0.18em] text-[#080808] transition-colors hover:bg-transparent hover:text-[#F5F5F5] cursor-pointer"
                  >
                    RETURN TO STUDIO
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="mt-7 space-y-5">
                  <div>
                    <label
                      htmlFor="tdm-service"
                      className="block text-xs tracking-[0.14em] text-[#A1A1AA]"
                    >
                      Service Interest
                    </label>
                    <select
                      id="tdm-service"
                      value={selectedService}
                      onChange={(e) => setUserSelectedService(e.target.value)}
                      className="mt-2 w-full border border-[#303030] bg-[#171717] px-3.5 py-3 text-sm text-[#F5F5F5] focus:border-[#F5F5F5] focus:outline-none"
                    >
                      {DETAILING_SERVICES.map((svc) => (
                        <option key={svc.id} value={svc.title}>
                          {svc.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="tdm-vehicle"
                      className="block text-xs tracking-[0.14em] text-[#A1A1AA]"
                    >
                      Vehicle Make & Model
                    </label>
                    <input
                      id="tdm-vehicle"
                      type="text"
                      required
                      placeholder="e.g. Audi R8 V10"
                      value={vehicle}
                      onChange={(e) => setVehicle(e.target.value)}
                      className="mt-2 w-full border border-[#303030] bg-[#171717] px-3.5 py-3 text-sm text-[#F5F5F5] placeholder:text-[#A1A1AA]/50 focus:border-[#F5F5F5] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="tdm-name"
                      className="block text-xs tracking-[0.14em] text-[#A1A1AA]"
                    >
                      Full Name
                    </label>
                    <input
                      id="tdm-name"
                      type="text"
                      required
                      placeholder="Your name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="mt-2 w-full border border-[#303030] bg-[#171717] px-3.5 py-3 text-sm text-[#F5F5F5] placeholder:text-[#A1A1AA]/50 focus:border-[#F5F5F5] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="tdm-phone"
                        className="block text-xs tracking-[0.14em] text-[#A1A1AA]"
                      >
                        Phone Number
                      </label>
                      <input
                        id="tdm-phone"
                        type="tel"
                        required
                        placeholder="+91"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="mt-2 w-full border border-[#303030] bg-[#171717] px-3.5 py-3 text-sm text-[#F5F5F5] placeholder:text-[#A1A1AA]/50 focus:border-[#F5F5F5] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="tdm-date"
                        className="block text-xs tracking-[0.14em] text-[#A1A1AA]"
                      >
                        Preferred Date
                      </label>
                      <input
                        id="tdm-date"
                        type="date"
                        value={preferredDate}
                        onChange={(e) => setPreferredDate(e.target.value)}
                        className="mt-2 w-full border border-[#303030] bg-[#171717] px-3.5 py-3 text-sm text-[#F5F5F5] focus:border-[#F5F5F5] focus:outline-none"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="mt-2 flex min-h-[46px] w-full items-center justify-center border border-[#F5F5F5] bg-[#F5F5F5] px-5 py-3 text-xs font-semibold tracking-[0.18em] text-[#080808] transition-colors duration-200 hover:bg-transparent hover:text-[#F5F5F5] cursor-pointer"
                  >
                    REQUEST STUDIO APPOINTMENT
                  </button>
                </form>
              )}
            </div>

            <div className="mt-8 border-t border-[#171717] pt-4 text-[11px] leading-relaxed text-[#A1A1AA]/75">
              Appointments are scheduled individually so each vehicle receives
              dedicated bay time at our Rajkot studio.
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
