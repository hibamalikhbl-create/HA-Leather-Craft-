import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, Loader2, Pause, Play, Plus, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import {
  FINISH_COORDINATES,
  formatMoney,
  getProductCutoutSrc,
  LEATHER_FINISHES,
  PRODUCT_MAP,
  PRODUCTS,
  RUNWAY_LOOKS,
} from '../data/catalog.ts';
import type { CartItem, Currency, Product, RunwayLook } from '../types.ts';

interface RunwaySectionProps {
  currency: Currency;
  requestedLookId?: string | null;
  onAddItems: (items: CartItem[], toastMessage: string) => void;
  onCustomizeLook: (look: RunwayLook, customSlotOverrides?: Record<number, string>) => void;
  onInspectProduct?: (product: Product) => void;
}

const TOTAL_LOOKS = RUNWAY_LOOKS.length;
const BODY_COUNT = TOTAL_LOOKS * 2;
const SPRING_K = 95;
const SPRING_C = 2 * Math.sqrt(SPRING_K);

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}

function wrapMod(n: number, m: number) {
  return ((n % m) + m) % m;
}

export function RunwaySection({
  currency,
  requestedLookId,
  onAddItems,
  onCustomizeLook,
  onInspectProduct,
}: RunwaySectionProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const cursorRef = useRef<HTMLSpanElement>(null);
  const bodyRefs = useRef<(HTMLDivElement | null)[]>([]);
  const listRef = useRef<HTMLUListElement>(null);
  const cardRefs = useRef<Record<string, HTMLLIElement | null>>({});

  const [activeIndex, setActiveIndex] = useState(0);
  const [isStill, setIsStill] = useState(false);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isEngaged, setIsEngaged] = useState(false);
  const [isZoomed, setIsZoomed] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [panelHover, setPanelHover] = useState(false);
  const [sweepKey, setSweepKey] = useState(0);
  const [hotSlot, setHotSlot] = useState<number | null>(null);
  const [hasFinePointer, setHasFinePointer] = useState(false);

  // Custom selection overrides inside Runway:
  // `${lookId}:${slot}` -> swapped productId
  const [slotProductOverrides, setSlotProductOverrides] = useState<Record<string, string>>({});
  const [activeColorCoord, setActiveColorCoord] = useState<string>('');
  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>({});
  const [selectedFinishes, setSelectedFinishes] = useState<Record<string, string>>({});
  const [customMonograms, setCustomMonograms] = useState<Record<string, string>>({});
  const [touchedCards, setTouchedCards] = useState<Record<string, boolean>>({});
  const [openPickers, setOpenPickers] = useState<Record<string, boolean>>({});
  const [loadingCards, setLoadingCards] = useState<Record<string, boolean>>({});
  const [addedCards, setAddedCards] = useState<Record<string, boolean>>({});
  const [bundleMsg, setBundleMsg] = useState<string>('');
  const [bundleLoading, setBundleLoading] = useState(false);

  const animRef = useRef({
    target: 0,
    cur: -1.15,
    vel: 0,
    lastTime: 0,
    rafId: 0,
    stageW: 900,
    stageH: 560,
    modelH: 480,
    isMobile: false,
    dragging: false,
    dragMoved: false,
    dragStartX: 0,
    dragStartY: 0,
    dragStartTarget: 0,
    samples: [] as { x: number; t: number }[],
    suppressClickUntil: 0,
    wheelAcc: 0,
    wheelLockUntil: 0,
    visible: true,
  });

  const cursorStateRef = useRef({
    tx: 0,
    ty: 0,
    x: 0,
    y: 0,
    on: false,
    view: false,
    link: false,
    rafId: 0,
  });

  const activeLook = RUNWAY_LOOKS[activeIndex];

  const activeLookProducts = useMemo(() => {
    return activeLook.pins
      .map((pin) => {
        const overrideId = slotProductOverrides[`${activeLook.id}:${pin.slot}`];
        const product = PRODUCT_MAP[overrideId || pin.productId] || PRODUCT_MAP[pin.productId];
        return {
          slot: pin.slot,
          product,
          pin,
          isSwapped: Boolean(overrideId && overrideId !== pin.productId),
        };
      })
      .filter(
        (entry): entry is { slot: 1 | 2 | 3; product: Product; pin: typeof entry.pin; isSwapped: boolean } =>
          Boolean(entry.product)
      );
  }, [activeLook, slotProductOverrides]);

  const lookTotals = useMemo(() => {
    const subtotalPkr = activeLookProducts.reduce((sum, e) => sum + e.product.pkr, 0);
    const subtotalUsd = activeLookProducts.reduce((sum, e) => sum + e.product.usd, 0);
    const discPct = activeLook.bundleDiscountPercent;
    const bundlePkr = Math.round(subtotalPkr * (1 - discPct / 100));
    const bundleUsd = Math.round(subtotalUsd * (1 - discPct / 100));
    return { subtotalPkr, subtotalUsd, bundlePkr, bundleUsd };
  }, [activeLookProducts, activeLook.bundleDiscountPercent]);

  const allLookAdded = useMemo(() => {
    const inStock = activeLookProducts.filter((e) => !e.product.soldOut);
    return (
      inStock.length > 0 &&
      inStock.every((e) => addedCards[`${activeLook.id}:${e.slot}`])
    );
  }, [activeLookProducts, activeLook.id, addedCards]);

  const measure = useCallback(() => {
    const section = sectionRef.current;
    const stage = stageRef.current;
    if (!section || !stage) return;

    const isMobile = window.innerWidth < 750;
    const headerH = 76;
    const frameH = isMobile ? Math.round(window.innerHeight * 0.92) : Math.max(540, window.innerHeight - headerH);
    section.style.setProperty('--rw-frame-h', `${frameH}px`);

    const rect = stage.getBoundingClientRect();
    const W = Math.max(320, rect.width);
    const H = Math.max(360, rect.height);

    const fs = isMobile ? 1 : 1.08;
    const modelH = isMobile
      ? Math.max(220, Math.round(H - 52))
      : Math.max(240, Math.round((H - 52) / fs));

    stage.style.setProperty('--rw-model-h', `${modelH}px`);
    stage.style.setProperty('--rw-fs', `${fs}`);
    stage.style.setProperty('--rw-hx', isMobile ? '36%' : '50%');
    stage.style.setProperty('--rw-hy', isMobile ? '22px' : '32px');

    animRef.current.stageW = W;
    animRef.current.stageH = H;
    animRef.current.modelH = modelH;
    animRef.current.isMobile = isMobile;
  }, []);

  const renderAll = useCallback((stillNow: boolean) => {
    const st = animRef.current;
    const W = st.stageW;
    const H = st.stageH;
    const isMobile = st.isMobile;

    if (!isMobile) {
      const cx = 0.5 * W;
      const R = 0.62 * W;
      const P = 1.65 * W;
      const floor = H - 32;
      const horizon = 0.36 * H;
      const step = (2 * Math.PI) / BODY_COUNT;
      const fs = 1.08;

      for (let a = 0; a < BODY_COUNT; a++) {
        const el = bodyRefs.current[a];
        if (!el) continue;

        let phi = ((a - st.cur) * step) % (2 * Math.PI);
        if (phi > Math.PI) phi -= 2 * Math.PI;
        if (phi <= -Math.PI) phi += 2 * Math.PI;

        const z = R * (1 - Math.cos(phi));
        const persp = P / (P + z);
        const sl = Math.abs(phi) / step;
        const scale = persp * (1 + (fs - 1) * clamp(1 - sl, 0, 1));
        const x = cx + R * Math.sin(phi) * persp;
        const feet = horizon + (floor - horizon) * persp;
        const bottom = H - feet;
        const blur = sl <= 1 ? 1.8 * sl : Math.min(1.8 + (sl - 1) * 2, 6.2);
        let opacity = clamp((Math.cos(phi) + 0.55) / 0.3, 0, 1);

        if (stillNow && sl < 0.02) opacity = 0;

        const w = st.modelH * 0.5625;
        if (x + (w * scale) / 2 < -8 || x - (w * scale) / 2 > W + 8) opacity = 0;

        const zIndex = Math.round(scale * 1000);
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${(-bottom).toFixed(1)}px, 0) translateX(-50%) scale(${scale.toFixed(4)})`;
        el.style.opacity = opacity.toFixed(3);
        el.style.zIndex = String(zIndex);
        el.style.visibility = opacity < 0.01 ? 'hidden' : 'visible';
        el.style.pointerEvents = opacity < 0.5 ? 'none' : 'auto';
        const blurRounded = Math.round(blur * 10) / 10;
        el.style.filter = blurRounded > 0.05 ? `blur(${blurRounded}px)` : '';
      }
    } else {
      const ax = 0.36;
      const ay = 22;
      const sx = 0.32;
      const sy = 22;
      const sr = 0.76;

      for (let a = 0; a < BODY_COUNT; a++) {
        const el = bodyRefs.current[a];
        if (!el) continue;

        let k = wrapMod(a - st.cur, BODY_COUNT);
        if (k > BODY_COUNT / 2) k -= BODY_COUNT;

        const x = W * (ax + sx * k);
        const bottom = ay + sy * k;
        const scale = k >= 0 ? Math.pow(sr, k) : 1 + 0.14 * Math.abs(k);
        let opacity =
          k < 0
            ? Math.max(0, 1 - 1.05 * Math.abs(k))
            : k <= 3
              ? 1 - 0.14 * k
              : Math.max(0, 0.58 * (4 - k));
        const blur = k < 0 ? 4 * Math.min(Math.abs(k), 1) : Math.min(0.9 * k, 3.2);
        const zIndex = k < 0 ? 1100 : 1000 - Math.round(10 * k);

        if (stillNow && Math.abs(k) < 0.02) opacity = 0;
        if (k < -1.2 || k > 3.8) opacity = 0;

        el.style.transform = `translate3d(${x.toFixed(1)}px, ${(-bottom).toFixed(1)}px, 0) translateX(-50%) scale(${scale.toFixed(4)})`;
        el.style.opacity = opacity.toFixed(3);
        el.style.zIndex = String(zIndex);
        el.style.visibility = opacity < 0.01 ? 'hidden' : 'visible';
        el.style.pointerEvents = opacity < 0.5 ? 'none' : 'auto';
        const blurRounded = Math.round(blur * 10) / 10;
        el.style.filter = blurRounded > 0.05 ? `blur(${blurRounded}px)` : '';
      }
    }
  }, []);

  const kickLoop = useCallback(() => {
    const st = animRef.current;
    if (st.rafId || !st.visible) return;
    st.lastTime = 0;

    const tick = (now: number) => {
      st.rafId = 0;
      if (!st.visible || document.hidden) return;

      const dt = st.lastTime ? Math.min(0.034, (now - st.lastTime) / 1000) : 1 / 60;
      st.lastTime = now;

      const subSteps = 3;
      const h = dt / subSteps;
      for (let i = 0; i < subSteps; i++) {
        const acc = -SPRING_K * (st.cur - st.target) - SPRING_C * st.vel;
        st.vel += acc * h;
        st.cur += st.vel * h;
      }

      const settled =
        !st.dragging &&
        Math.abs(st.cur - st.target) <= 0.0006 &&
        Math.abs(st.vel) <= 0.0006;

      if (settled) {
        st.cur = st.target;
        st.vel = 0;
        setIsStill(true);
        renderAll(true);
      } else {
        setIsStill(false);
        renderAll(false);
        st.rafId = requestAnimationFrame(tick);
      }
    };

    st.rafId = requestAnimationFrame(tick);
  }, [renderAll]);

  const moveTo = useCallback(
    (nextTarget: number, silent = false) => {
      animRef.current.target = nextTarget;
      const nextIdx = wrapMod(Math.round(nextTarget), TOTAL_LOOKS);
      setIsStill(false);
      setIsZoomed(false);
      setHotSlot(null);
      setBundleMsg('');
      setActiveIndex(nextIdx);
      if (!silent) {
        setSweepKey((k) => k + 1);
      }
      kickLoop();
    },
    [kickLoop]
  );

  const holdRunway = useCallback(() => {
    setIsEngaged(true);
    setIsPlaying(false);
  }, []);

  const nextLook = useCallback(() => {
    moveTo(Math.round(animRef.current.target) + 1);
  }, [moveTo]);

  const prevLook = useCallback(() => {
    moveTo(Math.round(animRef.current.target) - 1);
  }, [moveTo]);

  const goLook = useCallback(
    (targetIdx: number) => {
      let delta = wrapMod(targetIdx - activeIndex, TOTAL_LOOKS);
      if (delta > TOTAL_LOOKS / 2) delta -= TOTAL_LOOKS;
      if (delta === 0) return;
      moveTo(Math.round(animRef.current.target) + delta);
    },
    [activeIndex, moveTo]
  );

  const userNextLook = useCallback(() => {
    holdRunway();
    nextLook();
  }, [holdRunway, nextLook]);

  const userPrevLook = useCallback(() => {
    holdRunway();
    prevLook();
  }, [holdRunway, prevLook]);

  const userGoLook = useCallback(
    (targetIdx: number) => {
      holdRunway();
      goLook(targetIdx);
    },
    [goLook, holdRunway]
  );

  useEffect(() => {
    if (!requestedLookId) return;
    const idx = RUNWAY_LOOKS.findIndex((l) => l.id === requestedLookId);
    if (idx >= 0) {
      holdRunway();
      goLook(idx);
    }
  }, [requestedLookId, goLook, holdRunway]);

  useEffect(() => {
    const fineQuery = window.matchMedia('(hover: hover) and (pointer: fine)');
    setHasFinePointer(fineQuery.matches);

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      animRef.current.cur = 0;
      setIsPlaying(false);
    }

    measure();
    renderAll(false);
    kickLoop();

    const ro = new ResizeObserver(() => {
      measure();
      renderAll(isStill);
    });
    if (stageRef.current) ro.observe(stageRef.current);

    const onResize = () => {
      measure();
      renderAll(isStill);
    };
    window.addEventListener('resize', onResize);

    const io = new IntersectionObserver(
      (entries) => {
        animRef.current.visible = entries[0]?.isIntersecting ?? true;
        if (animRef.current.visible) kickLoop();
      },
      { threshold: 0 }
    );
    if (sectionRef.current) io.observe(sectionRef.current);

    return () => {
      ro.disconnect();
      io.disconnect();
      window.removeEventListener('resize', onResize);
      if (animRef.current.rafId) cancelAnimationFrame(animRef.current.rafId);
    };
  }, [kickLoop, measure, renderAll]);

  useEffect(() => {
    if (!isPlaying || isEngaged || isZoomed || panelHover || isDragging) return;
    const timer = window.setTimeout(() => {
      if (!document.hidden) {
        nextLook();
      }
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [activeIndex, isPlaying, isEngaged, isZoomed, panelHover, isDragging, nextLook]);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    let sawUserScrollIntent = false;
    let runwayWasVisible = false;

    const hold = () => {
      holdRunway();
    };

    const markScrollIntent = () => {
      sawUserScrollIntent = true;
    };

    const onScroll = () => {
      if (!sawUserScrollIntent) return;
      hold();
    };

    const onKeyScroll = (event: KeyboardEvent) => {
      if (
        event.key === 'ArrowDown' ||
        event.key === 'ArrowUp' ||
        event.key === 'PageDown' ||
        event.key === 'PageUp' ||
        event.key === ' ' ||
        event.key === 'Home' ||
        event.key === 'End'
      ) {
        sawUserScrollIntent = true;
        hold();
      }
    };

    section.addEventListener('pointerdown', hold);
    section.addEventListener('touchstart', hold, { passive: true });
    section.addEventListener('wheel', hold, { passive: true });
    window.addEventListener('wheel', markScrollIntent, { passive: true });
    window.addEventListener('touchmove', markScrollIntent, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('keydown', onKeyScroll);

    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries[0]?.isIntersecting ?? false;
        if (visible) {
          runwayWasVisible = true;
          return;
        }
        if (runwayWasVisible && sawUserScrollIntent) {
          hold();
        }
      },
      { threshold: 0 }
    );
    io.observe(section);

    document.body.classList.add('has-rw-look-bar');

    return () => {
      section.removeEventListener('pointerdown', hold);
      section.removeEventListener('touchstart', hold);
      section.removeEventListener('wheel', hold);
      window.removeEventListener('wheel', markScrollIntent);
      window.removeEventListener('touchmove', markScrollIntent);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('keydown', onKeyScroll);
      io.disconnect();
      document.body.classList.remove('has-rw-look-bar');
    };
  }, [holdRunway]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isZoomed) {
        setIsZoomed(false);
        setHotSlot(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isZoomed]);

  const updateCursorDOM = useCallback(() => {
    const cur = cursorRef.current;
    const cs = cursorStateRef.current;
    if (!cur) return;
    cur.style.transform = `translate3d(${cs.x.toFixed(1)}px, ${cs.y.toFixed(1)}px, 0)`;
    cur.classList.toggle('is-on', cs.on);
    cur.classList.toggle('is-view', cs.view);
    cur.classList.toggle('is-link', cs.link);
  }, []);

  const kickCursor = useCallback(() => {
    const cs = cursorStateRef.current;
    if (cs.rafId) return;
    const loop = () => {
      cs.rafId = 0;
      const dx = cs.tx - cs.x;
      const dy = cs.ty - cs.y;
      cs.x += dx * 0.18;
      cs.y += dy * 0.18;
      updateCursorDOM();
      if (Math.abs(dx) > 0.25 || Math.abs(dy) > 0.25) {
        cs.rafId = requestAnimationFrame(loop);
      }
    };
    cs.rafId = requestAnimationFrame(loop);
  }, [updateCursorDOM]);

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if ((e.target as HTMLElement).closest('button[data-rw-pin]')) return;
    holdRunway();

    const st = animRef.current;
    st.dragging = false;
    st.dragMoved = false;
    st.dragStartX = e.clientX;
    st.dragStartY = e.clientY;
    st.dragStartTarget = st.target;
    st.samples = [{ x: e.clientX, t: performance.now() }];
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = animRef.current;
    const stage = stageRef.current;
    if (stage && hasFinePointer && e.pointerType === 'mouse') {
      const rect = stage.getBoundingClientRect();
      const cs = cursorStateRef.current;
      cs.tx = e.clientX - rect.left;
      cs.ty = e.clientY - rect.top;
      if (!cs.on) {
        cs.x = cs.tx;
        cs.y = cs.ty;
        cs.on = true;
      }
      const targetEl = e.target as HTMLElement;
      cs.view = Boolean(targetEl.closest('[data-rw-zoom]')) && !st.dragging;
      cs.link = Boolean(targetEl.closest('[data-rw-go], [data-rw-pin]')) && !st.dragging;
      updateCursorDOM();
      kickCursor();
    }

    if (st.samples.length === 0) return;
    if (e.pointerType === 'mouse' && (e.buttons & 1) === 0) {
      st.samples = [];
      st.dragging = false;
      setIsDragging(false);
      return;
    }

    const dx = e.clientX - st.dragStartX;
    const dy = e.clientY - st.dragStartY;

    if (!st.dragging) {
      if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) {
        st.samples = [];
        return;
      }
      if (Math.abs(dx) > 8 && Math.abs(dx) > 1.2 * Math.abs(dy)) {
        st.dragging = true;
        st.dragMoved = true;
        setIsDragging(true);
        setIsStill(false);
        try {
          stageRef.current?.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      } else {
        return;
      }
    }

    const unit = st.isMobile
      ? Math.max(90, st.stageW * 0.32 * 1.6)
      : Math.max(120, 0.3 * st.stageW);

    st.target = st.dragStartTarget - dx / unit;
    st.samples.push({ x: e.clientX, t: performance.now() });
    if (st.samples.length > 6) st.samples.shift();
    kickLoop();
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = animRef.current;
    if (!st.dragging) {
      st.samples = [];
      return;
    }

    st.dragging = false;
    setIsDragging(false);
    st.suppressClickUntil = performance.now() + 80;

    try {
      stageRef.current?.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }

    const dx = e.clientX - st.dragStartX;
    const first = st.samples[0] || { x: e.clientX, t: performance.now() };
    const last = st.samples[st.samples.length - 1] || first;
    const dt = Math.max(1, last.t - first.t);
    const vx = (last.x - first.x) / dt;
    st.samples = [];

    const unit = st.isMobile
      ? Math.max(90, st.stageW * 0.32 * 1.6)
      : Math.max(120, 0.3 * st.stageW);
    const from = Math.round(st.dragStartTarget);

    if (st.isMobile) {
      if (Math.abs(dx) > 30 || Math.abs(vx) > 0.3) {
        moveTo(from + (dx > 0 ? -1 : 1));
      } else {
        moveTo(from);
      }
    } else {
      let nextIdx = Math.round(st.target - (vx * 160) / unit);
      if (nextIdx === from && Math.abs(vx) > 0.3) {
        nextIdx = from + (vx > 0 ? -1 : 1);
      }
      nextIdx = clamp(nextIdx, from - 2, from + 2);
      moveTo(nextIdx);
    }
  };

  const handleStageWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    holdRunway();
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    const now = performance.now();
    const st = animRef.current;
    if (now < st.wheelLockUntil) return;
    st.wheelAcc += e.deltaX;
    if (Math.abs(st.wheelAcc) > 45) {
      if (st.wheelAcc > 0) nextLook();
      else prevLook();
      st.wheelAcc = 0;
      st.wheelLockUntil = now + 520;
    }
  };

  const handlePinFocus = (slot: number) => {
    setIsEngaged(true);
    setIsPlaying(false);
    setHotSlot(slot);
    const cardEl = cardRefs.current[`${activeLook.id}:${slot}`];
    if (cardEl) {
      cardEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };

  const confirmSingleAdd = (slot: number, product: Product) => {
    if (product.soldOut) return;
    const key = `${activeLook.id}:${slot}`;
    const chosenOption = selectedOptions[key] || product.options[0];
    const chosenFinish = selectedFinishes[key] || product.finishes[0];
    const monogram = (customMonograms[key] || '').trim().toUpperCase();

    setIsEngaged(true);
    setIsPlaying(false);
    setLoadingCards((prev) => ({ ...prev, [key]: true }));

    window.setTimeout(() => {
      onAddItems(
        [
          {
            cartKey: `${product.id}::${chosenOption}::${chosenFinish}::${monogram}`,
            productId: product.id,
            name: product.name,
            category: product.category,
            image: product.image,
            option: chosenOption,
            finish: chosenFinish,
            monogram: monogram || undefined,
            quantity: 1,
            unitPkr: product.pkr,
            unitUsd: product.usd,
          },
        ],
        `${product.name} (${chosenOption}) added to bag`
      );
      setLoadingCards((prev) => ({ ...prev, [key]: false }));
      setAddedCards((prev) => ({ ...prev, [key]: true }));
      setOpenPickers((prev) => ({ ...prev, [key]: false }));
      setTouchedCards((prev) => ({ ...prev, [key]: true }));
      setBundleMsg('');
    }, 280);
  };

  const handleAddFullLook = () => {
    if (allLookAdded || bundleLoading) return;
    setIsEngaged(true);
    setIsPlaying(false);
    setBundleMsg('');

    const pending = activeLookProducts.filter((e) => {
      if (e.product.soldOut) return false;
      const key = `${activeLook.id}:${e.slot}`;
      return !addedCards[key] && !touchedCards[key];
    });

    if (pending.length > 0) {
      const nextPickers = { ...openPickers };
      for (const e of pending) {
        nextPickers[`${activeLook.id}:${e.slot}`] = true;
      }
      setOpenPickers(nextPickers);
      setBundleMsg(
        `Confirm custom selections for: ${pending.map((p) => p.product.name).join(', ')}`
      );
      const firstEl = cardRefs.current[`${activeLook.id}:${pending[0].slot}`];
      firstEl?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      return;
    }

    const toAdd = activeLookProducts.filter(
      (e) => !e.product.soldOut && !addedCards[`${activeLook.id}:${e.slot}`]
    );
    if (toAdd.length === 0) return;

    setBundleLoading(true);
    window.setTimeout(() => {
      const items: CartItem[] = toAdd.map((e) => {
        const key = `${activeLook.id}:${e.slot}`;
        const opt = selectedOptions[key] || e.product.options[0];
        const fin = selectedFinishes[key] || e.product.finishes[0];
        const mono = (customMonograms[key] || '').trim().toUpperCase();
        return {
          cartKey: `${e.product.id}::${opt}::${fin}::${mono}::${activeLook.id}`,
          productId: e.product.id,
          name: e.product.name,
          category: e.product.category,
          image: e.product.image,
          option: opt,
          finish: fin,
          monogram: mono || undefined,
          quantity: 1,
          unitPkr: e.product.pkr,
          unitUsd: e.product.usd,
          bundleGroupId: activeLook.id,
          bundleGroupTitle: `${activeLook.name} Custom Runway Look`,
          discountPercent: activeLook.bundleDiscountPercent,
        };
      });

      onAddItems(items, `${activeLook.name} ensemble (10% off) added to bag`);
      const nextAdded = { ...addedCards };
      const nextOpen = { ...openPickers };
      for (const e of toAdd) {
        const key = `${activeLook.id}:${e.slot}`;
        nextAdded[key] = true;
        nextOpen[key] = false;
      }
      setAddedCards(nextAdded);
      setOpenPickers(nextOpen);
      setBundleLoading(false);
    }, 340);
  };

  const openLightBox = () => {
    if (performance.now() < animRef.current.suppressClickUntil) return;
    setIsEngaged(true);
    setIsPlaying(false);
    setHotSlot(null);
    setIsZoomed(true);
  };

  const handleOpenInCustomStudio = () => {
    const overrides: Record<number, string> = {};
    for (const e of activeLookProducts) {
      overrides[e.slot] = e.product.id;
    }
    onCustomizeLook(activeLook, overrides);
  };

  const getSwappedBagForLook = useCallback(
    (look: RunwayLook): Product | null => {
      const slot1Pin = look.pins.find((p) => p.slot === 1);
      if (!slot1Pin) return null;
      const overrideId = slotProductOverrides[`${look.id}:1`];
      if (!overrideId || overrideId === slot1Pin.productId) return null;
      return PRODUCT_MAP[overrideId] || null;
    },
    [slotProductOverrides]
  );

  const activeSwappedBag = getSwappedBagForLook(activeLook);

  const applyColorwayCoordinate = (finishName: string) => {
    const coord = FINISH_COORDINATES[finishName];
    if (!coord) return;
    const targetIdx = RUNWAY_LOOKS.findIndex((l) => l.id === coord.lookId);
    const targetLook = targetIdx >= 0 ? RUNWAY_LOOKS[targetIdx] : activeLook;
    setActiveColorCoord(finishName);
    setIsEngaged(true);
    setIsPlaying(false);
    setBundleMsg('');

    setSlotProductOverrides((prev) => ({
      ...prev,
      [`${targetLook.id}:1`]: coord.bagId,
      [`${targetLook.id}:2`]: coord.walletId,
      [`${targetLook.id}:3`]: coord.accessoryId,
    }));
    setSelectedFinishes((prev) => ({
      ...prev,
      [`${targetLook.id}:1`]: finishName,
      [`${targetLook.id}:2`]: finishName,
      [`${targetLook.id}:3`]: finishName,
    }));
    setTouchedCards((prev) => ({
      ...prev,
      [`${targetLook.id}:1`]: true,
      [`${targetLook.id}:2`]: true,
      [`${targetLook.id}:3`]: true,
    }));

    if (targetIdx >= 0 && targetIdx !== activeIndex) {
      goLook(targetIdx);
    }
  };

  const renderBagOverlay = (look: RunwayLook, swappedBag: Product | null) => {
    if (!swappedBag) return null;
    const { left, top, widthPct, rotateDeg } = look.bagAnchor;
    return (
      <>
        <span
          className="rw__bag-mask"
          aria-hidden="true"
          style={{
            left: `${left}%`,
            top: `${top}%`,
            width: `${Math.round(widthPct * 1.28)}%`,
            height: `${Math.round(widthPct * 0.92)}%`,
          }}
        />
        <span
          key={swappedBag.id}
          className="rw__bag-overlay"
          aria-hidden="true"
          style={{
            left: `${left}%`,
            top: `${top}%`,
            width: `${widthPct}%`,
            transform: `translate(-50%, -50%) rotate(${rotateDeg || 0}deg)`,
          }}
        >
          <img
            src={getProductCutoutSrc(swappedBag)}
            alt={swappedBag.name}
            draggable={false}
            loading="lazy"
            decoding="async"
          />
        </span>
      </>
    );
  };

  return (
    <section
      id="runway"
      ref={sectionRef}
      className={`rw-section rw ${isStill ? 'rw--still' : ''} ${isZoomed ? 'rw--zoom' : ''} ${
        isDragging ? 'is-dragging' : ''
      } ${hasFinePointer ? 'rw--cursor' : ''}`}
      aria-label="Try the Look — HA Leather Craft Runway"
    >
      <div className="rw__sticky">
        <div className="rw__grid">
          {/* LEFT: 3D Runway Stage */}
          <div className="rw__left">
            <div className="rw__head">
              <div className="flex flex-col gap-1.5">
                <h2 className="font-display text-[36px] leading-[1.02] tracking-[-0.02em] text-[#151413] sm:text-[46px]">
                  Try the Look.
                </h2>
                <p className="max-w-[50ch] text-[12px] leading-relaxed text-[#66625c]">
                  Drag the 3D runway, inspect pins in full view, or swap pieces and customize hide
                  tones &amp; monograms directly in the styling panel.
                </p>
              </div>
              <span className="sr-only" aria-live="polite">
                Look {activeLook.numberLabel}: {activeLook.name}
              </span>
            </div>

            <div
              ref={stageRef}
              tabIndex={0}
              role="region"
              aria-roledescription="carousel"
              aria-label="Try the Look — use arrow keys or drag to turn the runway"
              className={`rw__stage ${sweepKey > 0 ? 'is-sweep' : ''}`}
              onPointerDown={handleStagePointerDown}
              onPointerMove={handleStagePointerMove}
              onPointerUp={handleStagePointerUp}
              onPointerCancel={handleStagePointerUp}
              onPointerLeave={() => {
                cursorStateRef.current.on = false;
                cursorStateRef.current.view = false;
                cursorStateRef.current.link = false;
                updateCursorDOM();
              }}
              onWheel={handleStageWheel}
              onKeyDown={(e) => {
                if (e.key === 'ArrowRight') {
                  e.preventDefault();
                  userNextLook();
                } else if (e.key === 'ArrowLeft') {
                  e.preventDefault();
                  userPrevLook();
                }
              }}
            >
              <div className="rw__actors" aria-hidden="true">
                {Array.from({ length: BODY_COUNT }).map((_, bodyIdx) => {
                  const look = RUNWAY_LOOKS[bodyIdx % TOTAL_LOOKS];
                  const swappedBag = getSwappedBagForLook(look);
                  return (
                    <div
                      key={bodyIdx}
                      ref={(el) => {
                        bodyRefs.current[bodyIdx] = el;
                      }}
                      className="rw__model"
                    >
                      <span className="rw__shadow" />
                      <div className="rw__figure">
                        <div className="rw__art">
                          <img
                            src={look.modelImage}
                            alt={look.name}
                            draggable={false}
                            loading="lazy"
                            decoding="async"
                            className="rw__base-model"
                          />
                          {renderBagOverlay(look, swappedBag)}
                          <button
                            type="button"
                            data-rw-go={bodyIdx}
                            tabIndex={-1}
                            aria-label={`Select ${look.name}`}
                            className="rw__hit"
                            onClick={() => {
                              if (performance.now() < animRef.current.suppressClickUntil) return;
                              let k = wrapMod(bodyIdx - Math.round(animRef.current.target), BODY_COUNT);
                              if (k > BODY_COUNT / 2) k -= BODY_COUNT;
                              holdRunway();
                              if (k === 0) {
                                openLightBox();
                              } else {
                                moveTo(Math.round(animRef.current.target) + k);
                              }
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="rw__heroes">
                {RUNWAY_LOOKS.map((look, idx) => {
                  const isActive = idx === activeIndex;
                  const swappedBag = getSwappedBagForLook(look);
                  return (
                    <div
                      key={look.id}
                      className={`rw__hero ${isActive ? 'is-on' : ''}`}
                      aria-hidden={!isActive}
                    >
                      <span className="rw__shadow" />
                      <div className="rw__figure">
                        <div className="rw__art">
                          <img
                            src={look.modelImage}
                            alt={look.name}
                            draggable={false}
                            loading="lazy"
                            decoding="async"
                            className="rw__base-model"
                          />
                          {renderBagOverlay(look, swappedBag)}
                          <button
                            type="button"
                            data-rw-zoom
                            tabIndex={isActive ? 0 : -1}
                            aria-label={`View look: ${look.name}`}
                            className="rw__zoom"
                            onClick={openLightBox}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {activeSwappedBag && (
                <div className="pointer-events-auto absolute top-3 left-1/2 z-[1600] flex -translate-x-1/2 items-center gap-2 border border-[#dedad2] bg-white/95 px-3 py-1.5 text-[11px] shadow-xs backdrop-blur-xs">
                  <span className="font-medium text-[#151413]">
                    Model wearing: <strong className="text-[#2a110e]">{activeSwappedBag.name}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setSlotProductOverrides((prev) => {
                        const next = { ...prev };
                        delete next[`${activeLook.id}:1`];
                        return next;
                      })
                    }
                    className="inline-flex items-center gap-1 border-l border-[#e8e4dc] pl-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#66625c] hover:text-[#151413]"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Reset</span>
                  </button>
                </div>
              )}

              <span key={sweepKey} className="rw__sweep" />

              {hasFinePointer && (
                <span ref={cursorRef} className="rw__cursor" aria-hidden="true">
                  <span className="rw__cursor-in">
                    <span className="rw__cursor-label rw__cursor-drag">Drag</span>
                    <span className="rw__cursor-label rw__cursor-view">View</span>
                  </span>
                </span>
              )}

              <span className="rw__walk" aria-hidden="true">
                <span
                  className="rw__walk-line"
                  style={{ transform: `scaleX(${(activeIndex + 1) / TOTAL_LOOKS})` }}
                />
              </span>
            </div>

            <div className="rw__controls">
              <button
                type="button"
                className="rw__icon"
                onClick={userPrevLook}
                aria-label="Previous look"
              >
                <svg width="24" height="14" viewBox="0 0 26 14" fill="none">
                  <path
                    d="M25 7H1M7 1L1 7l6 6"
                    stroke="currentColor"
                    strokeWidth="1.3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>

              <div className="rw__ticks">
                {RUNWAY_LOOKS.map((look, idx) => {
                  const isCurrent = idx === activeIndex;
                  const isPast = idx < activeIndex;
                  const shouldRun =
                    isCurrent && isPlaying && !isEngaged && !isZoomed && !panelHover && !isDragging;

                  return (
                    <button
                      key={`${look.id}-${shouldRun ? 'run' : 'idle'}-${activeIndex}`}
                      type="button"
                      className={`rw__tick ${isPast ? 'is-past' : ''} ${shouldRun ? 'is-run' : ''}`}
                      aria-current={isCurrent ? 'true' : 'false'}
                      aria-label={`Look ${look.numberLabel}: ${look.name}`}
                      onClick={() => userGoLook(idx)}
                    >
                      <span className="rw__tick-bar" />
                      <span className="rw__tick-label">
                        {look.numberLabel}
                        <span className="rw__tick-name">&nbsp;&nbsp;{look.name}</span>
                      </span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                className="rw__icon"
                aria-pressed={isPlaying}
                aria-label={isPlaying ? 'Pause runway autoplay' : 'Play runway autoplay'}
                onClick={() => {
                  if (!isPlaying) setIsEngaged(false);
                  setIsPlaying((p) => !p);
                }}
              >
                {isPlaying && !isEngaged ? (
                  <Pause className="h-3.5 w-3.5 fill-current" />
                ) : (
                  <Play className="h-3.5 w-3.5 fill-current" />
                )}
              </button>

              <button
                type="button"
                className="rw__icon"
                onClick={userNextLook}
                aria-label="Next look"
              >
                <svg width="24" height="14" viewBox="0 0 26 14" fill="none">
                  <path
                    d="M1 7h24M19 1l6 6-6 6"
                    stroke="currentColor"
                    strokeWidth="1.3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            </div>

            {/* View Look Lightbox */}
            <div
              className="rw__lb"
              role="dialog"
              aria-modal="false"
              aria-label={`View look: ${activeLook.name}`}
              aria-hidden={!isZoomed}
            >
              <div className="absolute top-0 left-0 right-0 z-10 flex items-start justify-between gap-4 px-6 pt-6 lg:px-12 lg:pt-8">
                <div>
                  <p className="font-mono-tabular text-[10px] uppercase tracking-[0.22em] text-[#66625c]">
                    Look {activeLook.numberLabel}
                  </p>
                  <p className="mt-1 font-display text-[26px] leading-none text-[#151413]">
                    {activeLook.name}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Close look view"
                  onClick={() => {
                    setIsZoomed(false);
                    setHotSlot(null);
                  }}
                  className="grid h-12 w-12 place-items-center rounded-full border border-[#151413]/25 bg-white/80 text-[#151413] backdrop-blur-md transition-transform duration-300 hover:rotate-90 hover:border-[#151413]"
                >
                  <X className="h-4 w-4 stroke-[1.5]" />
                </button>
              </div>

              <div
                className="rw__lb-stage"
                onClick={(e) => {
                  if (e.target === e.currentTarget) {
                    setIsZoomed(false);
                    setHotSlot(null);
                  }
                }}
              >
                {isZoomed && (
                  <div className="rw__lb-model">
                    <span className="rw__shadow" />
                    <img
                      src={activeLook.modelImage}
                      alt={activeLook.name}
                      loading="lazy"
                      decoding="async"
                      className="rw__base-model"
                    />
                    {renderBagOverlay(activeLook, activeSwappedBag)}
                    <div className="rw__pins">
                      {activeLookProducts.map(({ slot, product, pin }) => (
                        <button
                          key={`${product.id}-${slot}`}
                          type="button"
                          data-rw-pin={slot}
                          data-tip={product.name}
                          aria-label={`${slot}: ${product.name}`}
                          className={`rw__pin ${hotSlot === slot ? 'is-hot' : ''}`}
                          style={{ left: `${pin.left}%`, top: `${pin.top}%` }}
                          onClick={(e) => {
                            e.stopPropagation();
                            handlePinFocus(slot);
                            onInspectProduct?.(product);
                          }}
                        >
                          <span className="rw__pin-dot">{slot}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <p className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 text-[10px] uppercase tracking-[0.22em] text-[#66625c]">
                Tap a numbered pin to view the piece
              </p>
            </div>
          </div>

          {/* RIGHT: In This Look Panel + Inline Custom Selection Options */}
          <aside
            className="rw__panel"
            onPointerEnter={(e) => {
              if (e.pointerType === 'mouse') setPanelHover(true);
            }}
            onPointerLeave={() => setPanelHover(false)}
          >
            <div className="rw__panel-inner">
              <div className="flex items-baseline justify-between gap-3 px-7 pt-5 pb-2">
                <div>
                  <h3 className="font-display text-[22px] leading-none text-[#151413]">
                    In this look
                  </h3>
                  <p className="mt-1 text-[11px] text-[#66625c]">
                    {activeLook.numberLabel} · {activeLook.name}
                  </p>
                </div>
                <span className="font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#66625c]">
                  {activeLookProducts.length} pieces
                </span>
              </div>

              {/* Colorway Coordination Selector */}
              <div className="border-y border-[#efeae2] bg-[#faf8f5] px-7 py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#66625c]">
                    Coordinate Hide Color
                  </span>
                  {activeColorCoord && (
                    <span className="text-[10px] font-medium text-[#2a110e]">
                      {activeColorCoord}
                    </span>
                  )}
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {LEATHER_FINISHES.map((fin) => {
                    const selected = activeColorCoord === fin.name;
                    return (
                      <button
                        key={fin.name}
                        type="button"
                        onClick={() => applyColorwayCoordinate(fin.name)}
                        title={`Coordinate runway look with ${fin.name} pieces`}
                        className={`inline-flex items-center gap-1.5 border px-2 py-1 text-[10px] font-medium transition-colors ${
                          selected
                            ? 'border-[#151413] bg-[#151413] text-white'
                            : 'border-[#d4cfc7] bg-white text-[#151413] hover:border-[#151413]'
                        }`}
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-full border border-black/20"
                          style={{ backgroundColor: fin.hex }}
                        />
                        <span>{fin.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <ul ref={listRef} className="rw__items">
                {activeLookProducts.map(({ slot, product, isSwapped }, rowIndex) => {
                  const key = `${activeLook.id}:${slot}`;
                  const isHot = hotSlot === slot;
                  const isPicking = Boolean(openPickers[key]);
                  const isLoading = Boolean(loadingCards[key]);
                  const isAdded = Boolean(addedCards[key]);
                  const chosenOpt = selectedOptions[key] || product.options[0];
                  const chosenFinish = selectedFinishes[key] || product.finishes[0];
                  const monogramVal = customMonograms[key] || '';
                  const isTouched = Boolean(touchedCards[key]);

                  // Slot 1 always includes all Carry Bags & Evening Clutches so shoppers can live try-on any bag onto the model
                  const swapOptions =
                    slot === 1
                      ? PRODUCTS.filter(
                          (p) => p.customSlot === 'bag' || p.category === 'Clutches'
                        )
                      : PRODUCTS.filter((p) => p.customSlot === product.customSlot);

                  return (
                    <li
                      key={`${activeLook.id}-${slot}`}
                      ref={(el) => {
                        cardRefs.current[key] = el;
                      }}
                      style={{ animationDelay: `${rowIndex * 80 + 80}ms` }}
                      className={`rw__item ${isHot ? 'is-hot' : ''}`}
                      onMouseEnter={() => {
                        if (isZoomed) setHotSlot(slot);
                      }}
                      onMouseLeave={() => {
                        if (isZoomed && hotSlot === slot) setHotSlot(null);
                      }}
                    >
                      <div className="grid grid-cols-[80px_minmax(0,1fr)_44px] items-center gap-4">
                        <button
                          type="button"
                          onClick={() => onInspectProduct?.(product)}
                          aria-label={`Inspect photos of ${product.name}`}
                          className="relative aspect-[4/5] overflow-hidden border border-[#ece8df] bg-white text-left"
                        >
                          <img
                            src={product.image}
                            alt={product.seoTitle || product.name}
                            referrerPolicy="no-referrer"
                            loading="lazy"
                            decoding="async"
                            className="h-full w-full object-contain p-1.5 mix-blend-multiply transition-transform duration-700 hover:scale-105"
                          />
                          <span
                            className={`absolute top-1.5 right-1.5 grid h-5 w-5 place-items-center rounded-full text-[10px] font-semibold transition-all duration-300 ${
                              isHot
                                ? 'scale-110 bg-[#151413] text-white'
                                : 'bg-white/90 text-[#151413]'
                            }`}
                          >
                            {slot}
                          </span>
                        </button>

                        <div className="flex min-w-0 flex-col gap-1">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-[10px] uppercase tracking-[0.14em] text-[#66625c]">
                              {product.category}
                              {isSwapped ? ' · Custom Swap' : ''}
                            </span>
                            {product.soldOut && (
                              <span className="shrink-0 bg-[#7a1e1e] px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.12em] text-white">
                                Sold Out
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => onInspectProduct?.(product)}
                            className="text-left text-[13px] font-medium leading-snug text-[#151413] hover:underline hover:underline-offset-4"
                          >
                            {product.name}
                          </button>
                          <span className="font-mono-tabular text-[12px] text-[#151413]">
                            {formatMoney(product.pkr, currency, product.usd)}
                            {isTouched && (
                              <span className="ml-1.5 font-sans text-[11px] text-[#66625c]">
                                · {chosenOpt}
                                {monogramVal ? ` · ${monogramVal}` : ''}
                              </span>
                            )}
                          </span>
                        </div>

                        <button
                          type="button"
                          aria-expanded={isPicking}
                          aria-label={
                            isAdded
                              ? `Added ${product.name}`
                              : `Customize options for ${product.name}`
                          }
                          onClick={() => {
                            if (isAdded) return;
                            if (isPicking) {
                              setOpenPickers((prev) => ({ ...prev, [key]: false }));
                            } else {
                              setOpenPickers((prev) => ({ ...prev, [key]: true }));
                              setIsEngaged(true);
                              setIsPlaying(false);
                            }
                          }}
                          className={`grid h-11 w-11 place-items-center self-end transition-transform duration-300 ${
                            isAdded
                              ? 'text-[#2a110e]'
                              : 'text-[#151413] hover:bg-[#f4f1ec]'
                          }`}
                        >
                          {isLoading ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : isAdded ? (
                            <Check className="h-4 w-4 stroke-[2]" />
                          ) : (
                            <Plus
                              className={`h-4 w-4 stroke-[1.5] transition-transform duration-300 ${
                                isPicking ? 'rotate-45' : ''
                              }`}
                            />
                          )}
                        </button>
                      </div>

                      {/* Inline Custom Selection Options inside Runway */}
                      {isPicking && !isAdded && (
                        <div className="mt-4 flex flex-col gap-3 border-t border-[#e8e4dc] pt-3">
                          {/* Custom Swap Piece Dropdown */}
                          <div>
                            <label
                              htmlFor={`rw-swap-${key}`}
                              className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-[#66625c]"
                            >
                              Swap Piece in Runway Look
                            </label>
                            <select
                              id={`rw-swap-${key}`}
                              value={product.id}
                              onChange={(e) => {
                                const newProdId = e.target.value;
                                const newProd = PRODUCT_MAP[newProdId];
                                setSlotProductOverrides((prev) => ({
                                  ...prev,
                                  [key]: newProdId,
                                }));
                                if (newProd) {
                                  setSelectedOptions((prev) => ({
                                    ...prev,
                                    [key]: newProd.options[0],
                                  }));
                                  setSelectedFinishes((prev) => ({
                                    ...prev,
                                    [key]: newProd.finishes[0],
                                  }));
                                }
                                setTouchedCards((prev) => ({ ...prev, [key]: true }));
                                setIsEngaged(true);
                                setIsPlaying(false);
                                setBundleMsg('');
                              }}
                              className="mt-1.5 h-9 w-full border border-[#d4cfc7] bg-[#faf8f5] px-2.5 text-[12px] text-[#151413]"
                            >
                              {swapOptions.map((optProd) => (
                                <option key={optProd.id} value={optProd.id}>
                                  {optProd.name} — {formatMoney(optProd.pkr, currency, optProd.usd)}
                                  {optProd.soldOut ? ' (Sold Out)' : ''}
                                </option>
                              ))}
                            </select>
                          </div>

                          {/* Edition / Format */}
                          <div>
                            <span className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-[#66625c]">
                              {product.optionLabel}
                            </span>
                            <div className="mt-1.5 flex flex-wrap gap-1.5">
                              {product.options.map((opt) => (
                                <button
                                  key={opt}
                                  type="button"
                                  onClick={() => {
                                    setSelectedOptions((prev) => ({ ...prev, [key]: opt }));
                                    setTouchedCards((prev) => ({ ...prev, [key]: true }));
                                    setIsEngaged(true);
                                    setIsPlaying(false);
                                    setBundleMsg('');
                                  }}
                                  className={`min-h-[32px] rounded-full border px-3 text-[11px] font-medium transition-colors ${
                                    chosenOpt === opt
                                      ? 'border-[#151413] bg-[#151413] text-white'
                                      : 'border-[#d4cfc7] bg-white text-[#151413] hover:border-[#151413]'
                                  }`}
                                >
                                  {opt}
                                </button>
                              ))}
                            </div>
                          </div>

                          {/* Custom Hide Finish */}
                          <div>
                            <span className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-[#66625c]">
                              Hide Tone
                            </span>
                            <div className="mt-1.5 flex flex-wrap gap-1.5">
                              {product.finishes.map((fin) => (
                                <button
                                  key={fin}
                                  type="button"
                                  onClick={() => {
                                    setSelectedFinishes((prev) => ({ ...prev, [key]: fin }));
                                    setTouchedCards((prev) => ({ ...prev, [key]: true }));
                                    setIsEngaged(true);
                                    setIsPlaying(false);
                                  }}
                                  className={`min-h-[30px] rounded-full border px-2.5 text-[10px] font-medium transition-colors ${
                                    chosenFinish === fin
                                      ? 'border-[#2a110e] bg-[#2a110e] text-white'
                                      : 'border-[#d4cfc7] bg-white text-[#66625c] hover:border-[#151413]'
                                  }`}
                                >
                                  {fin}
                                </button>
                              ))}
                            </div>
                          </div>

                          {/* Custom Monogram */}
                          {product.supportsMonogram && (
                            <div className="flex items-center gap-3">
                              <label
                                htmlFor={`rw-mono-${key}`}
                                className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#66625c]"
                              >
                                Monogram
                              </label>
                              <input
                                id={`rw-mono-${key}`}
                                type="text"
                                maxLength={6}
                                value={monogramVal}
                                onChange={(e) => {
                                  setCustomMonograms((prev) => ({
                                    ...prev,
                                    [key]: e.target.value.toUpperCase(),
                                  }));
                                  setTouchedCards((prev) => ({ ...prev, [key]: true }));
                                  setIsEngaged(true);
                                  setIsPlaying(false);
                                }}
                                placeholder="e.g. H.A"
                                className="h-8 w-28 border border-[#d4cfc7] bg-[#faf8f5] px-2.5 font-display text-[13px] tracking-[0.14em]"
                              />
                            </div>
                          )}

                          <button
                            type="button"
                            disabled={Boolean(product.soldOut)}
                            onClick={() => confirmSingleAdd(slot, product)}
                            data-add-to-bag=""
                            className="min-h-[40px] w-full bg-[#151413] px-4 text-[11px] font-medium tracking-[0.04em] text-white transition-colors hover:bg-[#2a110e] disabled:cursor-not-allowed disabled:bg-[#e8e4dc] disabled:text-[#66625c]"
                          >
                            {product.soldOut
                              ? 'Sold Out — Swap Piece Above to Order'
                              : `Add ${product.name} — ${formatMoney(product.pkr, currency, product.usd)}`}
                          </button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>

              <div className="border-t border-[#dedad2] bg-white px-7 pt-4 pb-5">
                {bundleMsg && (
                  <p role="status" className="mb-3 text-[11px] leading-snug text-[#2a110e]">
                    {bundleMsg}
                  </p>
                )}

                <div className="mb-3 flex items-end justify-between gap-3">
                  <div>
                    <p className="text-[13px] font-medium text-[#151413]">Complete the look</p>
                    <p className="text-[11px] text-[#66625c]">
                      Bundle all {activeLookProducts.length} pieces &amp; save{' '}
                      {activeLook.bundleDiscountPercent}%
                    </p>
                  </div>
                  <div className="flex items-baseline gap-2 font-mono-tabular">
                    <s className="text-[11px] text-[#66625c]">
                      {formatMoney(lookTotals.subtotalPkr, currency, lookTotals.subtotalUsd)}
                    </s>
                    <strong className="text-[16px] font-semibold text-[#151413]">
                      {formatMoney(lookTotals.bundlePkr, currency, lookTotals.bundleUsd)}
                    </strong>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={bundleLoading || allLookAdded}
                  onClick={handleAddFullLook}
                  data-add-to-bag=""
                  data-rw-bundle-cta=""
                  className="group flex min-h-[48px] w-full items-center justify-center gap-2.5 bg-[#151413] px-5 text-[12px] font-medium tracking-[0.04em] text-white transition-all hover:bg-[#2a110e] disabled:opacity-75"
                >
                  {bundleLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : allLookAdded ? (
                    <>
                      <Check className="h-4 w-4" />
                      <span>Full look in your bag</span>
                    </>
                  ) : (
                    <>
                      <span>Add full look to bag</span>
                      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleOpenInCustomStudio}
                  className="mt-2.5 flex min-h-[40px] w-full items-center justify-center gap-2 border border-[#dedad2] bg-[#faf8f5] px-4 text-[11px] font-medium tracking-[0.04em] text-[#151413] transition-colors hover:border-[#151413]"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>Open Full Custom Look Studio</span>
                </button>
              </div>
            </div>
          </aside>
        </div>
      </div>

      <div className="rw-look-bar" data-rw-look-bar="">
        <div className="rw-look-bar__copy">
          <p className="rw-look-bar__name">{activeLook.name}</p>
          <p className="rw-look-bar__price">
            {formatMoney(lookTotals.bundlePkr, currency, lookTotals.bundleUsd)}
          </p>
        </div>
        <button
          type="button"
          disabled={bundleLoading || allLookAdded}
          onClick={handleAddFullLook}
          className="rw-look-bar__cta"
        >
          {bundleLoading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : allLookAdded ? (
            <>
              <Check className="h-4 w-4" />
              <span>In bag</span>
            </>
          ) : (
            <span>Add to bag</span>
          )}
        </button>
      </div>
    </section>
  );
}
