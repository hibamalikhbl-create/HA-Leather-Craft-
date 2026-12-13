import { useMemo, useState } from 'react';
import { Check, Plus, Search, SlidersHorizontal } from 'lucide-react';
import { formatMoney, PRODUCT_CATEGORIES, PRODUCTS } from '../data/catalog.ts';
import type { CartItem, Currency, Product, ProductCategory } from '../types.ts';

interface CatalogSectionProps {
  currency: Currency;
  onAddItem: (item: CartItem, toastMessage: string) => void;
  onSendToCustomLook: (product: Product) => void;
  onInspectProduct: (product: Product) => void;
}

export function CatalogSection({
  currency,
  onAddItem,
  onSendToCustomLook,
  onInspectProduct,
}: CatalogSectionProps) {
  const [selectedCategory, setSelectedCategory] = useState<'All' | ProductCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [justAddedId, setJustAddedId] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [hoverReady, setHoverReady] = useState<Record<string, boolean>>({});
  const [secondaryLoaded, setSecondaryLoaded] = useState<Record<string, boolean>>({});

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return PRODUCTS.filter((p) => {
      const catMatch = selectedCategory === 'All' || p.category === selectedCategory;
      const textMatch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.leatherGrade.toLowerCase().includes(q) ||
        (p.seoTitle && p.seoTitle.toLowerCase().includes(q)) ||
        (p.seoCaption && p.seoCaption.toLowerCase().includes(q)) ||
        p.description.toLowerCase().includes(q);
      return catMatch && textMatch;
    });
  }, [selectedCategory, searchQuery]);

  const quickAdd = (product: Product) => {
    if (product.soldOut) return;
    const chosenOpt = product.options[0];
    const chosenFinish = product.finishes[0];
    onAddItem(
      {
        cartKey: `${product.id}::${chosenOpt}::${chosenFinish || ''}::`,
        productId: product.id,
        name: product.name,
        category: product.category,
        image: product.image,
        option: chosenOpt,
        finish: chosenFinish || undefined,
        quantity: 1,
        unitPkr: product.pkr,
        unitUsd: product.usd,
      },
      `${product.name} added to bag`
    );
    setJustAddedId(product.id);
    window.setTimeout(() => setJustAddedId(null), 1300);
  };

  return (
    <section id="shop" className="border-b border-[#dedad2] bg-white py-20 lg:py-24">
      <div className="mx-auto max-w-[1440px] px-6 lg:px-12">
        {/* Header & Search */}
        <div className="mb-10 flex flex-col gap-6 border-b border-[#dedad2] pb-8 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#2a110e]">
              Karachi Leather Atelier · {PRODUCTS.length} Available Pieces
            </p>
            <h2 className="mt-2 font-display text-[36px] leading-[1.02] text-[#151413] sm:text-[48px]">
              Shop Available Collection
            </h2>
          </div>

          <div className="relative w-full max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#66625c]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search bags, jackets, wallets..."
              aria-label="Search leather products"
              className="h-11 w-full border border-[#d4cfc7] bg-[#faf8f5] pr-4 pl-10 text-[13px] text-[#151413]"
            />
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="mb-10 flex w-full min-w-0 items-center gap-2 overflow-x-auto pb-2">
          {PRODUCT_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`min-h-[40px] whitespace-nowrap shrink-0 px-4 text-[12px] font-medium transition-colors ${
                  active
                    ? 'bg-[#151413] text-white'
                    : 'border border-[#dedad2] bg-white text-[#66625c] hover:border-[#151413] hover:text-[#151413]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* Product Grid */}
        {filteredProducts.length === 0 ? (
          <div className="border border-[#dedad2] bg-[#faf8f5] p-12 text-center">
            <p className="font-display text-[24px] text-[#151413]">No matching pieces found</p>
            <p className="mt-1 text-[13px] text-[#66625c]">
              Try clearing your search or switching category tabs.
            </p>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredProducts.map((product) => {
              const added = justAddedId === product.id;
              const photoCount = product.galleryImages?.length || 1;
              const secondarySrc =
                product.galleryImages && product.galleryImages.length > 1
                  ? product.galleryImages[1]
                  : null;
              return (
                <article
                  key={product.id}
                  className="group flex min-w-0 flex-col border border-[#e8e4dc] bg-white transition-all duration-300 hover:-translate-y-0.5 hover:border-[#151413]"
                >
                  <button
                    type="button"
                    onClick={() => onInspectProduct(product)}
                    onMouseEnter={() => {
                      if (!secondarySrc) return;
                      setHoverReady((prev) =>
                        prev[product.id] ? prev : { ...prev, [product.id]: true }
                      );
                    }}
                    onFocus={() => {
                      if (!secondarySrc) return;
                      setHoverReady((prev) =>
                        prev[product.id] ? prev : { ...prev, [product.id]: true }
                      );
                    }}
                    className="relative aspect-[4/5] w-full overflow-hidden border-b border-[#ece8df] bg-white text-left"
                  >
                    {failedImages[product.image] ? (
                      <div className="flex h-full w-full flex-col items-center justify-center bg-[#faf8f5] p-6 text-center">
                        <p className="font-display text-[20px] text-[#151413]">{product.name}</p>
                        <p className="mt-1 text-[11px] text-[#66625c]">{product.leatherGrade}</p>
                      </div>
                    ) : (
                      <>
                        <img
                          src={product.image}
                          alt={product.seoTitle || product.name}
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          decoding="async"
                          onError={() =>
                            setFailedImages((prev) => ({ ...prev, [product.image]: true }))
                          }
                          className={`h-full w-full transition-all duration-500 ${
                            secondaryLoaded[product.id]
                              ? 'group-hover:opacity-0'
                              : 'group-hover:scale-105'
                          } ${
                            product.imageFit === 'cover'
                              ? 'object-cover object-top'
                              : 'object-contain p-5 mix-blend-multiply'
                          }`}
                        />
                        {secondarySrc && hoverReady[product.id] && !failedImages[secondarySrc] && (
                          <img
                            src={secondarySrc}
                            alt={`${product.seoTitle || product.name} — Inner & Alternate View`}
                            referrerPolicy="no-referrer"
                            loading="lazy"
                            decoding="async"
                            onLoad={() =>
                              setSecondaryLoaded((prev) =>
                                prev[product.id] ? prev : { ...prev, [product.id]: true }
                              )
                            }
                            onError={() =>
                              setFailedImages((prev) => ({ ...prev, [secondarySrc]: true }))
                            }
                            className={`pointer-events-none absolute inset-0 h-full w-full opacity-0 transition-opacity duration-500 group-hover:opacity-100 ${
                              product.imageFit === 'cover'
                                ? 'object-cover object-top'
                                : 'object-contain p-5 mix-blend-multiply'
                            }`}
                          />
                        )}
                      </>
                    )}
                    {product.soldOut ? (
                      <span className="absolute top-3 left-3 bg-[#7a1e1e] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-white">
                        Sold Out
                      </span>
                    ) : product.tag ? (
                      <span className="absolute top-3 left-3 bg-[#151413] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-white">
                        {product.tag}
                      </span>
                    ) : null}
                  </button>

                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <div className="flex items-center gap-1.5 text-[11px] text-[#66625c]">
                        <span>{product.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{product.leatherGrade}</span>
                        {photoCount > 1 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-tabular shrink-0 text-[#2a110e]">
                              {photoCount} pics
                            </span>
                          </>
                        )}
                      </div>
                      <h3 className="mt-1.5 text-[15px] font-medium leading-snug text-[#151413]">
                        <button
                          type="button"
                          onClick={() => onInspectProduct(product)}
                          className="whitespace-normal text-left hover:underline hover:underline-offset-4"
                        >
                          {product.name}
                        </button>
                      </h3>
                      <p className="mt-1.5 line-clamp-2 text-[12px] leading-relaxed text-[#66625c]">
                        {product.seoCaption || product.description}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-3 border-t border-[#f0ede6] pt-3">
                      <span className="font-mono-tabular text-[14px] font-semibold text-[#151413]">
                        {formatMoney(product.pkr, currency, product.usd)}
                      </span>

                      <div className="flex items-center gap-1.5">
                        {product.customSlot && (
                          <button
                            type="button"
                            title="Use in Custom Look Studio"
                            aria-label={`Add ${product.name} to Custom Look Studio`}
                            onClick={() => onSendToCustomLook(product)}
                            className="grid h-9 w-9 place-items-center border border-[#dedad2] text-[#66625c] transition-colors hover:border-[#151413] hover:text-[#151413]"
                          >
                            <SlidersHorizontal className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={Boolean(product.soldOut)}
                          onClick={() => quickAdd(product)}
                          className={`inline-flex h-9 items-center gap-1.5 px-3.5 text-[11px] font-medium transition-colors ${
                            product.soldOut
                              ? 'cursor-not-allowed border border-[#dedad2] bg-[#f4f1ec] text-[#66625c]'
                              : 'bg-[#151413] text-white hover:bg-[#2a110e]'
                          }`}
                        >
                          {product.soldOut ? (
                            <span>Sold Out</span>
                          ) : added ? (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              <span>Added</span>
                            </>
                          ) : (
                            <>
                              <Plus className="h-3.5 w-3.5" />
                              <span>Add</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
