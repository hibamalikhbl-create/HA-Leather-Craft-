import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { formatMoney } from '../data/catalog.ts';
import type { CartItem, Currency, Product } from '../types.ts';

interface ProductModalProps {
  product: Product | null;
  currency: Currency;
  onClose: () => void;
  onAddItem: (item: CartItem, toastMessage: string) => void;
  onSendToCustomLook?: (product: Product) => void;
}

function getPictureLabel(src: string, index: number): string {
  const lower = src.toLowerCase();
  if (lower.includes('apron') && lower.includes('inner')) {
    return `Pic ${index + 1} · Inner Suede & Harness`;
  }
  if (
    lower.includes('-inner') ||
    lower.includes('_inner') ||
    lower.includes('_open') ||
    lower.includes('interior') ||
    lower.includes('_zips') ||
    lower.includes('9.30.12_pm') ||
    lower.includes('9.30.11_pm')
  ) {
    return `Pic ${index + 1} · Inner View`;
  }
  if (
    lower.includes('_back') ||
    lower.includes('sling_back_') ||
    lower.includes('sling_strap') ||
    lower.includes('9.30.15_pm')
  ) {
    return `Pic ${index + 1} · Back & Straps`;
  }
  if (
    lower.includes('_side') ||
    lower.includes('9.30.14_pm') ||
    lower.includes('_trolley') ||
    lower.includes('_pocket') ||
    lower.includes('_handle') ||
    lower.includes('_eyelet') ||
    lower.includes('_tassel') ||
    lower.includes('_detail') ||
    lower.includes('_buckle') ||
    lower.includes('_macro') ||
    lower.includes('_tip')
  ) {
    return `Pic ${index + 1} · Detail & Profile`;
  }
  if (
    lower.includes('/src/assets/images/') ||
    lower.includes('/assets/clean/') ||
    lower.includes('/assets/ha/') ||
    lower.includes('9.30.07_pm__1__') ||
    lower.includes('9.30.08_pm_8aca7fa5') ||
    lower.includes('9.29.49_pm_fbd825f5')
  ) {
    return `Pic ${index + 1} · Outer Studio`;
  }
  return `Picture ${index + 1}`;
}

