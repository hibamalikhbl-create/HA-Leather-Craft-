import { ArrowRight, Minus, Plus, ShieldCheck, ShoppingBag, Trash2, X } from 'lucide-react';
import { formatMoney, PRODUCT_MAP } from '../data/catalog.ts';
import type { CartItem, Currency } from '../types.ts';

interface BagDrawerProps {
  open: boolean;
  currency: Currency;
  items: CartItem[];
  onClose: () => void;
  onUpdateQty: (cartKey: string, delta: number) => void;
  onRemoveItem: (cartKey: string) => void;
  onCheckout: () => void;
}

export function BagDrawer({
  open,
  currency,
  items,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onCheckout,
}: BagDrawerProps) {
  if (!open) return null;

  const subtotalPkr = items.reduce((s, i) => s + i.unitPkr * i.quantity, 0);
  const subtotalUsd = items.reduce((s, i) => s + i.unitUsd * i.quantity, 0);

  const discountPkr = items.reduce(
    (s, i) => s + (i.discountPercent ? Math.round((i.unitPkr * i.quantity * i.discountPercent) / 100) : 0),
    0
  );
  const discountUsd = items.reduce(
    (s, i) => s + (i.discountPercent ? Math.round((i.unitUsd * i.quantity * i.discountPercent) / 100) : 0),
    0
  );

  const totalPkr = Math.max(0, subtotalPkr - discountPkr);
  const totalUsd = Math.max(0, subtotalUsd - discountUsd);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside
        aria-label="Shopping bag"
        className="flex h-full w-full max-w-[460px] flex-col bg-white shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#dedad2] px-6 py-5">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-4 w-4 text-[#151413]" />
            <h2 className="font-display text-[24px] leading-none text-[#151413]">
              Your Styling Bag
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close bag"
            onClick={onClose}
            className="grid h-10 w-10 place-items-center text-[#151413] hover:bg-[#f4f1ec]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Items */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-16 text-center">
              <ShoppingBag className="h-8 w-8 stroke-[1.2] text-[#66625c]" />
              <p className="mt-4 font-display text-[24px] text-[#151413]">Your bag is empty</p>
              <p className="mt-1 max-w-[30ch] text-[13px] text-[#66625c]">
                Explore the Runway or build a custom leather look in the Atelier Studio.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#e8e4dc]">
              {items.map((item) => {
                const linePkr = item.unitPkr * item.quantity;
                const lineUsd = item.unitUsd * item.quantity;
                const netLinePkr = item.discountPercent
                  ? Math.round(linePkr * (1 - item.discountPercent / 100))
                  : linePkr;
                const netLineUsd = item.discountPercent
                  ? Math.round(lineUsd * (1 - item.discountPercent / 100))
                  : lineUsd;

                const isCover = PRODUCT_MAP[item.productId]?.imageFit === 'cover';
                return (
                  <li key={item.cartKey} className="flex gap-4 py-4">
                    <div className="h-24 w-20 shrink-0 overflow-hidden border border-[#ece8df] bg-white">
                      <img
                        src={item.image}
                        alt={item.name}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        decoding="async"
                        className={`h-full w-full ${
                          isCover
                            ? 'object-cover object-top'
                            : 'object-contain p-1.5 mix-blend-multiply'
                        }`}
                      />
                    </div>

                    <div className="flex min-w-0 flex-1 flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-[13px] font-medium leading-snug text-[#151413]">
                            {item.name}
                          </h3>
                          <button
                            type="button"
                            aria-label={`Remove ${item.name}`}
                            onClick={() => onRemoveItem(item.cartKey)}
                            className="p-1 text-[#66625c] hover:text-[#151413]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <p className="mt-1 text-[11px] text-[#66625c]">
                          {item.option}
                          {item.finish ? ` · ${item.finish}` : ''}
                          {item.stitchTone ? ` · ${item.stitchTone}` : ''}
                          {item.monogram ? ` · Monogram: ${item.monogram}` : ''}
                        </p>
                        {item.packaging && (
                          <p className="mt-0.5 text-[10px] text-[#66625c]">{item.packaging}</p>
                        )}

                        {item.bundleGroupTitle && (
                          <p className="mt-1 text-[10px] font-medium text-[#2a110e]">
                            {item.bundleGroupTitle} · 10% ensemble savings
                          </p>
                        )}
                      </div>

                      <div className="mt-3 flex items-center justify-between">
                        <div className="inline-flex items-center border border-[#dedad2]">
                          <button
                            type="button"
                            aria-label="Decrease quantity"
                            onClick={() => onUpdateQty(item.cartKey, -1)}
                            className="grid h-7 w-7 place-items-center text-[#151413] hover:bg-[#f4f1ec]"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="font-mono-tabular w-7 text-center text-[11px]">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            aria-label="Increase quantity"
                            onClick={() => onUpdateQty(item.cartKey, 1)}
                            className="grid h-7 w-7 place-items-center text-[#151413] hover:bg-[#f4f1ec]"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>

                        <div className="font-mono-tabular text-right">
                          {item.discountPercent && (
                            <s className="mr-1.5 text-[11px] text-[#66625c]">
                              {formatMoney(linePkr, currency, lineUsd)}
                            </s>
                          )}
                          <span className="text-[13px] font-semibold text-[#151413]">
                            {formatMoney(netLinePkr, currency, netLineUsd)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Footer */}
        {items.length > 0 && (
          <div className="border-t border-[#dedad2] bg-[#faf8f5] px-6 py-5">
            <div className="space-y-2 text-[12px]">
              <div className="flex justify-between text-[#66625c]">
                <span>Subtotal</span>
                <span className="font-mono-tabular">
                  {formatMoney(subtotalPkr, currency, subtotalUsd)}
                </span>
              </div>
              {discountPkr > 0 && (
                <div className="flex justify-between text-[#2a110e]">
                  <span>Look Ensemble Savings (10%)</span>
                  <span className="font-mono-tabular">
                    −{formatMoney(discountPkr, currency, discountUsd)}
                  </span>
                </div>
              )}
              <div className="flex justify-between border-t border-[#e8e4dc] pt-2 text-[14px] font-semibold text-[#151413]">
                <span>Estimated Total</span>
                <span className="font-mono-tabular">
                  {formatMoney(totalPkr, currency, totalUsd)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onCheckout}
              className="mt-4 flex min-h-[50px] w-full items-center justify-center gap-2 bg-[#151413] px-5 text-[12px] font-medium tracking-[0.04em] text-white transition-colors hover:bg-[#2a110e]"
            >
              <span>Proceed to Secure Checkout</span>
              <ArrowRight className="h-4 w-4" />
            </button>

            <div className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-[#66625c]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#2a110e]" />
              <span>Free Pakistan delivery · Worldwide DHL Express · COD available</span>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
