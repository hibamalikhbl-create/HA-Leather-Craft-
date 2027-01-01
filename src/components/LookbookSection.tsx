import { useMemo, useState } from 'react';
import { ArrowRight, Check, Eye, Plus, Sparkles, X } from 'lucide-react';
import { formatMoney, LOOKBOOK_PROJECTS, PRODUCT_MAP } from '../data/catalog.ts';
import type { CartItem, Currency, LookbookProject, PageRoute, Product } from '../types.ts';

interface LookbookSectionProps {
  currency: Currency;
  onAddItems: (items: CartItem[], toastMessage: string) => void;
  onNavigate: (route: PageRoute, hashScrollId?: string) => void;
  onInspectProduct: (product: Product) => void;
}

type FocusFilter = 'All Commissions' | LookbookProject['categoryFocus'];

const FOCUS_FILTERS: FocusFilter[] = [
  'All Commissions',
  'Bespoke Outerwear',
  'Handbags & Executive',
];

function isPackshotPath(src: string): boolean {
  return (
    src.includes('/src/assets/images/') ||
    src.includes('/assets/clean/') ||
    src.includes('9.30.07_PM__1__') ||
    src.includes('9.30.08_PM_8aca7fa5') ||
    src.includes('9.30.15_PM') ||
    src.includes('9.29.49_PM')
  );
}

