import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { PageRoute } from '../types.ts';

const SEEN_KEY = 'ha-newyear-offer-seen';
const DISMISS_KEY = 'ha-newyear-offer-dismissed';

interface NewYearOfferProps {
  currentRoute: PageRoute;
  onShop: () => void;
}

function readSeen(): boolean {
  try {
    return sessionStorage.getItem(SEEN_KEY) === '1' || sessionStorage.getItem(DISMISS_KEY) === '1';
  } catch {
    return false;
  }
}

function markSeen(): void {
  try {
    sessionStorage.setItem(SEEN_KEY, '1');
    sessionStorage.setItem(DISMISS_KEY, '1');
  } catch {
    // Ignore private-mode or blocked storage — the popup still closes.
  }
}

export function NewYearOffer({ onShop }: NewYearOfferProps) {
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const onShopRef = useRef(onShop);
  const titleId = useId();
  const offId = useId();
  const copyId = useId();

  useEffect(() => {
    onShopRef.current = onShop;
  }, [onShop]);

  const closeOffer = useCallback(() => {
    markSeen();
    setOpen(false);
  }, []);

  const shopCollection = useCallback(() => {
    closeOffer();
    onShopRef.current();
  }, [closeOffer]);

  useEffect(() => {
    if (readSeen()) return;
    const timer = window.setTimeout(() => {
      if (readSeen()) return;
      markSeen();
      setOpen(true);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    panel?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeOffer();
        return;
      }
      if (event.key !== 'Tab' || !panel) return;
      const focusable = panel.querySelectorAll<HTMLElement>('button, [href], [tabindex]:not([tabindex="-1"])');
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus();
    };
  }, [open, closeOffer]);

  if (!open) return null;

  return (
    <div className="ha-offer" onClick={closeOffer}>
      <div
        ref={panelRef}
        className="ha-offer__panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${offId} ${titleId}`}
        aria-describedby={copyId}
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
      >
        <button type="button" className="ha-offer__close" onClick={closeOffer} aria-label="Close offer">
          ×
        </button>
        <div className="ha-offer__mark">
          <p className="ha-offer__eyebrow">New Year Celebration</p>
          <p id={offId} className="ha-offer__off">
            12% OFF
          </p>
        </div>
        <div className="ha-offer__body">
          <h2 id={titleId} className="ha-offer__title">
            All Leather Products
          </h2>
          <p id={copyId} className="ha-offer__lede">
            Handcrafted full-grain leather bags, wallets, belts & travel essentials—enjoy 12% off
            across the entire collection for the New Year.
          </p>
          <button type="button" className="ha-offer__cta" onClick={shopCollection}>
            Shop the Collection
          </button>
        </div>
      </div>
    </div>
  );
}