export function ProductModal({
  product,
  currency,
  onClose,
  onAddItem,
  onSendToCustomLook,
}: ProductModalProps) {
  const pictures = useMemo(() => {
    if (!product) return [];
    const ordered = [...(product.galleryImages || []), product.image];
    const seen = new Set<string>();
    const unique: string[] = [];
    for (const src of ordered) {
      if (src && !seen.has(src)) {
        seen.add(src);
        unique.push(src);
      }
    }
    return unique;
  }, [product]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [chosenOption, setChosenOption] = useState('');
  const [chosenFinish, setChosenFinish] = useState('');
  const [monogram, setMonogram] = useState('');

  useEffect(() => {
    if (!product) return;
    setActiveIndex(0);
    setChosenOption(product.options[0] || '');
    setChosenFinish(product.finishes[0] || '');
    setMonogram('');
  }, [product]);

  useEffect(() => {
    if (!product) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight' && pictures.length > 1) {
        setActiveIndex((prev) => (prev + 1) % pictures.length);
      } else if (e.key === 'ArrowLeft' && pictures.length > 1) {
        setActiveIndex((prev) => (prev - 1 + pictures.length) % pictures.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [product, pictures.length, onClose]);

  if (!product) return null;

  const activeSrc = pictures[activeIndex] || product.image;
  const activeOpt = chosenOption || product.options[0] || 'Standard';
  const activeFinish = chosenFinish || product.finishes[0] || '';

  const handleAdd = () => {
    if (product.soldOut) return;
    const cleanMono = monogram.trim().toUpperCase();
    onAddItem(
      {
        cartKey: `${product.id}::${activeOpt}::${activeFinish}::${cleanMono}`,
        productId: product.id,
        name: product.name,
        category: product.category,
        image: product.image,
        option: activeOpt,
        finish: activeFinish || undefined,
        monogram: cleanMono || undefined,
        quantity: 1,
        unitPkr: product.pkr,
        unitUsd: product.usd,
      },
      `${product.name} added to bag`
    );
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={product.name}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative grid max-h-[92vh] w-full max-w-4xl overflow-y-auto border border-[#dedad2] bg-white md:grid-cols-[1.08fr_minmax(0,1fr)]">
        <button
          type="button"
          aria-label="Close product preview"
          onClick={onClose}
          className="absolute top-3 right-3 z-20 grid h-10 w-10 place-items-center border border-[#dedad2] bg-white/95 text-[#151413] hover:bg-[#f4f1ec]"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Left: Original Multi-Picture Inspection Stage */}
        <div className="flex flex-col justify-between border-b border-[#ece8df] bg-white p-5 sm:p-6 md:border-r md:border-b-0">
          <div>
            <div className="mb-3 flex items-center justify-between pr-10 text-[11px] font-medium text-[#66625c]">
              <span className="font-mono-tabular font-semibold text-[#151413]">
                Picture {activeIndex + 1} of {pictures.length}
              </span>
              <span>{getPictureLabel(activeSrc, activeIndex)}</span>
            </div>

            <div className="relative flex h-[340px] w-full items-center justify-center overflow-hidden border border-[#ece8df] bg-white sm:h-[420px]">
              <img
                src={activeSrc}
                alt={`${product.seoTitle || product.name} — Picture ${activeIndex + 1}`}
                referrerPolicy="no-referrer"
                loading="eager"
                decoding="async"
                className="max-h-full max-w-full object-contain p-2"
              />

              {pictures.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous picture"
                    onClick={() =>
                      setActiveIndex((prev) => (prev - 1 + pictures.length) % pictures.length)
                    }
                    className="absolute top-1/2 left-2.5 grid h-10 w-10 -translate-y-1/2 place-items-center border border-[#dedad2] bg-white/92 text-[#151413] shadow-xs transition-colors hover:border-[#151413] hover:bg-white"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next picture"
                    onClick={() => setActiveIndex((prev) => (prev + 1) % pictures.length)}
                    className="absolute top-1/2 right-2.5 grid h-10 w-10 -translate-y-1/2 place-items-center border border-[#dedad2] bg-white/92 text-[#151413] shadow-xs transition-colors hover:border-[#151413] hover:bg-white"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </>
              )}
            </div>
          </div>

          {/* All Original Pictures Thumbnail Strip */}
          <div className="mt-4">
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#66625c]">
              Product Gallery ({pictures.length}{' '}
              {pictures.length === 1 ? 'Original Photo' : 'Photos'})
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {pictures.map((imgSrc, idx) => {
                const isActive = idx === activeIndex;
                return (
                  <button
                    key={imgSrc}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    aria-label={`View Picture ${idx + 1} for ${product.name}`}
                    aria-pressed={isActive}
                    className={`group flex flex-col items-center gap-1 border bg-white p-1 transition-all ${
                      isActive
                        ? 'border-[#151413] ring-1 ring-[#151413]'
                        : 'border-[#dedad2] opacity-75 hover:border-[#151413] hover:opacity-100'
                    }`}
                  >
                    <div className="h-14 w-14 overflow-hidden bg-white">
                      <img
                        src={imgSrc}
                        alt={`${product.name} Picture ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        loading={idx === activeIndex ? 'eager' : 'lazy'}
                        decoding="async"
                        className="h-full w-full object-contain"
                      />
                    </div>
                    <span className="font-mono-tabular text-[9px] font-medium text-[#151413]">
                      Pic {idx + 1}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Specifications, Options & Order Actions */}
        <div className="flex flex-col justify-between p-6 md:p-8">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#66625c]">
              {product.category} · {product.leatherGrade}
            </p>
            <h2 className="mt-2 font-display text-[28px] leading-tight text-[#151413] sm:text-[32px]">
              {product.name}
            </h2>
            {product.seoTitle && (
              <p className="mt-1 text-[11px] font-medium text-[#2a110e]">{product.seoTitle}</p>
            )}
            <div className="mt-2.5 flex flex-wrap items-center gap-3">
              <p className="font-mono-tabular text-[19px] font-semibold text-[#151413]">
                {formatMoney(product.pkr, currency, product.usd)}
              </p>
              {product.soldOut && (
                <span className="bg-[#7a1e1e] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-white">
                  Sold Out
                </span>
              )}
            </div>
            <p className="mt-4 text-[13px] leading-relaxed text-[#66625c]">
              {product.seoCaption || product.description}
            </p>

            {/* Primary Edition / Size Option */}
            <div className="mt-5">
              <span className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#66625c]">
                {product.optionLabel}
              </span>
              <div className="mt-2 flex flex-wrap gap-2">
                {product.options.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setChosenOption(opt)}
                    className={`min-h-[36px] border px-3.5 text-[11px] font-medium transition-colors ${
                      activeOpt === opt
                        ? 'border-[#151413] bg-[#151413] text-white'
                        : 'border-[#d4cfc7] text-[#151413] hover:border-[#151413]'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            {product.finishes.length > 0 && (
              <div className="mt-4">
                <span className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#66625c]">
                  Hide Finish
                </span>
                <div className="mt-2 flex flex-wrap gap-2">
                  {product.finishes.map((fin) => (
                    <button
                      key={fin}
                      type="button"
                      onClick={() => setChosenFinish(fin)}
                      className={`min-h-[34px] border px-3 text-[11px] transition-colors ${
                        activeFinish === fin
                          ? 'border-[#151413] bg-[#151413] text-white'
                          : 'border-[#d4cfc7] text-[#151413] hover:border-[#151413]'
                      }`}
                    >
                      {fin}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {product.supportsMonogram && (
              <div className="mt-4">
                <label
                  htmlFor="pm-monogram"
                  className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#66625c]"
                >
                  Optional Monogram (up to 4 chars)
                </label>
                <input
                  id="pm-monogram"
                  type="text"
                  maxLength={4}
                  value={monogram}
                  onChange={(e) => setMonogram(e.target.value.toUpperCase())}
                  placeholder="H.A"
                  className="mt-1.5 h-10 w-32 border border-[#d4cfc7] bg-[#faf8f5] px-3 font-display text-[15px] tracking-[0.15em]"
                />
              </div>
            )}
          </div>

          <div className="mt-6 flex flex-col gap-2.5 border-t border-[#f0ede6] pt-5">
            <button
              type="button"
              disabled={Boolean(product.soldOut)}
              onClick={handleAdd}
              className="min-h-[48px] w-full bg-[#151413] text-[12px] font-medium tracking-[0.04em] text-white transition-colors hover:bg-[#2a110e] disabled:cursor-not-allowed disabled:bg-[#e8e4dc] disabled:text-[#66625c]"
            >
              {product.soldOut
                ? 'Sold Out — Currently Unavailable'
                : `Add to Bag — ${formatMoney(product.pkr, currency, product.usd)}`}
            </button>
            {product.customSlot && onSendToCustomLook && (
              <button
                type="button"
                onClick={() => {
                  onSendToCustomLook(product);
                  onClose();
                }}
                className="min-h-[42px] w-full border border-[#dedad2] bg-[#faf8f5] text-[11px] font-medium text-[#151413] hover:border-[#151413]"
              >
                Style in Custom Look Studio
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
