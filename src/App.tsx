import { useCallback, useEffect, useState } from 'react';
import { AtelierConcierge } from './components/AtelierConcierge.tsx';
import { BagDrawer } from './components/BagDrawer.tsx';
import { CatalogSection } from './components/CatalogSection.tsx';
import { CheckoutModal } from './components/CheckoutModal.tsx';
import { ContactSection } from './components/ContactSection.tsx';
import {
  CustomLookStudio,
  type AgentCustomLookPreset,
} from './components/CustomLookStudio.tsx';
import { Header } from './components/Header.tsx';
import { HolidayBanner } from './components/HolidayBanner.tsx';
import { HeritageAboutSection } from './components/HeritageAboutSection.tsx';
import { HomeHero } from './components/HomeHero.tsx';
import { LookbookSection } from './components/LookbookSection.tsx';
import { NewYearOffer } from './components/NewYearOffer.tsx';
import { OrderTrackingSection } from './components/OrderTrackingSection.tsx';
import { ProductModal } from './components/ProductModal.tsx';
import { RunwaySection } from './components/RunwaySection.tsx';
import { formatMoney, PRODUCT_MAP, PRODUCTS, RUNWAY_LOOKS } from './data/catalog.ts';
import type {
  CartItem,
  ClientAgentAction,
  Currency,
  CustomLookSelection,
  OrderRecord,
  PageRoute,
  Product,
  RunwayLook,
} from './types.ts';

const BAG_STORAGE_KEY = 'ha-leather-bag-v1';
const ORDERS_STORAGE_KEY = 'ha-leather-recent-orders-v1';
const LOOKS_STORAGE_KEY = 'ha-leather-saved-looks-v1';
const CURRENCY_STORAGE_KEY = 'ha-leather-currency-v1';

function readStoredCurrency(): Currency | null {
  if (typeof window === 'undefined') return null;
  try {
    const stored = window.localStorage.getItem(CURRENCY_STORAGE_KEY);
    return stored === 'PKR' || stored === 'USD' ? stored : null;
  } catch {
    return null;
  }
}

const ROUTE_SEO: Record<PageRoute, { title: string; description: string }> = {
  '/': {
    title: 'HA Leather Craft – Karachi Full-Grain Leather Atelier',
    description:
      'Shop hand-stitched full-grain leather bags, clutches, men’s wallets, and custom runway looks crafted in Karachi since 2010. Free Pakistan shipping.',
  },
  '/runway': {
    title: 'Try the Look Runway & Custom Studio – HA Leather Craft',
    description:
      'Explore the interactive 3D Runway, swap hand-stitched leather pieces, and build your bespoke custom leather look with 10% bundle savings.',
  },
  '/lookbook': {
    title: 'Client Lookbook & Custom Commissions – HA Leather Craft',
    description:
      'Explore high-resolution photography from past bespoke HA Leather Craft client projects across outerwear, executive briefcases, and handbags, and add featured items directly to your bag.',
  },
  '/shop': {
    title: `Shop Available Leather Goods (${PRODUCTS.length} Pieces) – HA Leather Craft`,
    description:
      `Browse all ${PRODUCTS.length} ready-to-ship and bespoke full-grain leather jackets, hand bags, briefcases, clutches, men’s wallets, card cases, and gift boxes from Karachi.`,
  },
  '/about': {
    title: 'About Us & Karachi Heritage (Est. 2010) – HA Leather Craft',
    description:
      'Discover founder Humaira Asif’s Karachi atelier story, ISO 14001 & 9001 certifications, MERA Brand Pakistan 2027, and 4.9/5 verified client reviews.',
  },
  '/track-order': {
    title: 'Live Order & Dispatch Tracking – HA Leather Craft',
    description:
      'Follow your hand-stitched HA Leather Craft order through all 5 atelier and courier stages with live tracking updates.',
  },
  '/contact': {
    title: 'Contact Karachi Atelier & Corporate Gifting – HA Leather Craft',
    description:
      'Reach HA Leather Craft Karachi for bespoke commissions, corporate leather gifting, bulk inquiries, and direct WhatsApp or phone assistance.',
  },
};

function parsePathname(pathname: string): PageRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/heritage') return '/about';
  if (
    clean === '/' ||
    clean === '/runway' ||
    clean === '/lookbook' ||
    clean === '/shop' ||
    clean === '/about' ||
    clean === '/track-order' ||
    clean === '/contact'
  ) {
    return clean;
  }
  return '/';
}

