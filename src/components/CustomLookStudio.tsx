import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, BookmarkCheck, Check, Eye, Plus, RotateCcw, Sparkles } from 'lucide-react';
import {
  FINISH_COORDINATES,
  formatMoney,
  getProductCutoutSrc,
  HARDWARE_FINISHES,
  LEATHER_FINISHES,
  PACKAGING_OPTIONS,
  PRODUCT_MAP,
  PRODUCTS,
  RUNWAY_LOOKS,
  STITCH_TONES,
} from '../data/catalog.ts';
import type { CartItem, Currency, CustomLookSelection, Product, RunwayLook } from '../types.ts';

export interface AgentCustomLookPreset {
  bagId: string;
  walletId: string;
  accessoryId: string;
  leatherFinish?: string;
  stitchTone?: string;
  hardwareFinish?: string;
  packaging?: string;
  monogram?: string;
  title?: string;
  nonce: number;
}

interface CustomLookStudioProps {
  currency: Currency;
  presetLook: RunwayLook | null;
  presetOverrides: Record<number, string> | null;
  presetProduct: Product | null;
  agentCustomLook?: AgentCustomLookPreset | null;
  savedLooks: CustomLookSelection[];
  onSaveLook: (look: Omit<CustomLookSelection, 'id' | 'createdAt'>) => Promise<void>;
  onOrderCustomLook: (items: CartItem[], lookTitle: string, openCheckout: boolean) => void;
  onInspectProduct?: (product: Product) => void;
}

