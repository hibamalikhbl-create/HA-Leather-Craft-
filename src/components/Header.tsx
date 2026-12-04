import { useState } from 'react';
import { Menu, PhoneCall, ShoppingBag, X } from 'lucide-react';
import type { Currency, PageRoute } from '../types.ts';

interface HeaderProps {
  currentRoute: PageRoute;
  bagCount: number;
  currency: Currency;
  onNavigate: (route: PageRoute) => void;
  onToggleCurrency: () => void;
  onOpenBag: () => void;
  onOpenConcierge: (mode: 'chat' | 'voice') => void;
  showConcierge?: boolean;
}

const NAV_ITEMS: { label: string; route: PageRoute }[] = [
  { label: 'Home', route: '/' },
  { label: 'Runway & Studio', route: '/runway' },
  { label: 'Lookbook', route: '/lookbook' },
  { label: 'Shop', route: '/shop' },
  { label: 'About Us', route: '/about' },
  { label: 'Track Order', route: '/track-order' },
  { label: 'Contact', route: '/contact' },
];

export function Header({
  currentRoute,
  bagCount,
  currency,
  onNavigate,
  onToggleCurrency,
  onOpenBag,
  onOpenConcierge,
  showConcierge = false,
}: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLinkClick = (e: React.MouseEvent, route: PageRoute) => {
    e.preventDefault();
    setMobileOpen(false);
    onNavigate(route);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#dedad2] bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-[76px] max-w-[1440px] items-center justify-between gap-6 px-6 lg:px-12">
        {/* Zone 1: Brand Wordmark */}
        <a
          href="/"
          onClick={(e) => handleLinkClick(e, '/')}
          aria-label="HA Leather Craft home"
          className="flex shrink-0 items-center whitespace-nowrap"
        >
          <img
            src="/assets/ha/logo-wordmark.png"
            alt="HA Leather Craft"
            referrerPolicy="no-referrer"
            className="h-11 w-auto object-contain"
          />
        </a>

        {/* Zone 2: Multi-Page Navigation Links */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-5 text-[13px] font-medium tracking-[0.02em] lg:flex xl:gap-7"
        >
          {NAV_ITEMS.map((item) => {
            const active = currentRoute === item.route;
            return (
              <a
                key={item.route}
                href={item.route}
                onClick={(e) => handleLinkClick(e, item.route)}
                aria-current={active ? 'page' : undefined}
                className={`whitespace-nowrap shrink-0 py-2 transition-colors ${
                  active
                    ? 'font-semibold text-[#151413] underline decoration-[#2a110e] decoration-2 underline-offset-[8px]'
                    : 'text-[#66625c] hover:text-[#151413] hover:underline hover:underline-offset-[6px]'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: Currency, Live Call Agent, Bag, Mobile Menu */}
        <div className="flex shrink-0 items-center gap-3">
          <button
            type="button"
            onClick={onToggleCurrency}
            aria-label={`Switch currency (currently ${currency})`}
            className="whitespace-nowrap shrink-0 px-2.5 py-1.5 text-[11px] font-semibold tracking-[0.12em] text-[#66625c] transition-colors hover:text-[#151413]"
          >
            {currency}
          </button>

          {showConcierge && (
            <button
              type="button"
              onClick={() => onOpenConcierge('voice')}
              className="hidden min-h-[40px] whitespace-nowrap shrink-0 items-center gap-2 border border-[#dedad2] bg-[#faf8f5] px-3.5 text-[12px] font-medium text-[#151413] transition-colors hover:border-[#151413] sm:inline-flex"
            >
              <PhoneCall className="h-3.5 w-3.5 text-[#2a110e]" />
              <span>Call Atelier AI</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenBag}
            aria-label="Open shopping bag"
            className="inline-flex min-h-[42px] whitespace-nowrap shrink-0 items-center gap-2.5 bg-[#151413] px-5 py-2.5 text-[12px] font-medium tracking-[0.04em] text-white transition-all duration-200 hover:bg-[#2a110e]"
          >
            <ShoppingBag className="h-4 w-4 stroke-[1.5]" />
            <span>Bag</span>
            <span className="font-mono-tabular text-[11px] opacity-85">{bagCount}</span>
          </button>

          <button
            type="button"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMobileOpen((o) => !o)}
            className="grid h-10 w-10 place-items-center border border-[#dedad2] text-[#151413] lg:hidden"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="border-t border-[#e8e4dc] bg-white px-6 py-4 lg:hidden"
        >
          <div className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const active = currentRoute === item.route;
              return (
                <a
                  key={item.route}
                  href={item.route}
                  onClick={(e) => handleLinkClick(e, item.route)}
                  className={`flex min-h-[42px] items-center justify-between px-2 text-[14px] ${
                    active ? 'bg-[#faf8f5] font-semibold text-[#151413]' : 'text-[#66625c]'
                  }`}
                >
                  <span>{item.label}</span>
                  {active && <span className="text-[11px] text-[#2a110e]">Active</span>}
                </a>
              );
            })}
            {showConcierge && (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenConcierge('voice');
                }}
                className="mt-2 flex min-h-[42px] items-center gap-2 border border-[#dedad2] bg-[#faf8f5] px-3 text-[13px] font-medium text-[#151413]"
              >
                <PhoneCall className="h-4 w-4 text-[#2a110e]" />
                <span>Call Live Voice Stylist</span>
              </button>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