export default function App() {
  const [currentRoute, setCurrentRoute] = useState<PageRoute>(() =>
    parsePathname(window.location.pathname)
  );
  // Stable default for the first paint so server and client markup match.
  // A saved choice is applied after mount, then written only when the visitor picks one.
  const [currency, setCurrency] = useState<Currency>('USD');
  const [bagItems, setBagItems] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(BAG_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter((item: CartItem) => {
        const prod = PRODUCT_MAP[item?.productId];
        return Boolean(prod && !prod.soldOut);
      });
    } catch {
      return [];
    }
  });
  const [bagOpen, setBagOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [presetLook, setPresetLook] = useState<RunwayLook | null>(null);
  const [presetOverrides, setPresetOverrides] = useState<Record<number, string> | null>(null);
  const [presetProduct, setPresetProduct] = useState<Product | null>(null);
  const [agentCustomLook, setAgentCustomLook] = useState<AgentCustomLookPreset | null>(null);
  const [requestedLookId, setRequestedLookId] = useState<string | null>(null);
  const [savedLooks, setSavedLooks] = useState<CustomLookSelection[]>(() => {
    try {
      const raw = localStorage.getItem(LOOKS_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(
        (look: CustomLookSelection) =>
          Boolean(
            look &&
              PRODUCT_MAP[look.bagId] &&
              PRODUCT_MAP[look.walletId] &&
              PRODUCT_MAP[look.accessoryId]
          )
      );
    } catch {
      return [];
    }
  });
  const [conciergeAvailable, setConciergeAvailable] = useState(false);
  const [recentOrders, setRecentOrders] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(ORDERS_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [activeTrackingCode, setActiveTrackingCode] = useState<string | null>(null);
  const [conciergeOpen, setConciergeOpen] = useState(false);
  const [conciergeMode, setConciergeMode] = useState<'chat' | 'voice'>('chat');
  const [inspectedProduct, setInspectedProduct] = useState<Product | null>(null);

  const navigate = useCallback((route: PageRoute, hashScrollId?: string) => {
    setCurrentRoute(route);
    if (window.location.pathname !== route) {
      window.history.pushState({}, '', route);
    }
    window.setTimeout(() => {
      if (hashScrollId) {
        document.getElementById(hashScrollId)?.scrollIntoView({ behavior: 'smooth' });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }, 60);
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setCurrentRoute(parsePathname(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const stored = readStoredCurrency();
    if (stored) setCurrency(stored);
  }, []);

  const selectCurrency = useCallback((next: Currency) => {
    setCurrency(next);
    try {
      window.localStorage.setItem(CURRENCY_STORAGE_KEY, next);
    } catch {
      // ignore private-mode or quota errors
    }
  }, []);

  // Keep SEO document title, meta description & canonical URL synchronized per route
  useEffect(() => {
    const meta = ROUTE_SEO[currentRoute];
    document.title = meta.title;
    const descEl = document.querySelector('meta[name="description"]');
    if (descEl) descEl.setAttribute('content', meta.description);
    let canonical = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = `${window.location.origin}${window.location.pathname}`;
  }, [currentRoute]);

  useEffect(() => {
    try {
      localStorage.setItem(BAG_STORAGE_KEY, JSON.stringify(bagItems));
    } catch {
      // ignore storage quota errors
    }
  }, [bagItems]);

  useEffect(() => {
    // The static Netlify bundle must not call /api/voice/config — that route
    // exists only on the Express server. server.ts sets this flag before Vite.
    if (import.meta.env.VITE_ATELIER_API !== '1') return;
    let cancelled = false;
    fetch('/api/voice/config')
      .then(async (res) => {
        const type = res.headers.get('content-type') || '';
        if (!res.ok || !type.includes('application/json')) return null;
        return res.json();
      })
      .then((cfg) => {
        if (cancelled || !cfg) return;
        const available = Boolean(
          cfg.geminiConfigured || cfg.elevenLabsConfigured || cfg.elevenLabsAgentConfigured
        );
        setConciergeAvailable(available);
      })
      .catch(() => {
        // Leave the concierge hidden when the atelier API is not configured.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((current) => (current === msg ? '' : current));
    }, 2800);
  }, []);

  const addItemsToBag = useCallback(
    (incoming: CartItem[], toastMessage: string) => {
      const available = incoming.filter((item) => !PRODUCT_MAP[item.productId]?.soldOut);
      if (available.length === 0) {
        const firstName = incoming[0]?.name || 'This item';
        showToast(`${firstName} is currently sold out`);
        return;
      }
      setBagItems((prev) => {
        const next = [...prev];
        for (const item of available) {
          const existingIdx = next.findIndex((x) => x.cartKey === item.cartKey);
          if (existingIdx >= 0) {
            next[existingIdx] = {
              ...next[existingIdx],
              quantity: Math.min(20, next[existingIdx].quantity + item.quantity),
            };
          } else {
            next.push(item);
          }
        }
        return next;
      });
      showToast(
        available.length < incoming.length
          ? `${toastMessage} (sold-out pieces excluded)`
          : toastMessage
      );
    },
    [showToast]
  );

  const handleUpdateQty = (cartKey: string, delta: number) => {
    setBagItems((prev) =>
      prev
        .map((item) =>
          item.cartKey === cartKey ? { ...item, quantity: item.quantity + delta } : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveItem = (cartKey: string) => {
    setBagItems((prev) => prev.filter((item) => item.cartKey !== cartKey));
  };

  const handleCustomizeLook = (
    look: RunwayLook,
    customSlotOverrides?: Record<number, string>
  ) => {
    setPresetProduct(null);
    setPresetLook({ ...look });
    setPresetOverrides(customSlotOverrides || null);
    navigate('/runway', 'custom-look');
  };

  const handleSendProductToCustomLook = (product: Product) => {
    const matchingRunway =
      RUNWAY_LOOKS.find((l) => l.pins.some((p) => p.productId === product.id)) ||
      RUNWAY_LOOKS[0];
    setPresetOverrides(null);
    setPresetLook({ ...matchingRunway });
    setPresetProduct({ ...product });
    showToast(`${product.name} loaded into Custom Look Studio`);
    navigate('/runway', 'custom-look');
  };

  const handleSaveCustomLook = async (lookData: Omit<CustomLookSelection, 'id' | 'createdAt'>) => {
    const customLook: CustomLookSelection = {
      ...lookData,
      id: `look-${crypto.randomUUID()}`,
      createdAt: new Date().toISOString(),
    };
    setSavedLooks((prev) => {
      const next = [customLook, ...prev].slice(0, 20);
      try {
        localStorage.setItem(LOOKS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
    showToast(`Saved "${customLook.title}" to this browser`);
  };

  const handleOrderCustomLook = (
    items: CartItem[],
    lookTitle: string,
    openCheckoutNow: boolean
  ) => {
    addItemsToBag(items, `${lookTitle} added to bag`);
    if (openCheckoutNow) {
      setCheckoutOpen(true);
    } else {
      setBagOpen(true);
    }
  };

  const handleOrderComplete = (order: OrderRecord) => {
    setBagItems([]);
    setRecentOrders((prev) => {
      const updated = [order.orderNumber, ...prev.filter((c) => c !== order.orderNumber)].slice(
        0,
        6
      );
      try {
        localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // ignore
      }
      return updated;
    });
    setActiveTrackingCode(order.orderNumber);
  };

  const handleJumpToTrack = (orderNumber: string) => {
    setActiveTrackingCode(orderNumber);
    navigate('/track-order');
  };

  const openConcierge = (mode: 'chat' | 'voice') => {
    setConciergeMode(mode);
    setConciergeOpen(true);
  };

  const handleExecuteAgentAction = useCallback(
    (action: ClientAgentAction): string | null => {
      if (action.type === 'navigate') {
        navigate(action.route);
        return `Opened ${action.route === '/' ? 'Home' : action.route.replace('/', '')} page`;
      }
      if (action.type === 'addToBag') {
        addItemsToBag([action.item], action.toastMessage || `${action.item.name} added to bag`);
        return `Added ${action.item.name} to bag`;
      }
      if (action.type === 'loadCustomLook') {
        setAgentCustomLook({
          bagId: action.bagId,
          walletId: action.walletId,
          accessoryId: action.accessoryId,
          leatherFinish: action.leatherFinish,
          stitchTone: action.stitchTone,
          hardwareFinish: action.hardwareFinish,
          packaging: action.packaging,
          monogram: action.monogram,
          title: action.title,
          nonce: Date.now(),
        });
        navigate('/runway', 'custom-look');
        return `Loaded custom look "${action.title || 'Atelier Ensemble'}"`;
      }
      if (action.type === 'addCustomLookToBag') {
        addItemsToBag(action.items, `${action.lookTitle} (10% off) added to bag`);
        if (action.openCheckout) {
          setCheckoutOpen(true);
        } else {
          setBagOpen(true);
        }
        return `Added "${action.lookTitle}" ensemble to bag`;
      }
      if (action.type === 'selectRunwayLook') {
        setRequestedLookId(action.lookId);
        navigate('/runway');
        return `Selected runway look ${action.lookId}`;
      }
      if (action.type === 'trackOrder') {
        setActiveTrackingCode(action.orderNumber);
        navigate('/track-order');
        return `Tracking order ${action.orderNumber}`;
      }
      if (action.type === 'openBag') {
        setBagOpen(true);
        return 'Opened shopping bag';
      }
      if (action.type === 'openCheckout') {
        setBagOpen(false);
        setCheckoutOpen(true);
        return 'Opened secure checkout';
      }
      if (action.type === 'showToast') {
        showToast(action.message);
        return action.message;
      }
      return null;
    },
    [addItemsToBag, navigate, showToast]
  );

  const bagCount = bagItems.reduce((sum, item) => sum + item.quantity, 0);
  const bagSummary =
    bagItems.length === 0
      ? 'empty'
      : bagItems
          .map(
            (i) =>
              `${i.quantity}x ${i.name} (${formatMoney(i.unitPkr * i.quantity, currency, i.unitUsd * i.quantity)})`
          )
          .join('; ');

  const showTextConcierge = conciergeAvailable || import.meta.env.VITE_ATELIER_API !== '1';
  const liveVoice = conciergeAvailable && import.meta.env.VITE_ATELIER_API === '1';

  return (
    <div className="min-h-screen bg-white text-[#151413]">
      <HolidayBanner onShop={() => navigate('/shop', 'shop')} />

      <Header
        currentRoute={currentRoute}
        bagCount={bagCount}
        currency={currency}
        onNavigate={(r) => navigate(r)}
        onSelectCurrency={selectCurrency}
        onOpenBag={() => setBagOpen(true)}
        onOpenConcierge={openConcierge}
        showConcierge={conciergeAvailable}
      />

      <main>
        {currentRoute === '/' && (
          <HomeHero
            currency={currency}
            onNavigate={(r) => navigate(r)}
            onAddItem={(item, msg) => addItemsToBag([item], msg)}
            onOpenConcierge={openConcierge}
            showConcierge={conciergeAvailable}
            onInspectProduct={setInspectedProduct}
          />
        )}

        {currentRoute === '/runway' && (
          <>
            <RunwaySection
              currency={currency}
              requestedLookId={requestedLookId}
              onAddItems={addItemsToBag}
              onCustomizeLook={handleCustomizeLook}
              onInspectProduct={setInspectedProduct}
            />
            <CustomLookStudio
              currency={currency}
              presetLook={presetLook}
              presetOverrides={presetOverrides}
              presetProduct={presetProduct}
              agentCustomLook={agentCustomLook}
              savedLooks={savedLooks}
              onSaveLook={handleSaveCustomLook}
              onOrderCustomLook={handleOrderCustomLook}
              onInspectProduct={setInspectedProduct}
            />
          </>
        )}

        {currentRoute === '/lookbook' && (
          <LookbookSection
            currency={currency}
            onAddItems={addItemsToBag}
            onNavigate={(r, hashId) => navigate(r, hashId)}
            onInspectProduct={setInspectedProduct}
          />
        )}

        {currentRoute === '/shop' && (
          <CatalogSection
            currency={currency}
            onAddItem={(item, msg) => addItemsToBag([item], msg)}
            onSendToCustomLook={handleSendProductToCustomLook}
            onInspectProduct={setInspectedProduct}
          />
        )}

        {currentRoute === '/about' && (
          <HeritageAboutSection onNavigate={(r) => navigate(r)} />
        )}

        {currentRoute === '/track-order' && (
          <OrderTrackingSection
            currency={currency}
            recentOrderNumbers={recentOrders}
            activeTrackingCode={activeTrackingCode}
          />
        )}

        {currentRoute === '/contact' && <ContactSection />}
      </main>

      <footer className="border-t border-[#dedad2] bg-[#faf8f5] py-16">
        <div className="mx-auto max-w-[1440px] px-6 lg:px-12">
          <div className="grid gap-10 border-b border-[#dedad2] pb-12 md:grid-cols-2 lg:grid-cols-4">
            <div>
              <img
                src="/assets/ha/logo-wordmark.png"
                alt="HA Leather Craft"
                loading="lazy"
                decoding="async"
                className="h-10 w-auto object-contain"
              />
              <p className="mt-4 max-w-xs text-[13px] leading-relaxed text-[#66625c]">
                Hand-cut, hand-stitched full-grain leather goods crafted in Karachi since 2010 —
                with free gift packaging, free domestic delivery, and flat $30 worldwide express.
              </p>
              <p className="mt-3 text-[11px] font-medium uppercase tracking-[0.14em] text-[#2a110e]">
                Maison HA — Karachi · Pakistan
              </p>
            </div>

            <div>
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#151413]">
                La Maison
              </h3>
              <ul className="mt-4 space-y-2.5 text-[13px] text-[#66625c]">
                <li>
                  <a
                    href="/"
                    onClick={(e) => {
                      e.preventDefault();
                      navigate('/');
                    }}
                    className="hover:text-[#151413]"
                  >
                    Home
                  </a>
                </li>
                <li>
                  <a
                    href="/runway"
                    onClick={(e) => {
                      e.preventDefault();
                      navigate('/runway');
                    }}
                    className="hover:text-[#151413]"
                  >
                    Try the Look Runway &amp; Custom Studio
                  </a>
                </li>
                <li>
                  <a
                    href="/lookbook"
                    onClick={(e) => {
                      e.preventDefault();
                      navigate('/lookbook');
                    }}
                    className="hover:text-[#151413]"
                  >
                    Client Lookbook
                  </a>
                </li>
                <li>
                  <a
                    href="/shop"
                    onClick={(e) => {
                      e.preventDefault();
                      navigate('/shop');
                    }}
                    className="hover:text-[#151413]"
                  >
                    Shop Available Collection ({PRODUCTS.length} Pieces)
                  </a>
                </li>
                <li>
                  <a
                    href="/about"
                    onClick={(e) => {
                      e.preventDefault();
                      navigate('/about');
                    }}
                    className="hover:text-[#151413]"
                  >
                    About Us &amp; Heritage
                  </a>
                </li>
                <li>
                  <a
                    href="/track-order"
                    onClick={(e) => {
                      e.preventDefault();
                      navigate('/track-order');
                    }}
                    className="hover:text-[#151413]"
                  >
                    Track Order
                  </a>
                </li>
                <li>
                  <a
                    href="/contact"
                    onClick={(e) => {
                      e.preventDefault();
                      navigate('/contact');
                    }}
                    className="hover:text-[#151413]"
                  >
                    Contact Studio
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#151413]">
                Atelier Services
              </h3>
              <ul className="mt-4 space-y-2.5 text-[13px] text-[#66625c]">
                <li>
                  <a
                    href="/runway"
                    onClick={(e) => {
                      e.preventDefault();
                      navigate('/runway', 'custom-look');
                    }}
                    className="hover:text-[#151413]"
                  >
                    Bespoke Orders &amp; Monograms
                  </a>
                </li>
                <li>
                  <a
                    href="/contact"
                    onClick={(e) => {
                      e.preventDefault();
                      navigate('/contact');
                    }}
                    className="hover:text-[#151413]"
                  >
                    Corporate Gifting &amp; Bulk Inquiries
                  </a>
                </li>
                <li>
                  <a
                    href="/track-order"
                    onClick={(e) => {
                      e.preventDefault();
                      navigate('/track-order');
                    }}
                    className="hover:text-[#151413]"
                  >
                    Free Pakistan &amp; $30 Worldwide Delivery
                  </a>
                </li>
                <li>
                  {conciergeAvailable ? (
                    <button
                      type="button"
                      onClick={() => openConcierge('voice')}
                      className="text-left hover:text-[#151413]"
                    >
                      Live Voice Stylist &amp; AI Concierge
                    </button>
                  ) : (
                    <a
                      href="/contact"
                      onClick={(e) => {
                        e.preventDefault();
                        navigate('/contact');
                      }}
                      className="hover:text-[#151413]"
                    >
                      Contact the Atelier
                    </a>
                  )}
                </li>
                <li>
                  <a
                    href="/about"
                    onClick={(e) => {
                      e.preventDefault();
                      navigate('/about');
                    }}
                    className="hover:text-[#151413]"
                  >
                    ISO 14001 · ISO 9001 · C-TPAT · ISO 45001
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#151413]">
                Direct &amp; Socials
              </h3>
              <ul className="mt-4 space-y-2.5 text-[13px] text-[#66625c]">
                <li>
                  <a href="mailto:haleathercraft@gmail.com" className="hover:text-[#151413]">
                    haleathercraft@gmail.com
                  </a>
                </li>
                <li>
                  <a href="tel:+923042024555" className="font-mono-tabular hover:text-[#151413]">
                    PK: +92 304 202 4555
                  </a>
                </li>
                <li>
                  <a href="tel:+13468740583" className="font-mono-tabular hover:text-[#151413]">
                    US: +1 (346) 874 0583
                  </a>
                </li>
                <li>
                  <a
                    href="https://www.instagram.com/haleathercraft/"
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-[#151413] underline underline-offset-4 hover:text-[#2a110e]"
                  >
                    Instagram: @haleathercraft
                  </a>
                </li>
              </ul>
              <div className="mt-4 flex flex-wrap gap-4 text-[12px] font-medium text-[#151413]">
                <a
                  href="https://facebook.com/haleathercraft"
                  target="_blank"
                  rel="noreferrer"
                  className="underline underline-offset-4 hover:text-[#2a110e]"
                >
                  Facebook
                </a>
                <a
                  href="https://www.instagram.com/haleathercraft/"
                  target="_blank"
                  rel="noreferrer"
                  className="underline underline-offset-4 hover:text-[#2a110e]"
                >
                  Instagram
                </a>
                <a
                  href="https://youtube.com/@haleathercraft"
                  target="_blank"
                  rel="noreferrer"
                  className="underline underline-offset-4 hover:text-[#2a110e]"
                >
                  YouTube
                </a>
                <a
                  href="https://x.com/haleathercraft"
                  target="_blank"
                  rel="noreferrer"
                  className="underline underline-offset-4 hover:text-[#2a110e]"
                >
                  X
                </a>
              </div>
            </div>
          </div>

          <div className="flex flex-col items-start justify-between gap-3 pt-6 text-[12px] text-[#66625c] sm:flex-row sm:items-center">
            <span>
              © 2026 HA Leather Craft. All rights reserved. Website &amp; automation by{" "}
              <a
                href="https://ammarktech.live/?utm_source=haleathercraft&utm_medium=footer_credit"
                target="_blank"
                rel="noopener"
                className="text-[#66625c] hover:underline"
              >
                AM Marktech
              </a>
            </span>
            <span>Karachi Atelier · 100% Full-Grain Hide · Hand-Stitched</span>
          </div>
        </div>
      </footer>

      <BagDrawer
        open={bagOpen}
        currency={currency}
        items={bagItems}
        onClose={() => setBagOpen(false)}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onCheckout={() => {
          setBagOpen(false);
          setCheckoutOpen(true);
        }}
      />

      <CheckoutModal
        open={checkoutOpen}
        currency={currency}
        items={bagItems}
        onClose={() => setCheckoutOpen(false)}
        onOrderComplete={handleOrderComplete}
        onTrackOrder={handleJumpToTrack}
      />

      {showTextConcierge && (
        <AtelierConcierge
          open={conciergeOpen}
          mode={conciergeMode}
          currentRoute={currentRoute}
          currency={currency}
          bagSummary={bagSummary}
          liveVoice={liveVoice}
          onOpenMode={(m) => {
            setConciergeMode(m);
            setConciergeOpen(true);
          }}
          onClose={() => setConciergeOpen(false)}
          onExecuteAction={handleExecuteAgentAction}
        />
      )}

      <ProductModal
        product={inspectedProduct}
        currency={currency}
        onClose={() => setInspectedProduct(null)}
        onAddItem={(item, msg) => addItemsToBag([item], msg)}
        onSendToCustomLook={handleSendProductToCustomLook}
      />

      <NewYearOffer currentRoute={currentRoute} onShop={() => navigate('/shop', 'shop')} />

      {/* Live Status Toast */}
      <div
        role="status"
        aria-live="polite"
        className={`ha-toast pointer-events-none fixed bottom-6 left-1/2 z-50 -translate-x-1/2 bg-[#151413] px-5 py-3 text-[12px] font-medium text-white shadow-lg transition-all duration-300 ${
          toast ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'
        }`}
      >
        {toast}
      </div>
    </div>
  );
}
