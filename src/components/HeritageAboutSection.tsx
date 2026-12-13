import { Calendar, CheckCircle2, MapPin, ShieldCheck, Star } from 'lucide-react';
import type { PageRoute } from '../types.ts';

interface HeritageAboutSectionProps {
  onNavigate?: (route: PageRoute) => void;
}

const STATS = [
  { value: '2010', label: 'Est. Karachi' },
  { value: '170+', label: 'Signature Pieces' },
  { value: '40+', label: 'Countries Shipped' },
  { value: '100%', label: 'Full-Grain Leather' },
];

const CERTIFICATIONS = [
  {
    code: 'ISO 14001',
    label: 'Environmental Management',
    detail: 'Responsible chrome-free & vegetable-tanned hide sourcing.',
  },
  {
    code: 'ISO 9001',
    label: 'Quality Management',
    detail: 'Audited stitch density, edge burnishing, and hide grading.',
  },
  {
    code: 'C-TPAT',
    label: 'Customs Trade Partnership',
    detail: 'Verified international export compliance across 40+ countries.',
  },
  {
    code: 'ISO 45001',
    label: 'Occupational Health & Safety',
    detail: 'Safe, fair, artisan-first studio standards in Karachi.',
  },
];

const REVIEWS = [
  {
    name: 'Daniel R.',
    loc: 'New York, USA',
    text: 'Bought the Croco Tote for my wife — the stitching is absolutely flawless. Looks like a $2k bag for a fraction. Shipping to NYC was 6 days.',
  },
  {
    name: 'Hina A.',
    loc: 'Lahore, PK',
    text: 'Mera bifold wallet teen saal se chal raha hai aur aaj bhi naye jaisa lagta hai. Best leather I have ever owned, period.',
  },
  {
    name: 'James C.',
    loc: 'London, UK',
    text: 'Ordered a personalised wallet for my father with his initials. The engraving is crisp, leather smells incredible. He nearly teared up.',
  },
  {
    name: 'Aisha M.',
    loc: 'Dubai, UAE',
    text: 'The Shaan-e-Gold clutch is a STATEMENT. Got compliments all night at the wedding. Customer service on WhatsApp was instant.',
  },
  {
    name: 'Marco S.',
    loc: 'Milan, Italy',
    text: 'As someone who works in fashion, I can spot real craftsmanship. HA Leather is genuinely world-class — better than half of what I see in Milan boutiques.',
  },
  {
    name: 'Fatima K.',
    loc: 'Karachi, PK',
    text: 'Bought three wallets for my brothers on Eid. Beautiful packaging, identical quality on all three. Will order again.',
  },
  {
    name: 'Sophia L.',
    loc: 'Toronto, CA',
    text: 'The Sand Strap bag is my new everyday. Leather is buttery soft and ages beautifully. Worth every dollar.',
  },
  {
    name: 'Omar H.',
    loc: 'Riyadh, KSA',
    text: 'Custom logo embossing on 50 wallets for our company gifts — turned out perfect. Highly recommend for corporate orders.',
  },
];

