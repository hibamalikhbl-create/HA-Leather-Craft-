import {
  ArrowRight,
  Award,
  Calendar,
  Check,
  ExternalLink,
  Globe,
  Instagram,
  MapPin,
  MessageSquare,
  PhoneCall,
  Pin,
  Play,
  Plus,
  ShieldCheck,
  Sparkles,
  Truck,
} from 'lucide-react';
import { useState } from 'react';
import {
  formatMoney,
  LOOKBOOK_PROJECTS,
  PRODUCT_MAP,
  PRODUCTS,
  RUNWAY_LOOKS,
} from '../data/catalog.ts';
import type { CartItem, Currency, PageRoute, Product } from '../types.ts';

interface HomeHeroProps {
  currency: Currency;
  onNavigate: (route: PageRoute) => void;
  onAddItem: (item: CartItem, toastMessage: string) => void;
  onOpenConcierge: (mode: 'chat' | 'voice') => void;
  showConcierge?: boolean;
  onInspectProduct: (product: Product) => void;
}

const FEATURED_IDS = [
  'noir-goldclasp-handbag',
  '8747',
  'jkt-cognac-racer',
  'chestnut-ha-oval-wallet',
];

const INSTAGRAM_URL = 'https://www.instagram.com/haleathercraft/';

const CELEBRITY_PINNED_REELS = [
  {
    id: 'reel-celeb-red-tote',
    image: '/assets/clean/celeb_pin_3.jpg',
    badge: 'Celebrity Pin',
    title: 'Crimson Structured Tote in Tailored Ivory',
    handle: '@haleathercraft',
  },
  {
    id: 'reel-celeb-cognac-sling',
    image: '/assets/clean/celeb_pin_1.jpg',
    badge: 'Celebrity Pin',
    title: 'Cognac Multi-Pocket Crossbody Showcase',
    handle: '@haleathercraft',
  },
  {
    id: 'reel-creator-oxblood',
    image: '/assets/clean/celeb_pin_2.jpg',
    badge: 'Creator Pin',
    title: 'Oxblood HA Gold-Foil Structured Tote',
    handle: '@haleathercraft',
  },
  {
    id: 'reel-creator-giftset',
    image: '/assets/clean/celeb_pin_gift.jpg',
    badge: 'Creator Pin',
    title: 'HA Gold-Foil Leather Gift Collection',
    handle: '@aesthetic_by_jj',
  },
];

const INSTAGRAM_FEED_GRID = [
  {
    image: '/assets/clean/oxblood_tote_front.jpg',
    alt: 'Oxblood Saffiano Structured Tote with HA Medallion on Instagram',
  },
  {
    image: '/src/assets/images/prod_noir_goldclasp_handbag_1795974655953.jpg',
    alt: 'Noir Pebble Top-Handle Handbag Fluted Gold Clasp on Instagram',
  },
  {
    image: '/src/assets/images/prod_cerulean_crescent_bag_1795974656629.jpg',
    alt: 'Cerulean Blue Lizard-Grain Crescent Shoulder Bag on Instagram',
  },
  {
    image: '/assets/clean/pouch_coin_black.jpg',
    alt: 'HA Squeeze-Frame Pebbled Coin Pouch on Instagram',
  },
  {
    image: '/src/assets/images/ha_craftsman_apron_white_1796217959024.jpg',
    alt: 'HA Craftsman Two-Tone Pull-Up Workshop Apron on Instagram',
  },
  {
    image: '/src/assets/images/clutch_croco_front_studio_1796217426737.jpg',
    alt: 'Oxblood Croc-Embossed Accordion Clutch on Instagram',
  },
];