export function CustomLookStudio({
  currency,
  presetLook,
  presetOverrides,
  presetProduct,
  agentCustomLook,
  savedLooks,
  onSaveLook,
  onOrderCustomLook,
  onInspectProduct,
}: CustomLookStudioProps) {
  const bags = useMemo(
    () => PRODUCTS.filter((p) => p.customSlot === 'bag' || p.category === 'Clutches'),
    []
  );
  const wallets = useMemo(() => PRODUCTS.filter((p) => p.customSlot === 'wallet'), []);
  const accessories = useMemo(() => PRODUCTS.filter((p) => p.customSlot === 'accessory'), []);

  const [activeSlotTab, setActiveSlotTab] = useState<'bag' | 'wallet' | 'accessory'>('bag');
  const [title, setTitle] = useState('Karachi Signature Ensemble');
  const [baseLookId, setBaseLookId] = useState(RUNWAY_LOOKS[0].id);
  const [bagId, setBagId] = useState(
    () => bags.find((p) => p.category === 'Hand Bags' && !p.soldOut)?.id || bags[0].id
  );
  const [walletId, setWalletId] = useState(
    () => wallets.find((p) => !p.soldOut)?.id || wallets[0].id
  );
  const [accessoryId, setAccessoryId] = useState(
    () => accessories.find((p) => !p.soldOut)?.id || accessories[0].id
  );

  const [leatherFinish, setLeatherFinish] = useState(LEATHER_FINISHES[0].name);
  const [autoCoordinateColor, setAutoCoordinateColor] = useState(true);
  const [stitchTone, setStitchTone] = useState(STITCH_TONES[0]);
  const [hardwareFinish, setHardwareFinish] = useState(HARDWARE_FINISHES[0]);
  const [packaging, setPackaging] = useState(PACKAGING_OPTIONS[0]);
  const [monogram, setMonogram] = useState('H.A');
  const [customNotes, setCustomNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);

  // Sync Runway Look + any inline swaps from Runway
  useEffect(() => {
    if (!presetLook) return;
    setBaseLookId(presetLook.id);
    setTitle(`Custom ${presetLook.name}`);
    const ids = presetLook.pins.map((p) => presetOverrides?.[p.slot] || p.productId);
    for (const id of ids) {
      const prod = PRODUCT_MAP[id];
      if (!prod) continue;
      if (prod.customSlot === 'bag' || prod.category === 'Clutches') setBagId(prod.id);
      else if (prod.customSlot === 'wallet') setWalletId(prod.id);
      else if (prod.customSlot === 'accessory') setAccessoryId(prod.id);
    }
  }, [presetLook, presetOverrides]);

  // Sync single product sent from Shop Collection
  useEffect(() => {
    if (!presetProduct || !presetProduct.customSlot) return;
    setActiveSlotTab(presetProduct.customSlot);
    if (presetProduct.customSlot === 'bag') setBagId(presetProduct.id);
    else if (presetProduct.customSlot === 'wallet') setWalletId(presetProduct.id);
    else if (presetProduct.customSlot === 'accessory') setAccessoryId(presetProduct.id);
  }, [presetProduct]);

  // Sync custom look generated via AI Chat or Live Voice Agent
  useEffect(() => {
    if (!agentCustomLook) return;
    if (PRODUCT_MAP[agentCustomLook.bagId]) setBagId(agentCustomLook.bagId);
    if (PRODUCT_MAP[agentCustomLook.walletId]) setWalletId(agentCustomLook.walletId);
    if (PRODUCT_MAP[agentCustomLook.accessoryId]) setAccessoryId(agentCustomLook.accessoryId);
    if (agentCustomLook.title) setTitle(agentCustomLook.title);
    if (agentCustomLook.leatherFinish) {
      setLeatherFinish(agentCustomLook.leatherFinish);
      const coord = FINISH_COORDINATES[agentCustomLook.leatherFinish];
      if (coord) setBaseLookId(coord.lookId);
    }
    if (agentCustomLook.stitchTone) setStitchTone(agentCustomLook.stitchTone);
    if (agentCustomLook.hardwareFinish) setHardwareFinish(agentCustomLook.hardwareFinish);
    if (agentCustomLook.packaging) setPackaging(agentCustomLook.packaging);
    if (agentCustomLook.monogram !== undefined) setMonogram(agentCustomLook.monogram);
  }, [agentCustomLook]);

  const baseLook = useMemo(
    () => RUNWAY_LOOKS.find((l) => l.id === baseLookId) || RUNWAY_LOOKS[0],
    [baseLookId]
  );

  const selectedBag = useMemo(() => PRODUCT_MAP[bagId] || bags[0], [bagId, bags]);
  const selectedWallet = useMemo(() => PRODUCT_MAP[walletId] || wallets[0], [walletId, wallets]);
  const selectedAccessory = useMemo(
    () => PRODUCT_MAP[accessoryId] || accessories[0],
    [accessoryId, accessories]
  );

  const selectedPieces = useMemo(() => {
    return [
      { slot: 'Carry Bag / Clutch', product: selectedBag },
      { slot: 'Wallet / Organizer', product: selectedWallet },
      { slot: 'Card Case / Gift', product: selectedAccessory },
    ];
  }, [selectedBag, selectedWallet, selectedAccessory]);

  const isBagOverlayActive = useMemo(() => {
    const baseFirstId = baseLook.pins[0]?.productId;
    return Boolean(selectedBag && selectedBag.id !== baseFirstId);
  }, [baseLook, selectedBag]);

  const totals = useMemo(() => {
    const subtotalPkr = selectedPieces.reduce((s, p) => s + p.product.pkr, 0);
    const subtotalUsd = selectedPieces.reduce((s, p) => s + p.product.usd, 0);
    const bundlePkr = Math.round(subtotalPkr * 0.9);
    const bundleUsd = Math.round(subtotalUsd * 0.9);
    return { subtotalPkr, subtotalUsd, bundlePkr, bundleUsd };
  }, [selectedPieces]);

  const hasSoldOutSelection = useMemo(
    () => selectedPieces.some((p) => Boolean(p.product.soldOut)),
    [selectedPieces]
  );

  const activeProductsList = useMemo(() => {
    const raw = activeSlotTab === 'bag' ? bags : activeSlotTab === 'wallet' ? wallets : accessories;
    return [...raw].sort((a, b) => {
      const aMatch = a.finishes.includes(leatherFinish) ? 0 : 1;
      const bMatch = b.finishes.includes(leatherFinish) ? 0 : 1;
      return aMatch - bMatch;
    });
  }, [activeSlotTab, bags, wallets, accessories, leatherFinish]);

  const currentSlotId =
    activeSlotTab === 'bag' ? bagId : activeSlotTab === 'wallet' ? walletId : accessoryId;

  const selectProductForSlot = (id: string) => {
    if (activeSlotTab === 'bag') setBagId(id);
    else if (activeSlotTab === 'wallet') setWalletId(id);
    else setAccessoryId(id);
  };

  const handleSelectLeatherFinish = (finishName: string) => {
    setLeatherFinish(finishName);
    const coord = FINISH_COORDINATES[finishName];
    if (autoCoordinateColor && coord) {
      setBaseLookId(coord.lookId);
      setBagId(coord.bagId);
      setWalletId(coord.walletId);
      setAccessoryId(coord.accessoryId);
    }
  };

  const buildOrderItems = (lookTitle: string, source?: CustomLookSelection): CartItem[] => {
    const groupId = source?.id || `custom-${Date.now()}`;
    const b = PRODUCT_MAP[source?.bagId || bagId] || bags[0];
    const w = PRODUCT_MAP[source?.walletId || walletId] || wallets[0];
    const a = PRODUCT_MAP[source?.accessoryId || accessoryId] || accessories[0];
    const mono = (source?.monogram ?? monogram).trim().toUpperCase();
    const finish = source?.leatherFinish || leatherFinish;
    const stitch = source?.stitchTone || stitchTone;
    const pack = source?.packaging || packaging;

    return [b, w, a].map((product) => ({
      cartKey: `${product.id}::${finish}::${stitch}::${mono}::${groupId}`,
      productId: product.id,
      name: product.name,
      category: product.category,
      image: product.image,
      option: product.options[0],
      finish,
      stitchTone: stitch,
      packaging: pack,
      monogram: product.supportsMonogram && mono ? mono : undefined,
      quantity: 1,
      unitPkr: product.pkr,
      unitUsd: product.usd,
      bundleGroupId: groupId,
      bundleGroupTitle: lookTitle,
      discountPercent: 10,
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSaveLook({
        title: title.trim() || 'Karachi Signature Ensemble',
        baseLookId,
        bagId,
        walletId,
        accessoryId,
        leatherFinish,
        stitchTone,
        hardwareFinish,
        packaging,
        monogram: monogram.trim().toUpperCase(),
        customNotes: customNotes.trim(),
      });
      setJustSaved(true);
      window.setTimeout(() => setJustSaved(false), 2400);
    } finally {
      setSaving(false);
    }
  };

  const loadSavedLook = (look: CustomLookSelection) => {
    setTitle(look.title);
    setBaseLookId(look.baseLookId);
    setBagId(look.bagId);
    setWalletId(look.walletId);
    setAccessoryId(look.accessoryId);
    setLeatherFinish(look.leatherFinish);
    setStitchTone(look.stitchTone || STITCH_TONES[0]);
    setHardwareFinish(look.hardwareFinish || HARDWARE_FINISHES[0]);
    setPackaging(look.packaging || PACKAGING_OPTIONS[0]);
    setMonogram(look.monogram);
    setCustomNotes(look.customNotes || '');
  };

  return (
    <section id="custom-look" className="border-b border-[#dedad2] bg-[#faf8f5] py-20 lg:py-24">
      <div className="mx-auto max-w-[1440px] px-6 lg:px-12">
        <div className="mb-12 flex flex-col gap-4 border-b border-[#dedad2] pb-8 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#2a110e]">
              Runway Custom Look Studio
            </p>
            <h2 className="mt-2 font-display text-[36px] leading-[1.02] text-[#151413] sm:text-[48px]">
              Build Your Custom Leather Look
            </h2>
          </div>
          <p className="max-w-md text-[14px] leading-relaxed text-[#66625c]">
            Curate any combination from our in-stock hand bags, clutches, wallets, and card cases.
            Personalize hide tone, stitching, hardware, gift packaging, and engraving with 10%
            bundle savings.
          </p>
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[440px_minmax(0,1fr)] lg:items-start">
          {/* LEFT: Live Custom Look Preview */}
          <div className="min-w-0 border border-[#dedad2] bg-white p-6 lg:sticky lg:top-24">
            <div className="flex items-start justify-between gap-4 border-b border-[#e8e4dc] pb-4">
              <div>
                <span className="text-[10px] uppercase tracking-[0.2em] text-[#66625c]">
                  Custom Look Preview
                </span>
                <h3 className="mt-1 font-display text-[26px] leading-tight text-[#151413]">
                  {title || 'Karachi Signature Ensemble'}
                </h3>
              </div>
              {monogram.trim() && (
                <div className="border border-[#dedad2] bg-[#faf8f5] px-3 py-1.5 text-center">
                  <span className="block text-[9px] uppercase tracking-[0.16em] text-[#66625c]">
                    Engraving
                  </span>
                  <span className="font-display text-[16px] font-semibold tracking-[0.14em] text-[#2a110e]">
                    {monogram.trim().toUpperCase()}
                  </span>
                </div>
              )}
            </div>

            {/* Base Runway Silhouette Switcher */}
            <div className="mt-4 flex items-center gap-3 overflow-x-auto pb-2">
              {RUNWAY_LOOKS.map((lk) => {
                const selected = lk.id === baseLookId;
                return (
                  <button
                    key={lk.id}
                    type="button"
                    onClick={() => setBaseLookId(lk.id)}
                    aria-label={`Preview on ${lk.name} silhouette`}
                    className={`relative h-14 w-10 shrink-0 overflow-hidden border transition-all ${
                      selected
                        ? 'border-[#151413] ring-1 ring-[#151413]'
                        : 'border-[#dedad2] opacity-65 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={lk.modelImage}
                      alt={lk.name}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover object-top"
                    />
                  </button>
                );
              })}
              <span className="text-[11px] text-[#66625c]">Runway silhouette</span>
            </div>

            {/* Visual Lookboard */}
            <div className="mt-4 grid grid-cols-[164px_minmax(0,1fr)] gap-4 bg-[#faf8f5] p-3">
              <div className="relative aspect-[9/16] overflow-hidden bg-white">
                <img
                  src={baseLook.modelImage}
                  alt={baseLook.name}
                  loading="lazy"
                  decoding="async"
                  className="rw__base-model h-full w-full object-contain object-bottom"
                />
                {isBagOverlayActive && (
                  <>
                    <span
                      className="rw__bag-mask"
                      aria-hidden="true"
                      style={{
                        left: `${baseLook.bagAnchor.left}%`,
                        top: `${baseLook.bagAnchor.top}%`,
                        width: `${Math.round(baseLook.bagAnchor.widthPct * 1.28)}%`,
                        height: `${Math.round(baseLook.bagAnchor.widthPct * 0.92)}%`,
                      }}
                    />
                    <span
                      key={selectedBag.id}
                      className="rw__bag-overlay"
                      aria-hidden="true"
                      style={{
                        left: `${baseLook.bagAnchor.left}%`,
                        top: `${baseLook.bagAnchor.top}%`,
                        width: `${baseLook.bagAnchor.widthPct}%`,
                        transform: `translate(-50%, -50%) rotate(${baseLook.bagAnchor.rotateDeg || 0}deg)`,
                      }}
                    >
                      <img
                        src={getProductCutoutSrc(selectedBag)}
                        alt={selectedBag.name}
                        draggable={false}
                        loading="lazy"
                        decoding="async"
                      />
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const defaultId = baseLook.pins[0]?.productId;
                        if (defaultId && PRODUCT_MAP[defaultId]) setBagId(defaultId);
                      }}
                      className="absolute top-1.5 right-1.5 z-10 inline-flex items-center gap-1 border border-[#dedad2] bg-white/90 px-1.5 py-0.5 text-[9px] font-medium text-[#151413] hover:bg-white"
                      title="Reset bag to runway default"
                    >
                      <RotateCcw className="h-2.5 w-2.5" />
                      <span>Reset</span>
                    </button>
                  </>
                )}
                <div className="absolute bottom-2 left-2 right-2 bg-white/95 px-2 py-1 backdrop-blur-sm">
                  <span className="block truncate text-[10px] font-medium text-[#151413]">
                    {leatherFinish}
                  </span>
                  <span className="block truncate text-[9px] text-[#66625c]">
                    {isBagOverlayActive ? selectedBag.name : `${stitchTone} · ${hardwareFinish}`}
                  </span>
                </div>
              </div>

              <div className="flex flex-col justify-between gap-2.5">
                {selectedPieces.map(({ slot, product }) => (
                  <div
                    key={slot}
                    className="flex items-center gap-2.5 border border-[#e8e4dc] bg-white p-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => onInspectProduct?.(product)}
                      className="shrink-0 cursor-zoom-in"
                      aria-label={`Inspect studio photos for ${product.name}`}
                    >
                      <img
                        src={product.image}
                        alt={product.name}
                        loading="lazy"
                        decoding="async"
                        className="h-12 w-12 object-contain mix-blend-multiply"
                      />
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className="text-[9px] uppercase tracking-[0.14em] text-[#66625c]">
                        {slot}
                      </p>
                      <button
                        type="button"
                        onClick={() => onInspectProduct?.(product)}
                        className="block w-full truncate text-left text-[12px] font-medium text-[#151413] hover:text-[#2a110e] hover:underline"
                      >
                        {product.name}
                      </button>
                      <div className="flex items-center gap-2">
                        <p className="font-mono-tabular text-[11px] text-[#66625c]">
                          {formatMoney(product.pkr, currency, product.usd)}
                        </p>
                        {product.soldOut && (
                          <span className="bg-[#7a1e1e] px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.12em] text-white">
                            Sold Out
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}

                <div className="border border-dashed border-[#d4cfc7] bg-white/70 px-2.5 py-2 text-[10px] text-[#66625c]">
                  {packaging}
                </div>
              </div>
            </div>

            <div className="mt-5 border-t border-[#e8e4dc] pt-4">
              <div className="flex items-baseline justify-between">
                <span className="text-[12px] text-[#66625c]">3-piece custom ensemble (10% off)</span>
                <div className="flex items-baseline gap-2 font-mono-tabular">
                  <s className="text-[12px] text-[#66625c]">
                    {formatMoney(totals.subtotalPkr, currency, totals.subtotalUsd)}
                  </s>
                  <strong className="text-[20px] font-semibold text-[#151413]">
                    {formatMoney(totals.bundlePkr, currency, totals.bundleUsd)}
                  </strong>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving}
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 border border-[#151413] bg-white px-4 text-[12px] font-medium text-[#151413] transition-colors hover:bg-[#f4f1ec]"
                >
                  {justSaved ? (
                    <>
                      <Check className="h-4 w-4 text-[#2a110e]" />
                      <span>Saved to Lookbook</span>
                    </>
                  ) : (
                    <>
                      <BookmarkCheck className="h-4 w-4" />
                      <span>{saving ? 'Saving...' : 'Save Custom Look'}</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={hasSoldOutSelection}
                  data-add-to-bag=""
                  onClick={() => {
                    if (hasSoldOutSelection) return;
                    onOrderCustomLook(
                      buildOrderItems(title.trim() || 'Karachi Signature Ensemble'),
                      title.trim() || 'Karachi Signature Ensemble',
                      true
                    );
                  }}
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 bg-[#151413] px-4 text-[12px] font-medium text-white transition-colors hover:bg-[#2a110e] disabled:cursor-not-allowed disabled:bg-[#e8e4dc] disabled:text-[#66625c]"
                >
                  <span>
                    {hasSoldOutSelection ? 'Sold Out Piece Selected' : 'Order Custom Look'}
                  </span>
                  {!hasSoldOutSelection && <ArrowRight className="h-4 w-4" />}
                </button>
              </div>
            </div>
          </div>

          {/* RIGHT: Custom Selection Controls */}
          <div className="flex min-w-0 flex-col gap-8">
            <div className="border border-[#dedad2] bg-white p-6">
              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="custom-look-title"
                    className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#66625c]"
                  >
                    Custom Look Name
                  </label>
                  <input
                    id="custom-look-title"
                    type="text"
                    maxLength={60}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Eid Heritage Gift Set"
                    className="mt-2 h-11 w-full border border-[#d4cfc7] bg-[#faf8f5] px-3.5 text-[13px] text-[#151413]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="custom-monogram"
                    className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#66625c]"
                  >
                    Custom Name / Monogram Engraving
                  </label>
                  <input
                    id="custom-monogram"
                    type="text"
                    maxLength={10}
                    value={monogram}
                    onChange={(e) => setMonogram(e.target.value.toUpperCase())}
                    placeholder="e.g. H.A or ASIF"
                    className="mt-2 h-11 w-full border border-[#d4cfc7] bg-[#faf8f5] px-3.5 font-display text-[16px] tracking-[0.16em] text-[#151413]"
                  />
                </div>
              </div>

              {/* Leather Finish + Stitch Tone */}
              <div className="mt-6 grid gap-6 border-t border-[#e8e4dc] pt-6 sm:grid-cols-2">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#66625c]">
                      Full-Grain Hide Tone
                    </span>
                    <button
                      type="button"
                      onClick={() => setAutoCoordinateColor((v) => !v)}
                      className={`text-[10px] font-medium underline underline-offset-4 ${
                        autoCoordinateColor ? 'text-[#2a110e]' : 'text-[#66625c]'
                      }`}
                    >
                      Auto-coordinate look: {autoCoordinateColor ? 'On' : 'Off'}
                    </button>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {LEATHER_FINISHES.map((fin) => {
                      const active = leatherFinish === fin.name;
                      return (
                        <button
                          key={fin.name}
                          type="button"
                          onClick={() => handleSelectLeatherFinish(fin.name)}
                          className={`inline-flex min-h-[36px] items-center gap-2 border px-3 text-[11px] transition-all ${
                            active
                              ? 'border-[#151413] bg-[#151413] text-white'
                              : 'border-[#d4cfc7] bg-white text-[#151413] hover:border-[#151413]'
                          }`}
                        >
                          <span
                            className="h-3 w-3 rounded-full border border-white/40"
                            style={{ backgroundColor: fin.hex }}
                          />
                          <span>{fin.name}</span>
                        </button>
                      );
                    })}
                  </div>
                  {FINISH_COORDINATES[leatherFinish] && (
                    <p className="mt-2 text-[11px] leading-snug text-[#66625c]">
                      {FINISH_COORDINATES[leatherFinish].note}
                    </p>
                  )}
                </div>

                <div>
                  <span className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#66625c]">
                    Waxed Linen Thread Tone
                  </span>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {STITCH_TONES.map((tone) => (
                      <button
                        key={tone}
                        type="button"
                        onClick={() => setStitchTone(tone)}
                        className={`min-h-[36px] border px-3.5 text-[11px] font-medium transition-colors ${
                          stitchTone === tone
                            ? 'border-[#151413] bg-[#151413] text-white'
                            : 'border-[#d4cfc7] bg-white text-[#151413] hover:border-[#151413]'
                        }`}
                      >
                        {tone}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Hardware Finish + Packaging + Notes */}
              <div className="mt-6 grid gap-6 border-t border-[#e8e4dc] pt-6 sm:grid-cols-2">
                <div>
                  <span className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#66625c]">
                    Clasp &amp; Hardware Finish
                  </span>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {HARDWARE_FINISHES.map((hw) => (
                      <button
                        key={hw}
                        type="button"
                        onClick={() => setHardwareFinish(hw)}
                        className={`min-h-[36px] border px-3.5 text-[11px] font-medium transition-colors ${
                          hardwareFinish === hw
                            ? 'border-[#151413] bg-[#151413] text-white'
                            : 'border-[#d4cfc7] bg-white text-[#151413] hover:border-[#151413]'
                        }`}
                      >
                        {hw}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="custom-packaging"
                    className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#66625c]"
                  >
                    Gift Packaging &amp; Presentation
                  </label>
                  <select
                    id="custom-packaging"
                    value={packaging}
                    onChange={(e) => setPackaging(e.target.value)}
                    className="mt-2 h-10 w-full border border-[#d4cfc7] bg-[#faf8f5] px-3 text-[12px] text-[#151413]"
                  >
                    {PACKAGING_OPTIONS.map((pk) => (
                      <option key={pk} value={pk}>
                        {pk}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="mt-5">
                <label
                  htmlFor="custom-notes"
                  className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#66625c]"
                >
                  Bespoke Engraving / Gift Note (Optional)
                </label>
                <input
                  id="custom-notes"
                  type="text"
                  maxLength={180}
                  value={customNotes}
                  onChange={(e) => setCustomNotes(e.target.value)}
                  placeholder="Specify monogram placement, corporate logo note, or gift message..."
                  className="mt-2 h-10 w-full border border-[#d4cfc7] bg-[#faf8f5] px-3.5 text-[12px] text-[#151413]"
                />
              </div>
            </div>

            {/* Available Piece Picker across 3 Slots */}
            <div className="border border-[#dedad2] bg-white p-6">
              <div className="flex flex-wrap items-center gap-2 border-b border-[#e8e4dc] pb-4">
                {(
                  [
                    { key: 'bag', label: `1. Hand Bag / Clutch (${bags.length})` },
                    { key: 'wallet', label: `2. Wallet / Organizer (${wallets.length})` },
                    { key: 'accessory', label: `3. Card Case / Gift (${accessories.length})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveSlotTab(tab.key)}
                    className={`min-h-[40px] whitespace-nowrap px-4 text-[12px] font-medium transition-colors ${
                      activeSlotTab === tab.key
                        ? 'bg-[#151413] text-white'
                        : 'bg-[#faf8f5] text-[#66625c] hover:text-[#151413]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {activeProductsList.map((prod) => {
                  const isSelected = prod.id === currentSlotId;
                  const matchesTone = prod.finishes.includes(leatherFinish);
                  return (
                    <div
                      key={prod.id}
                      className={`group flex flex-col justify-between border p-3.5 text-left transition-all ${
                        isSelected
                          ? 'border-[#151413] bg-[#faf8f5]'
                          : 'border-[#e8e4dc] bg-white hover:border-[#66625c]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => selectProductForSlot(prod.id)}
                        className="flex flex-col text-left"
                      >
                        <div className="relative aspect-[4/3] w-full overflow-hidden border border-[#ece8df] bg-white">
                          <img
                            src={prod.image}
                            alt={prod.seoTitle || prod.name}
                            referrerPolicy="no-referrer"
                            loading="lazy"
                            decoding="async"
                            className="h-full w-full object-contain p-3 mix-blend-multiply transition-transform duration-500 group-hover:scale-105"
                          />
                          {prod.soldOut && (
                            <span className="absolute top-2 left-2 bg-[#7a1e1e] px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.12em] text-white">
                              Sold Out
                            </span>
                          )}
                          {isSelected && (
                            <span className="absolute top-2 right-2 grid h-6 w-6 place-items-center rounded-full bg-[#151413] text-white">
                              <Check className="h-3.5 w-3.5" />
                            </span>
                          )}
                          {matchesTone && (
                            <span className="absolute bottom-1.5 left-1.5 bg-[#faf8f5]/95 px-1.5 py-0.5 text-[9px] font-medium text-[#2a110e]">
                              Matches {leatherFinish}
                            </span>
                          )}
                        </div>
                        <span className="mt-3 text-[10px] uppercase tracking-[0.14em] text-[#66625c]">
                          {prod.category}
                        </span>
                        <span className="mt-1 line-clamp-2 text-[13px] font-medium text-[#151413]">
                          {prod.name}
                        </span>
                      </button>

                      <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[#f0ece3] pt-2">
                        <span className="font-mono-tabular text-[12px] font-semibold text-[#151413]">
                          {formatMoney(prod.pkr, currency, prod.usd)}
                        </span>
                        {onInspectProduct && (
                          <button
                            type="button"
                            onClick={() => onInspectProduct(prod)}
                            className="inline-flex items-center gap-1 text-[10px] font-medium text-[#66625c] hover:text-[#151413]"
                          >
                            <Eye className="h-3 w-3" />
                            <span>Inspect Photos</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Saved Custom Looks Gallery */}
            <div className="border border-[#dedad2] bg-white p-6">
              <div className="flex items-center justify-between gap-4 border-b border-[#e8e4dc] pb-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#2a110e]" />
                  <h3 className="font-display text-[22px] text-[#151413]">
                    Saved Custom Looks ({savedLooks.length})
                  </h3>
                </div>
                <span className="text-[12px] text-[#66625c]">
                  Preview or order any saved custom look
                </span>
              </div>

              {savedLooks.length === 0 ? (
                <p className="py-6 text-[13px] text-[#66625c]">
                  Save a custom pairing above to compare combinations or reorder later.
                </p>
              ) : (
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  {savedLooks.map((lk) => {
                    const b = PRODUCT_MAP[lk.bagId];
                    const w = PRODUCT_MAP[lk.walletId];
                    const a = PRODUCT_MAP[lk.accessoryId];
                    const sumPkr = (b?.pkr || 0) + (w?.pkr || 0) + (a?.pkr || 0);
                    const sumUsd = (b?.usd || 0) + (w?.usd || 0) + (a?.usd || 0);
                    const netPkr = Math.round(sumPkr * 0.9);
                    const netUsd = Math.round(sumUsd * 0.9);

                    return (
                      <div
                        key={lk.id}
                        className="flex flex-col justify-between border border-[#e8e4dc] bg-[#faf8f5] p-4"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h4 className="font-display text-[20px] leading-tight text-[#151413]">
                                {lk.title}
                              </h4>
                              <p className="mt-0.5 text-[11px] text-[#66625c]">
                                {lk.leatherFinish} · {lk.stitchTone}
                                {lk.monogram ? ` · ${lk.monogram}` : ''}
                              </p>
                            </div>
                            <span className="font-mono-tabular text-[13px] font-semibold text-[#151413]">
                              {formatMoney(netPkr, currency, netUsd)}
                            </span>
                          </div>

                          <div className="mt-3 flex items-center gap-2">
                            {[b, w, a].map(
                              (item) =>
                                item && (
                                  <img
                                    key={item.id}
                                    src={item.image}
                                    alt={item.name}
                                    loading="lazy"
                                    decoding="async"
                                    className="h-12 w-12 border border-[#dedad2] bg-white object-contain p-1 mix-blend-multiply"
                                  />
                                )
                            )}
                          </div>
                        </div>

                        <div className="mt-4 flex gap-2">
                          <button
                            type="button"
                            onClick={() => loadSavedLook(lk)}
                            className="flex-1 border border-[#151413] bg-white py-2 text-[11px] font-medium text-[#151413] transition-colors hover:bg-[#f4f1ec]"
                          >
                            Preview in Studio
                          </button>
                          <button
                            type="button"
                            data-add-to-bag=""
                            onClick={() =>
                              onOrderCustomLook(buildOrderItems(lk.title, lk), lk.title, true)
                            }
                            className="inline-flex flex-1 items-center justify-center gap-1.5 bg-[#151413] py-2 text-[11px] font-medium text-white transition-colors hover:bg-[#2a110e]"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span>Order Look</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