export function LookbookSection({
  currency,
  onAddItems,
  onNavigate,
  onInspectProduct,
}: LookbookSectionProps) {
  const [filter, setFilter] = useState<FocusFilter>('All Commissions');
  const [activeImageByProject, setActiveImageByProject] = useState<Record<string, 'hero' | 'secondary'>>({});
  const [justAddedKey, setJustAddedKey] = useState<string | null>(null);
  const [failedSrcs, setFailedSrcs] = useState<Record<string, boolean>>({});
  const [lightboxProject, setLightboxProject] = useState<LookbookProject | null>(null);

  const visibleProjects = useMemo(() => {
    if (filter === 'All Commissions') return LOOKBOOK_PROJECTS;
    return LOOKBOOK_PROJECTS.filter((p) => p.categoryFocus === filter);
  }, [filter]);

  const markAdded = (key: string) => {
    setJustAddedKey(key);
    window.setTimeout(() => {
      setJustAddedKey((curr) => (curr === key ? null : curr));
    }, 1500);
  };

  const handleAddSinglePiece = (project: LookbookProject, product: Product) => {
    if (product.soldOut) return;
    const option = product.options[0];
    const finish = product.finishes[0];
    onAddItems(
      [
        {
          cartKey: `${product.id}::${option}::${finish || ''}::`,
          productId: product.id,
          name: product.name,
          category: product.category,
          image: product.image,
          option,
          finish,
          quantity: 1,
          unitPkr: product.pkr,
          unitUsd: product.usd,
        },
      ],
      `${product.name} added from ${project.title}`
    );
    markAdded(`${project.id}:${product.id}`);
  };

  const handleAddCompleteProject = (project: LookbookProject, itemsList: Product[]) => {
    const inStockItems = itemsList.filter((p) => !p.soldOut);
    if (inStockItems.length === 0) return;
    const cartItems: CartItem[] = inStockItems.map((product) => {
      const option = product.options[0];
      const finish = product.finishes[0];
      return {
        cartKey: `${product.id}::${option}::${finish || ''}::${project.id}`,
        productId: product.id,
        name: product.name,
        category: product.category,
        image: product.image,
        option,
        finish,
        quantity: 1,
        unitPkr: product.pkr,
        unitUsd: product.usd,
        bundleGroupId: project.id,
        bundleGroupTitle: `${project.title} Lookbook Set`,
        discountPercent: project.bundleDiscountPercent,
      };
    });

    onAddItems(
      cartItems,
      `${project.title} (${inStockItems.length} available pieces · ${project.bundleDiscountPercent}% off) added to bag`
    );
    markAdded(`bundle:${project.id}`);
  };

  return (
    <section aria-label="HA Leather Craft Client Lookbook" className="border-b border-[#dedad2] bg-[#faf8f5] py-16 lg:py-24">
      <div className="mx-auto max-w-[1440px] px-6 lg:px-12">
        {/* Editorial Page Header */}
        <div className="mb-10 flex flex-col gap-6 border-b border-[#dedad2] pb-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#2a110e]">
              Bespoke Client Archive · Karachi Atelier
            </p>
            <h1 className="mt-2 font-display text-[38px] leading-[1.02] text-[#151413] text-balance sm:text-[52px]">
              Client Lookbook &amp; Custom Commissions
            </h1>
            <p className="mt-3 text-[14px] leading-relaxed text-[#66625c]">
              Inspect high-resolution portraits from past custom client commissions across Karachi,
              Lahore, Islamabad, Dubai, and London. Add any individual hide piece directly to your
              bag or acquire the complete curated ensemble with 10% archive savings.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {FOCUS_FILTERS.map((tab) => {
              const active = filter === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  className={`min-h-[40px] whitespace-nowrap shrink-0 px-4 text-[12px] font-medium transition-colors ${
                    active
                      ? 'bg-[#151413] text-white'
                      : 'border border-[#dedad2] bg-white text-[#66625c] hover:border-[#151413] hover:text-[#151413]'
                  }`}
                >
                  {tab}
                </button>
              );
            })}
          </div>
        </div>

        {/* Lookbook Commissions Spread */}
        <div className="space-y-12">
          {visibleProjects.map((project, index) => {
            const featuredProducts = project.featuredProductIds
              .map((id) => PRODUCT_MAP[id])
              .filter((p): p is Product => Boolean(p));

            const subtotalPkr = featuredProducts.reduce((sum, p) => sum + p.pkr, 0);
            const subtotalUsd = featuredProducts.reduce((sum, p) => sum + p.usd, 0);
            const bundlePkr = Math.round(subtotalPkr * (1 - project.bundleDiscountPercent / 100));
            const bundleUsd = Math.round(subtotalUsd * (1 - project.bundleDiscountPercent / 100));

            const activeView = activeImageByProject[project.id] || 'hero';
            const displaySrc =
              activeView === 'secondary' && project.secondaryImage
                ? project.secondaryImage
                : project.heroImage;
            const packshot = isPackshotPath(displaySrc);
            const imageFailed = Boolean(failedSrcs[displaySrc]);
            const bundleAdded = justAddedKey === `bundle:${project.id}`;

            return (
              <article
                key={project.id}
                className="grid grid-cols-[minmax(0,1fr)] items-stretch border border-[#dedad2] bg-white lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]"
              >
                {/* Media Showcase Frame */}
                <div
                  className={`flex min-w-0 flex-col justify-between border-b border-[#e8e4dc] bg-white p-5 lg:border-b-0 ${
                    index % 2 === 1 ? 'lg:order-2 lg:border-l' : 'lg:border-r'
                  }`}
                >
                  <div className="relative aspect-[4/5] w-full overflow-hidden border border-[#ece8df] bg-white">
                    {imageFailed ? (
                      <div className="flex h-full w-full flex-col items-center justify-center bg-[#faf8f5] p-8 text-center">
                        <Sparkles className="h-6 w-6 text-[#2a110e]" />
                        <p className="mt-3 font-display text-[24px] text-[#151413]">
                          {project.title}
                        </p>
                        <p className="mt-1 text-[12px] text-[#66625c]">{project.leatherSpec}</p>
                      </div>
                    ) : (
                      <img
                        src={displaySrc}
                        alt={project.seoTitle}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        decoding="async"
                        onError={() => setFailedSrcs((prev) => ({ ...prev, [displaySrc]: true }))}
                        className={`h-full w-full transition-transform duration-700 hover:scale-[1.03] ${
                          packshot
                            ? 'object-contain p-6 mix-blend-multiply'
                            : 'object-cover object-top'
                        }`}
                      />
                    )}

                    <button
                      type="button"
                      onClick={() => setLightboxProject(project)}
                      aria-label={`Inspect high-resolution portrait for ${project.title}`}
                      className="absolute right-3 bottom-3 inline-flex min-h-[36px] items-center gap-1.5 border border-[#dedad2] bg-white/95 px-3 text-[11px] font-medium text-[#151413] backdrop-blur-xs transition-colors hover:border-[#151413]"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>Inspect View</span>
                    </button>
                  </div>

                  {/* Secondary Pairing Toggle */}
                  {project.secondaryImage && (
                    <div className="mt-3 flex items-center justify-between gap-3">
                      <span className="text-[11px] text-[#66625c]">
                        {activeView === 'hero'
                          ? 'Primary Look Portrait'
                          : 'Featured Leather Companion'}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setActiveImageByProject((prev) => ({ ...prev, [project.id]: 'hero' }))
                          }
                          className={`min-h-[34px] px-3 text-[11px] font-medium transition-colors ${
                            activeView === 'hero'
                              ? 'bg-[#151413] text-white'
                              : 'border border-[#dedad2] bg-[#faf8f5] text-[#66625c] hover:text-[#151413]'
                          }`}
                        >
                          View 01
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setActiveImageByProject((prev) => ({
                              ...prev,
                              [project.id]: 'secondary',
                            }))
                          }
                          className={`min-h-[34px] px-3 text-[11px] font-medium transition-colors ${
                            activeView === 'secondary'
                              ? 'bg-[#151413] text-white'
                              : 'border border-[#dedad2] bg-[#faf8f5] text-[#66625c] hover:text-[#151413]'
                          }`}
                        >
                          View 02
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Commission Details & Shoppable Pieces */}
                <div className="flex min-w-0 flex-col justify-between p-6 sm:p-8 lg:p-10">
                  <div>
                    {/* Zero-pill typographic metadata */}
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium tracking-[0.06em] text-[#66625c]">
                      <span className="font-mono-tabular font-semibold text-[#2a110e]">
                        {project.projectCode}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{project.clientLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>{project.clientCity}</span>
                    </div>

                    <h2 className="mt-3 font-display text-[30px] leading-[1.08] text-[#151413] text-balance sm:text-[36px]">
                      {project.title}
                    </h2>

                    <p className="mt-2 text-[12px] font-medium text-[#2a110e]">
                      {project.leatherSpec}
                    </p>

                    <p className="mt-3 text-[14px] leading-relaxed text-[#66625c]">
                      {project.caption}
                    </p>

                    {/* Featured Shoppable Pieces in This Look */}
                    <div className="mt-6">
                      <div className="mb-2 flex items-center justify-between">
                        <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#151413]">
                          Items Featured in This Look ({featuredProducts.length})
                        </h3>
                        <span className="text-[11px] text-[#66625c]">Quick Add</span>
                      </div>

                      <ul className="divide-y divide-[#e8e4dc] border-y border-[#e8e4dc]">
                        {featuredProducts.map((prod) => {
                          const itemAdded = justAddedKey === `${project.id}:${prod.id}`;
                          const isCover = prod.imageFit === 'cover';
                          const photoCount = prod.galleryImages?.length || 1;
                          return (
                            <li
                              key={prod.id}
                              className="flex items-center justify-between gap-4 py-3.5"
                            >
                              <button
                                type="button"
                                onClick={() => onInspectProduct(prod)}
                                className="group/item flex min-w-0 flex-1 items-center gap-3.5 text-left"
                              >
                                <div className="h-16 w-14 shrink-0 overflow-hidden border border-[#ece8df] bg-white transition-colors group-hover/item:border-[#151413]">
                                  <img
                                    src={prod.image}
                                    alt={prod.seoTitle || prod.name}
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
                                <div className="min-w-0">
                                  <p className="truncate text-[11px] text-[#66625c]">
                                    {prod.category} · {prod.leatherGrade}
                                    {photoCount > 1 && (
                                      <span className="font-mono-tabular ml-1.5 text-[#2a110e]">
                                        · {photoCount} pics
                                      </span>
                                    )}
                                  </p>
                                  <p className="truncate text-[14px] font-medium text-[#151413] group-hover/item:underline group-hover/item:underline-offset-4">
                                    {prod.name}
                                  </p>
                                  <p className="font-mono-tabular mt-0.5 text-[12px] font-semibold text-[#151413]">
                                    {formatMoney(prod.pkr, currency, prod.usd)}
                                  </p>
                                </div>
                              </button>

                              <button
                                type="button"
                                disabled={Boolean(prod.soldOut)}
                                onClick={() => handleAddSinglePiece(project, prod)}
                                className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 border px-3.5 text-[11px] font-medium whitespace-nowrap transition-colors ${
                                  prod.soldOut
                                    ? 'cursor-not-allowed border-[#dedad2] bg-[#f4f1ec] text-[#66625c]'
                                    : 'border-[#151413] bg-white text-[#151413] hover:bg-[#151413] hover:text-white'
                                }`}
                              >
                                {prod.soldOut ? (
                                  <span>Sold Out</span>
                                ) : itemAdded ? (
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
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  </div>

                  {/* Bundle Action Bar */}
                  <div className="mt-6 border-t border-[#e8e4dc] pt-5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="text-[12px] text-[#66625c]">
                        Complete Client Look ({project.bundleDiscountPercent}% Archive Savings)
                      </span>
                      <div className="flex items-baseline gap-2 font-mono-tabular">
                        <s className="text-[13px] text-[#66625c]">
                          {formatMoney(subtotalPkr, currency, subtotalUsd)}
                        </s>
                        <strong className="text-[22px] font-semibold text-[#151413]">
                          {formatMoney(bundlePkr, currency, bundleUsd)}
                        </strong>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
                      <button
                        type="button"
                        disabled={featuredProducts.every((p) => Boolean(p.soldOut))}
                        onClick={() => handleAddCompleteProject(project, featuredProducts)}
                        className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 bg-[#151413] px-5 text-[12px] font-medium whitespace-nowrap text-white transition-colors hover:bg-[#2a110e] disabled:cursor-not-allowed disabled:bg-[#e8e4dc] disabled:text-[#66625c]"
                      >
                        {featuredProducts.every((p) => Boolean(p.soldOut)) ? (
                          <span>Sold Out</span>
                        ) : bundleAdded ? (
                          <>
                            <Check className="h-4 w-4" />
                            <span>Complete Look Added</span>
                          </>
                        ) : (
                          <>
                            <Plus className="h-4 w-4" />
                            <span>Add Complete Look ({project.bundleDiscountPercent}% Off)</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => onNavigate('/runway', 'custom-look')}
                        className="inline-flex min-h-[46px] items-center justify-center gap-2 border border-[#dedad2] bg-[#faf8f5] px-5 text-[12px] font-medium whitespace-nowrap text-[#151413] transition-colors hover:border-[#151413]"
                      >
                        <span>Customize in Studio</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {/* High-Resolution Lookbook Inspection Lightbox */}
      {lightboxProject && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightboxProject.title}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLightboxProject(null);
          }}
        >
          <div className="relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden border border-[#dedad2] bg-white">
            <div className="flex items-center justify-between border-b border-[#e8e4dc] px-6 py-4">
              <div>
                <p className="text-[11px] font-medium text-[#66625c]">
                  {lightboxProject.projectCode} · {lightboxProject.clientCity}
                </p>
                <h3 className="font-display text-[24px] leading-tight text-[#151413]">
                  {lightboxProject.title}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close inspection view"
                onClick={() => setLightboxProject(null)}
                className="grid h-10 w-10 place-items-center border border-[#dedad2] text-[#151413] hover:bg-[#f4f1ec]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid flex-1 gap-4 overflow-y-auto bg-white p-6 md:grid-cols-2">
              <div className="flex items-center justify-center border border-[#ece8df] bg-white p-3">
                <img
                  src={lightboxProject.heroImage}
                  alt={lightboxProject.seoTitle}
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  decoding="async"
                  className="max-h-[65vh] w-full object-contain"
                />
              </div>
              {lightboxProject.secondaryImage && (
                <div className="flex items-center justify-center border border-[#ece8df] bg-white p-3">
                  <img
                    src={lightboxProject.secondaryImage}
                    alt={`${lightboxProject.title} companion view`}
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    decoding="async"
                    className="max-h-[65vh] w-full object-contain"
                  />
                </div>
              )}
            </div>

            <div className="border-t border-[#e8e4dc] bg-[#faf8f5] px-6 py-4 text-[13px] text-[#66625c]">
              {lightboxProject.caption}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