export function HeritageAboutSection({ onNavigate }: HeritageAboutSectionProps) {
  return (
    <section id="heritage" className="border-b border-[#dedad2] bg-white">
      {/* Part 1: About HA Leather Craft + Founder Humaira Asif */}
      <div className="mx-auto max-w-[1440px] px-6 py-20 lg:px-12 lg:py-24">
        <div className="grid items-center gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
          <div className="relative">
            <div className="overflow-hidden border border-[#dedad2] bg-[#faf8f5]">
              <img
                src="/assets/ha/founder-asif.jpg"
                alt="Humaira Asif — Founder, HA Leather Craft"
                loading="lazy"
                decoding="async"
                className="aspect-[3/4] w-full object-cover object-top"
              />
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-[#e8e4dc] pt-3 text-[12px]">
              <span className="font-medium text-[#151413]">
                Humaira Asif — Founder, HA Leather Craft
              </span>
              <span className="text-[#66625c]">Est. 2010 · Karachi, Pakistan</span>
            </div>
          </div>

          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#2a110e]">
              About HA Leather Craft · L&apos;Héritage
            </p>
            <h2 className="mt-3 font-display text-[38px] leading-[1.04] text-[#151413] sm:text-[50px]">
              A family of craftspeople, working leather the slow way.
            </h2>

            <p className="mt-6 text-[15px] leading-[1.75] text-[#66625c]">
              Since 2010, our Karachi family atelier has been devoted to one material, one method,
              and one quiet idea: that the slow way is the only way. We take pride in offering
              premium full-grain leather goods and personalized services tailored to each customer.
            </p>

            <p className="mt-4 text-[15px] leading-[1.75] text-[#66625c]">
              Customized leather products — made to order with your name, initials, corporate logo,
              or personal design. From a single monogrammed bifold to bespoke corporate gifting,
              every piece is hand-cut, saddle-stitched, and edge-burnished in Karachi.
            </p>

            {/* Key Stats */}
            <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
              {STATS.map((st) => (
                <div key={st.label} className="border border-[#e8e4dc] bg-[#faf8f5] p-4">
                  <div className="font-display text-[32px] leading-none text-[#151413]">
                    {st.value}
                  </div>
                  <div className="mt-1.5 text-[11px] uppercase tracking-[0.14em] text-[#66625c]">
                    {st.label}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Part 2: Upcoming Event & Heritage Exclusive */}
      <div className="bg-[#2a110e] py-16 text-white">
        <div className="mx-auto grid max-w-[1440px] gap-6 px-6 md:grid-cols-2 lg:px-12">
          <div className="border border-white/15 bg-white/5 p-8">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#e6d5b8]">
              Upcoming Exhibition
            </p>
            <h3 className="mt-2 font-display text-[32px] leading-tight text-white">
              MERA Brand Pakistan 2027
            </h3>
            <p className="mt-3 text-[14px] leading-relaxed text-white/80">
              We are proud to participate in MERA Brand Pakistan 2027 this January. Visit our stall
              to inspect our hand-stitched full-grain totes, clutches, and wallets in person.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-4 text-[12px] text-[#e6d5b8]">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5" /> Pakistan
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5" /> January 2027
              </span>
            </div>
          </div>

          <div className="grid items-center gap-6 border border-white/15 bg-white/5 p-8 sm:grid-cols-[1fr_120px]">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#e6d5b8]">
                Now Available · Founder&apos;s Atelier
              </p>
              <h3 className="mt-2 font-display text-[32px] leading-tight text-white">
                Heritage Exclusive
              </h3>
              <p className="mt-3 text-[14px] leading-relaxed text-white/80">
                Limited heritage pieces — meticulously cut, numbered, and finished by hand in our
                Karachi workshop. Ready for immediate dispatch worldwide.
              </p>
              <a
                href="/shop"
                onClick={(e) => {
                  if (onNavigate) {
                    e.preventDefault();
                    onNavigate('/shop');
                  }
                }}
                className="mt-5 inline-flex items-center gap-2 border border-white/30 px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-white transition-colors hover:bg-white hover:text-[#151413]"
              >
                Explore In-Stock Pieces
              </a>
            </div>
            <img
              src="/assets/ha/8590.webp"
              alt="Croco Tote Bag — Maroon Edition"
              loading="lazy"
              decoding="async"
              className="mx-auto h-28 w-28 bg-white object-contain p-2"
            />
          </div>
        </div>
      </div>

      {/* Part 3: Certifications */}
      <div className="border-b border-[#dedad2] bg-[#faf8f5] py-16">
        <div className="mx-auto max-w-[1440px] px-6 lg:px-12">
          <div className="mb-10 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#2a110e]">
                Verified Excellence
              </p>
              <h3 className="mt-2 font-display text-[34px] leading-none text-[#151413]">
                Product &amp; Atelier Certifications
              </h3>
            </div>
            <p className="max-w-md text-[13px] text-[#66625c]">
              Independently certified for quality, ethics, and environmental responsibility — so
              every piece you carry holds verified provenance.
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {CERTIFICATIONS.map((cert) => (
              <div key={cert.code} className="border border-[#dedad2] bg-white p-6">
                <div className="flex items-center justify-between">
                  <ShieldCheck className="h-6 w-6 text-[#2a110e]" />
                  <span className="font-mono-tabular text-[11px] font-semibold text-[#66625c]">
                    VERIFIED
                  </span>
                </div>
                <p className="mt-4 font-display text-[26px] leading-none text-[#151413]">
                  {cert.code}
                </p>
                <p className="mt-1.5 text-[12px] font-semibold uppercase tracking-[0.12em] text-[#2a110e]">
                  {cert.label}
                </p>
                <p className="mt-2 text-[12px] leading-relaxed text-[#66625c]">{cert.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Part 4: Verified Customer Stories */}
      <div className="mx-auto max-w-[1440px] px-6 py-20 lg:px-12">
        <div className="mb-12 flex flex-col gap-3 border-b border-[#dedad2] pb-8 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#2a110e]">
              Customer Stories
            </p>
            <h3 className="mt-2 font-display text-[36px] leading-none text-[#151413] sm:text-[44px]">
              Loved across 40+ countries.
            </h3>
          </div>
          <div className="flex items-center gap-2 text-[13px] text-[#151413]">
            <div className="flex text-[#2a110e]" aria-label="5 out of 5 stars">
              {Array.from({ length: 5 }).map((_, idx) => (
                <Star key={idx} className="h-4 w-4 fill-current" />
              ))}
            </div>
            <span className="font-mono-tabular font-semibold">4.9 / 5</span>
            <span className="text-[#66625c]">from 1,200+ verified buyers</span>
          </div>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {REVIEWS.map((rev) => (
            <article
              key={rev.name}
              className="flex flex-col justify-between border border-[#e8e4dc] bg-[#faf8f5] p-6"
            >
              <div>
                <div className="flex items-center gap-1 text-[#2a110e]">
                  {Array.from({ length: 5 }).map((_, idx) => (
                    <Star key={idx} className="h-3.5 w-3.5 fill-current" />
                  ))}
                </div>
                <p className="mt-4 text-[13px] leading-relaxed text-[#151413]">
                  &ldquo;{rev.text}&rdquo;
                </p>
              </div>
              <div className="mt-5 flex items-center justify-between border-t border-[#e8e4dc] pt-3">
                <div>
                  <p className="font-display text-[19px] leading-none text-[#151413]">{rev.name}</p>
                  <p className="mt-1 text-[11px] uppercase tracking-[0.14em] text-[#66625c]">
                    {rev.loc}
                  </p>
                </div>
                <CheckCircle2 className="h-4 w-4 text-[#66625c]" aria-label="Verified buyer" />
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
