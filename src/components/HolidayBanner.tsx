import { useCallback, useLayoutEffect, useRef, useState } from 'react';

const DISMISS_KEY = 'ha-holiday-banner-dismissed';
const BANNER_HEIGHT_VAR = '--ha-banner-h';

const LEAD = "Christmas & New Year's Eve Sale:";
const DETAIL = 'Take 12% off handcrafted leather goods — limited-time holiday offer.';

function readDismissed(): boolean {
  try {
    return sessionStorage.getItem(DISMISS_KEY) === '1';
  } catch {
    return false;
  }
}

function setBannerHeight(value: string) {
  document.documentElement.style.setProperty(BANNER_HEIGHT_VAR, value);
}

interface HolidayBannerProps {
  onShop: () => void;
}

export function HolidayBanner({ onShop }: HolidayBannerProps) {
  const [visible, setVisible] = useState(() => !readDismissed());
  const barRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const bar = barRef.current;
    if (!visible || !bar) {
      setBannerHeight('0px');
      return;
    }

    const apply = () => {
      setBannerHeight(`${Math.ceil(bar.getBoundingClientRect().height)}px`);
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(bar);
    return () => {
      observer.disconnect();
      setBannerHeight('0px');
    };
  }, [visible]);

  const dismiss = useCallback(() => {
    try {
      sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // Private mode or blocked storage — the banner still closes for this view.
    }
    setVisible(false);
  }, []);

  const shop = useCallback(() => {
    window.dispatchEvent(new Event('ha-close-mobile-nav'));
    onShop();
  }, [onShop]);

  if (!visible) return null;

  return (
    <div ref={barRef} className="ha-holiday" role="region" aria-label="Christmas and New Year's Eve sale">
      <p className="ha-holiday__copy">
        <span className="ha-holiday__lead">{LEAD}</span> <span className="ha-holiday__detail">{DETAIL}</span>
      </p>
      <a
        href="/shop#shop"
        className="ha-holiday__cta"
        onClick={(event) => {
          event.preventDefault();
          shop();
        }}
      >
        Shop 12% Off
      </a>
      <button type="button" className="ha-holiday__close" onClick={dismiss} aria-label="Dismiss announcement">
        <span aria-hidden="true">×</span>
      </button>
    </div>
  );
}