export function HomeHero({
  currency,
  onNavigate,
  onAddItem,
  onOpenConcierge,
  showConcierge = false,
  onInspectProduct,
}: HomeHeroProps) {
  const [justAddedId, setJustAddedId] = useState<string | null>(null);
  const featuredProducts = FEATURED_IDS.map((id) => PRODUCT_MAP[id]).filter(
    (p): p is Product => Boolean(p)
  );
  const hintLook = RUNWAY_LOOKS[0];
  const heroLookbook = LOOKBOOK_PROJECTS[0];

  const handleQuickAdd = (product: Product) => {
    const option = product.options[0];
    const finish = product.finishes[0];
    onAddItem(
      {
        cartKey: `${product.id}::${option}::${finish}::`,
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
      `${product.name} added to bag`
    );
    setJustAddedId(product.id);
    window.setTimeout(() => setJustAddedId(null), 1300);
  };

  return (
    <div className="bg-white">
      {/* 1. Primary Hero Section with Editorial Studio Photograph */}
      <section aria-label="HA Leather Craft Hero" className="border-b border-[#dedad2] bg-[#faf8f5]">
        <div className="mx-auto grid max-w-[1440px] items-center gap-10 px-6 py-12 lg:grid-cols-[1fr_1.05fr] lg:gap-14 lg:px-12 lg:py-16">
          <div className="flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#2a110e]">
                <span>Maison HA — Karachi</span>
                <span aria-hidden="true">·</span>
                <span>Est. 2010</span>
                <span aria-hidden="true">·</span>
                <span>100% Full-Grain Hide</span>
              </div>

              <h1 className="mt-5 font-display text-[46px] leading-[0.95] tracking-[-0.02em] text-[#151413] sm:text-[64px] lg:text-[74px]">
                Leather, <em className="font-normal italic text-[#2a110e]">quietly made.</em>
              </h1>

              <p className="mt-6 max-w-xl text-[15px] leading-[1.75] text-[#66625c]">
                Hand-cut, saddle-stitched, and burnished by master Karachi artisans since 2010.
                Explore our ready-to-ship collection of architectural totes, clutches, and fine
                men&apos;s wallets designed to age beautifully.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <a
                  href="/shop"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/shop');
                  }}
                  className="inline-flex min-h-[48px] items-center gap-2.5 bg-[#151413] px-7 text-[12px] font-medium tracking-[0.04em] text-white transition-colors hover:bg-[#2a110e]"
                >
                  <span>Shop Available Pieces</span>
                  <ArrowRight className="h-4 w-4" />
                </a>

                {showConcierge && (
                  <button
                    type="button"
                    onClick={() => onOpenConcierge('voice')}
                    className="inline-flex min-h-[48px] items-center gap-2 border border-[#151413] bg-white px-6 text-[12px] font-medium tracking-[0.04em] text-[#151413] transition-colors hover:bg-[#f4f1ec]"
                  >
                    <PhoneCall className="h-4 w-4 text-[#2a110e]" />
                    <span>Call Live Voice Stylist</span>
                  </button>
                )}
              </div>
            </div>

            <dl className="mt-10 grid grid-cols-2 gap-6 border-t border-[#dedad2] pt-6 sm:grid-cols-4">
              <div>
                <dt className="font-display text-[28px] leading-none text-[#151413]">2010</dt>
                <dd className="mt-1.5 text-[11px] uppercase tracking-[0.14em] text-[#66625c]">
                  Est. Karachi
                </dd>
              </div>
              <div>
                <dt className="font-display text-[28px] leading-none text-[#151413]">
                  {PRODUCTS.length}
                </dt>
                <dd className="mt-1.5 text-[11px] uppercase tracking-[0.14em] text-[#66625c]">
                  In-Stock Pieces
                </dd>
              </div>
              <div>
                <dt className="font-display text-[28px] leading-none text-[#151413]">40+</dt>
                <dd className="mt-1.5 text-[11px] uppercase tracking-[0.14em] text-[#66625c]">
                  Countries Shipped
                </dd>
              </div>
              <div>
                <dt className="font-display text-[28px] leading-none text-[#151413]">4.9 / 5</dt>
                <dd className="mt-1.5 text-[11px] uppercase tracking-[0.14em] text-[#66625c]">
                  Client Rating
                </dd>
              </div>
            </dl>
          </div>

          {/* Editorial Hero Photograph */}
          <div className="relative overflow-hidden border border-[#dedad2] bg-white p-3">
            <div className="aspect-[4/3] w-full overflow-hidden bg-[#f4f1ec]">
              <img
                src="/src/assets/images/ha_leather_atelier_hero_1795881330765.jpg"
                alt="HA Leather Craft full-grain cowhide tote bag, glazed croco tote, burgundy wallet, and artisan stitching awl"
                loading="eager"
                fetchPriority="high"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-[#66625c]">
              <span>Featured: Miko Tote · Croco Classic Black · Heritage Bifold</span>
              <span className="font-mono-tabular text-[#2a110e]">Hand-Finished in Karachi</span>
            </div>
          </div>
        </div>

        {/* Slim Service Guarantees Bar */}
        <div className="border-t border-[#dedad2] bg-white">
          <div className="mx-auto grid max-w-[1440px] divide-y divide-[#e8e4dc] px-6 sm:grid-cols-3 sm:divide-x sm:divide-y-0 lg:px-12">
            <div className="flex items-center gap-3 py-4 sm:pr-6">
              <Truck className="h-4 w-4 shrink-0 text-[#2a110e]" />
              <div>
                <p className="text-[12px] font-medium text-[#151413]">Free Shipping in Pakistan</p>
                <p className="text-[11px] text-[#66625c]">On every order, no minimum.</p>
              </div>
            </div>
            <div className="flex items-center gap-3 py-4 sm:px-6">
              <Globe className="h-4 w-4 shrink-0 text-[#2a110e]" />
              <div>
                <p className="text-[12px] font-medium text-[#151413]">$30 Flat Worldwide</p>
                <p className="text-[11px] text-[#66625c]">Tracked DHL delivery in 5–9 business days.</p>
              </div>
            </div>
            <div className="flex items-center gap-3 py-4 sm:pl-6">
              <Sparkles className="h-4 w-4 shrink-0 text-[#2a110e]" />
              <div>
                <p className="text-[12px] font-medium text-[#151413]">Free Gift Packaging</p>
                <p className="text-[11px] text-[#66625c]">
                  Hand-wrapped · <Award className="inline h-3 w-3" />{' '}
                  <ShieldCheck className="inline h-3 w-3" /> ISO Certified
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Upcoming exhibition — compact strip just below the hero */}
      <section aria-label="Upcoming Exhibition" className="border-b border-[#1c0b09] bg-[#2a110e] text-white">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-4 px-6 py-5 sm:flex-row sm:items-center sm:justify-between sm:gap-8 lg:px-12 lg:py-6">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#e6d5b8]">
              Upcoming Exhibition
            </p>
            <h2 className="mt-1 font-display text-[26px] leading-tight text-white sm:text-[32px]">
              MERA Brand Pakistan 2027
            </h2>
            <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-white/80 sm:text-[14px]">
              We are proud to participate in MERA Brand Pakistan 2027 this January. Visit our stall
              to see our hand-stitched leather in person.
            </p>
          </div>

          <div className="flex shrink-0 flex-col items-start gap-3 sm:items-end">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[12px] text-[#e6d5b8]">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                Pakistan
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                January 2027
              </span>
            </div>
            <a
              href="/about"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/about');
              }}
              className="text-[12px] font-medium text-[#e6d5b8] underline underline-offset-4 transition-colors hover:text-white"
            >
              Our heritage
            </a>
          </div>
        </div>
      </section>

      {/* 2. Curated Home Selection — Strictly 4 Featured Available Pieces */}
      <section aria-label="Curated highlights" className="border-b border-[#dedad2] bg-white py-16 lg:py-20">
        <div className="mx-auto max-w-[1440px] px-6 lg:px-12">
          <div className="mb-8 flex flex-col gap-4 border-b border-[#e8e4dc] pb-6 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#2a110e]">
                Selected Highlights
              </p>
              <h2 className="mt-2 font-display text-[32px] leading-tight text-[#151413] sm:text-[42px]">
                Signature Available Pieces
              </h2>
            </div>

            <a
              href="/shop"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/shop');
              }}
              className="inline-flex items-center gap-2 text-[13px] font-medium text-[#151413] underline underline-offset-4 hover:text-[#2a110e]"
            >
              <span>Explore all {PRODUCTS.length} pieces in Shop</span>
              <ArrowRight className="h-4 w-4" />
            </a>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {featuredProducts.map((product) => {
              const added = justAddedId === product.id;
              const photoCount = product.galleryImages?.length || 1;
              return (
                <article
                  key={product.id}
                  className="group flex flex-col border border-[#e8e4dc] bg-white transition-all duration-300 hover:-translate-y-0.5 hover:border-[#151413]"
                >
                  <button
                    type="button"
                    onClick={() => onInspectProduct(product)}
                    className="relative aspect-[4/5] w-full overflow-hidden border-b border-[#ece8df] bg-white text-left"
                  >
                    <img
                      src={product.image}
                      alt={product.seoTitle || product.name}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      decoding="async"
                      className={`h-full w-full transition-transform duration-700 group-hover:scale-105 ${
                        product.imageFit === 'cover'
                          ? 'object-cover object-top'
                          : 'object-contain p-5 mix-blend-multiply'
                      }`}
                    />
                    {product.tag && (
                      <span className="absolute top-3 left-3 bg-[#151413] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-white">
                        {product.tag}
                      </span>
                    )}
                  </button>

                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <p className="text-[11px] text-[#66625c]">
                        {product.category} · {product.leatherGrade}
                        {photoCount > 1 && (
                          <span className="font-mono-tabular ml-1.5 text-[#2a110e]">
                            · {photoCount} pics
                          </span>
                        )}
                      </p>
                      <h3 className="mt-1.5 text-[15px] font-medium leading-snug text-[#151413]">
                        <button
                          type="button"
                          onClick={() => onInspectProduct(product)}
                          className="text-left hover:underline hover:underline-offset-4"
                        >
                          {product.name}
                        </button>
                      </h3>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-[#f0ede6] pt-3">
                      <span className="font-mono-tabular text-[14px] font-semibold text-[#151413]">
                        {formatMoney(product.pkr, currency, product.usd)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleQuickAdd(product)}
                        className="inline-flex h-9 items-center gap-1.5 bg-[#151413] px-3.5 text-[11px] font-medium text-white transition-colors hover:bg-[#2a110e]"
                      >
                        {added ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            <span>Added</span>
                          </>
                        ) : (
                          <>
                            <Plus className="h-3.5 w-3.5" />
                            <span>Add to Bag</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. Runway Hint, Client Lookbook Teaser & Live Atelier Concierge */}
      <section aria-label="Runway lookbook and atelier concierge" className="bg-[#faf8f5] py-16">
        <div className="mx-auto grid max-w-[1440px] gap-6 px-6 lg:grid-cols-3 lg:px-12">
          {/* Minimal Try This Look Hint Card */}
          <div className="grid items-center gap-5 border border-[#dedad2] bg-white p-6 sm:grid-cols-[120px_minmax(0,1fr)]">
            <div className="aspect-[3/4] overflow-hidden bg-white">
              <img
                src={hintLook.modelImage}
                alt={hintLook.name}
                referrerPolicy="no-referrer"
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover object-top"
              />
            </div>

            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#2a110e]">
                3D Runway Studio
              </p>
              <h2 className="mt-2 font-display text-[28px] leading-tight text-[#151413]">
                Try this look
              </h2>
              <p className="mt-2 text-[13px] leading-relaxed text-[#66625c]">
                Preview six curated ensembles on our interactive 3D runway, swap hand-stitched
                pieces, pick custom hide tones, stitching, and monograms.
              </p>
              <a
                href="/runway"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/runway');
                }}
                className="mt-4 inline-flex items-center gap-2 border-b border-[#151413] pb-1 text-[13px] font-semibold text-[#151413] transition-colors hover:border-[#2a110e] hover:text-[#2a110e]"
              >
                <span>Click here to try</span>
                <ArrowRight className="h-4 w-4" />
              </a>
            </div>
          </div>

          {/* Client Lookbook Archive Teaser */}
          <div className="grid items-center gap-5 border border-[#dedad2] bg-white p-6 sm:grid-cols-[120px_minmax(0,1fr)]">
            <div className="aspect-[3/4] overflow-hidden border border-[#ece8df] bg-white">
              <img
                src={heroLookbook.heroImage}
                alt={heroLookbook.seoTitle}
                referrerPolicy="no-referrer"
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover object-top"
              />
            </div>

            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#2a110e]">
                Client Archive
              </p>
              <h2 className="mt-2 font-display text-[28px] leading-tight text-[#151413]">
                Custom Lookbook
              </h2>
              <p className="mt-2 text-[13px] leading-relaxed text-[#66625c]">
                Inspect past custom client outerwear and handbag commissions and add featured pieces
                directly to your bag.
              </p>
              <a
                href="/lookbook"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/lookbook');
                }}
                className="mt-4 inline-flex items-center gap-2 border-b border-[#151413] pb-1 text-[13px] font-semibold text-[#151413] transition-colors hover:border-[#2a110e] hover:text-[#2a110e]"
              >
                <span>Explore Client Lookbook</span>
                <ArrowRight className="h-4 w-4" />
              </a>
            </div>
          </div>

          {/* Heritage Glimpse & Live AI Stylist / Voice Agent */}
          <div className="flex flex-col justify-between border border-[#dedad2] bg-white p-6">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#2a110e]">
                {showConcierge ? 'Karachi Heritage & Live Concierge' : 'Karachi Heritage & Atelier'}
              </p>
              <h2 className="mt-2 font-display text-[28px] leading-tight text-[#151413]">
                Crafted by Humaira Asif &amp; Team
              </h2>
              <p className="mt-2 text-[13px] leading-relaxed text-[#66625c]">
                {showConcierge
                  ? 'Talk directly with our live AI Voice Agent or chat stylist anytime—ask about hide grades, build custom looks by voice, check orders, or start checkout.'
                  : 'Write the Karachi atelier for hide grades, bespoke commissions, corporate gifting, or an order already in the workshop.'}
              </p>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              {showConcierge ? (
                <>
                  <button
                    type="button"
                    onClick={() => onOpenConcierge('voice')}
                    className="inline-flex min-h-[42px] items-center gap-2 bg-[#151413] px-4 text-[12px] font-medium text-white hover:bg-[#2a110e]"
                  >
                    <PhoneCall className="h-3.5 w-3.5" />
                    <span>Live Voice Call</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenConcierge('chat')}
                    className="inline-flex min-h-[42px] items-center gap-2 border border-[#dedad2] bg-[#faf8f5] px-4 text-[12px] font-medium text-[#151413] hover:border-[#151413]"
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    <span>Stylist Chat</span>
                  </button>
                </>
              ) : (
                <a
                  href="/contact"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/contact');
                  }}
                  className="inline-flex min-h-[42px] items-center gap-2 bg-[#151413] px-4 text-[12px] font-medium text-white hover:bg-[#2a110e]"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  <span>Contact the Atelier</span>
                </a>
              )}

              <a
                href="/about"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/about');
                }}
                className="px-1 text-[12px] font-medium text-[#66625c] underline underline-offset-4 hover:text-[#151413]"
              >
                About Us →
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Homepage Footer Instagram Showcase — Pinned Celebrity & Creator Videos on Top of Feed Grid */}
      <section
        aria-label="Trusted by Celebrities and Creators on Instagram"
        className="border-t border-[#dedad2] bg-white py-16 lg:py-20"
      >
        <div className="mx-auto max-w-[1440px] px-6 lg:px-12">
          <div className="mb-8 flex flex-col gap-4 border-b border-[#dedad2] pb-6 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#2a110e]">
                <Instagram className="h-3.5 w-3.5" />
                <span>@haleathercraft · Official Instagram</span>
              </p>
              <h2 className="mt-2 font-display text-[32px] leading-[1.06] text-[#151413] sm:text-[42px]">
                Trusted by Celebrities and Creators
              </h2>
            </div>

            <a
              href={INSTAGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-2 border border-[#151413] bg-[#151413] px-5 text-[12px] font-medium tracking-[0.04em] text-white transition-colors hover:bg-[#2a110e]"
            >
              <Instagram className="h-4 w-4" />
              <span>Follow @haleathercraft</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>

          {/* Pinned Celebrity & Creator Video Reels on Top */}
          <div className="mb-4 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#66625c]">
            <Pin className="h-3.5 w-3.5 text-[#2a110e]" />
            <span>Pinned Celebrity &amp; Creator Reels</span>
          </div>

          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {CELEBRITY_PINNED_REELS.map((reel) => (
              <a
                key={reel.id}
                href={INSTAGRAM_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="group relative aspect-[3/4] overflow-hidden border border-[#dedad2] bg-[#151413]"
              >
                <img
                  src={reel.image}
                  alt={reel.title}
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover object-top transition-transform duration-700 group-hover:scale-105"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />

                <div className="absolute top-3 left-3 flex items-center gap-1.5 bg-[#151413]/85 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-white backdrop-blur-xs">
                  <Pin className="h-3 w-3" />
                  <span>{reel.badge}</span>
                </div>

                <span
                  aria-hidden="true"
                  className="absolute top-3 right-3 grid h-8 w-8 place-items-center bg-black/55 text-white backdrop-blur-xs transition-colors group-hover:bg-[#2a110e]"
                >
                  <Play className="h-3.5 w-3.5 fill-white" />
                </span>

                <div className="absolute right-0 bottom-0 left-0 p-4 text-white">
                  <p className="text-[10px] font-medium tracking-[0.12em] text-white/80">
                    {reel.handle}
                  </p>
                  <p className="mt-1 text-[13px] font-medium leading-snug text-white">
                    {reel.title}
                  </p>
                </div>
              </a>
            ))}
          </div>

          {/* Atelier Instagram Feed Grid Below Pinned Reels */}
          <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-6">
            {INSTAGRAM_FEED_GRID.map((post) => (
              <a
                key={post.image}
                href={INSTAGRAM_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="group relative aspect-square overflow-hidden border border-[#e8e4dc] bg-white transition-colors hover:border-[#151413]"
              >
                <img
                  src={post.image}
                  alt={post.alt}
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-contain p-2.5 mix-blend-multiply transition-transform duration-500 group-hover:scale-105"
                />
              </a>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
