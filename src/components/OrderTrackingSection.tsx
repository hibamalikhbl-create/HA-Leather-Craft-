import { useEffect, useState } from 'react';
import { Check, Loader2, PackageCheck, RefreshCw, Search, Truck } from 'lucide-react';
import { formatMoney } from '../data/catalog.ts';
import type { Currency, OrderRecord } from '../types.ts';

interface OrderTrackingSectionProps {
  currency: Currency;
  recentOrderNumbers: string[];
  activeTrackingCode: string | null;
}

export function OrderTrackingSection({
  currency,
  recentOrderNumbers,
  activeTrackingCode,
}: OrderTrackingSectionProps) {
  const [queryCode, setQueryCode] = useState('HAL-2026-1042');
  const [order, setOrder] = useState<OrderRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [advancing, setAdvancing] = useState(false);
  const [error, setError] = useState('');

  const fetchOrder = async (code: string) => {
    const clean = code.trim().toUpperCase();
    if (!clean) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(clean)}`);
      const data = await res.json();
      if (!res.ok) {
        setOrder(null);
        setError(data.error || 'Order not found.');
      } else {
        setOrder(data.order);
      }
    } catch {
      setError('Unable to reach order tracking service.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeTrackingCode) {
      setQueryCode(activeTrackingCode);
      fetchOrder(activeTrackingCode);
    } else {
      fetchOrder('HAL-2026-1042');
    }
  }, [activeTrackingCode]);

  const handleAdvanceStage = async () => {
    if (!order || advancing) return;
    setAdvancing(true);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(order.orderNumber)}/advance`, {
        method: 'POST',
      });
      const data = await res.json();
      if (res.ok && data.order) {
        setOrder(data.order);
      }
    } finally {
      setAdvancing(false);
    }
  };

  const quickCodes = Array.from(new Set(['HAL-2026-1042', ...recentOrderNumbers]));

  return (
    <section id="track-order" className="bg-[#faf8f5] py-20 lg:py-24">
      <div className="mx-auto max-w-[1440px] px-6 lg:px-12">
        <div className="mb-10 flex flex-col gap-6 border-b border-[#dedad2] pb-8 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#2a110e]">
              Atelier Production &amp; Dispatch
            </p>
            <h2 className="mt-2 font-display text-[36px] leading-[1.02] text-[#151413] sm:text-[48px]">
              Track Your Order
            </h2>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              fetchOrder(queryCode);
            }}
            className="flex w-full max-w-md gap-2"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#66625c]" />
              <input
                type="text"
                value={queryCode}
                onChange={(e) => setQueryCode(e.target.value.toUpperCase())}
                placeholder="HAL-2026-1042"
                aria-label="Order reference number"
                className="font-mono-tabular h-11 w-full border border-[#d4cfc7] bg-white pr-3 pl-10 text-[13px] text-[#151413]"
              />
            </div>
            <button
              type="submit"
              className="min-h-[44px] bg-[#151413] px-5 text-[12px] font-medium text-white hover:bg-[#2a110e]"
            >
              Track
            </button>
          </form>
        </div>

        {/* Recent / Sample Order Quick Tabs */}
        <div className="mb-6 flex flex-wrap items-center gap-2">
          <span className="text-[11px] uppercase tracking-[0.14em] text-[#66625c]">
            Orders:
          </span>
          {quickCodes.map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => {
                setQueryCode(code);
                fetchOrder(code);
              }}
              className={`font-mono-tabular min-h-[34px] px-3 text-[11px] transition-colors ${
                order?.orderNumber === code
                  ? 'bg-[#151413] text-white'
                  : 'border border-[#dedad2] bg-white text-[#151413] hover:border-[#151413]'
              }`}
            >
              {code}
            </button>
          ))}
        </div>

        {loading && (
          <div className="flex items-center gap-2 border border-[#dedad2] bg-white p-8 text-[13px] text-[#66625c]">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Loading live atelier status...</span>
          </div>
        )}

        {error && !loading && (
          <div className="border border-[#dedad2] bg-white p-8 text-[13px] text-[#2a110e]">
            {error}
          </div>
        )}

        {order && !loading && (
          <div className="grid grid-cols-[minmax(0,1fr)] gap-8 border border-[#dedad2] bg-white p-6 lg:grid-cols-[1.3fr_0.9fr] lg:p-8">
            {/* Timeline */}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#e8e4dc] pb-5">
                <div>
                  <div className="flex items-center gap-2.5">
                    <PackageCheck className="h-5 w-5 text-[#2a110e]" />
                    <h3 className="font-mono-tabular text-[18px] font-semibold text-[#151413]">
                      {order.orderNumber}
                    </h3>
                  </div>
                  <p className="mt-1 text-[12px] text-[#66625c]">
                    {order.courier} · Waybill{' '}
                    <span className="font-mono-tabular text-[#151413]">{order.trackingCode}</span>{' '}
                    · Est. {order.estimatedDelivery}
                  </p>
                </div>

                {order.status !== 'delivered' && (
                  <button
                    type="button"
                    onClick={handleAdvanceStage}
                    disabled={advancing}
                    className="inline-flex min-h-[38px] items-center gap-1.5 border border-[#dedad2] bg-[#faf8f5] px-3.5 text-[11px] font-medium text-[#151413] hover:border-[#151413]"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${advancing ? 'animate-spin' : ''}`} />
                    <span>Advance Workshop Stage</span>
                  </button>
                )}
              </div>

              <ol className="mt-6 space-y-5">
                {order.events.map((ev) => (
                  <li key={ev.stage} className="flex gap-4">
                    <div className="flex flex-col items-center">
                      <span
                        className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border text-[11px] font-semibold ${
                          ev.completed
                            ? 'border-[#151413] bg-[#151413] text-white'
                            : 'border-[#d4cfc7] bg-white text-[#66625c]'
                        }`}
                      >
                        {ev.completed ? <Check className="h-3.5 w-3.5" /> : ev.stage}
                      </span>
                      {ev.stage < 5 && (
                        <span
                          className={`mt-1 h-full w-px ${
                            ev.completed ? 'bg-[#151413]' : 'bg-[#e8e4dc]'
                          }`}
                        />
                      )}
                    </div>

                    <div className="min-w-0 flex-1 pb-2">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h4
                          className={`text-[14px] font-medium ${
                            ev.completed ? 'text-[#151413]' : 'text-[#66625c]'
                          }`}
                        >
                          {ev.title}
                        </h4>
                        <span className="font-mono-tabular text-[11px] text-[#66625c]">
                          {ev.timestamp}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[12px] text-[#66625c]">{ev.location}</p>
                      <p className="mt-1 text-[12px] text-[#66625c]/90">{ev.detail}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            {/* Receipt & Destination */}
            <div className="min-w-0 border-t border-[#e8e4dc] pt-6 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
              <div className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.14em] text-[#66625c]">
                <Truck className="h-4 w-4 text-[#2a110e]" />
                <span>Shipment &amp; Pieces</span>
              </div>

              <div className="mt-4 border border-[#e8e4dc] bg-[#faf8f5] p-4 text-[12px]">
                <p className="font-medium text-[#151413]">{order.shipping.fullName}</p>
                <p className="mt-1 text-[#66625c]">
                  {order.shipping.address}, {order.shipping.city}, {order.shipping.country}
                </p>
                <p className="mt-1 text-[#66625c]">{order.shipping.phone}</p>
                <p className="mt-2 border-t border-[#e8e4dc] pt-2 text-[11px] text-[#2a110e]">
                  Payment: {order.payment.brand}
                  {order.payment.last4 ? ` •••• ${order.payment.last4}` : ''} · Ref{' '}
                  <span className="font-mono-tabular">{order.payment.reference}</span>
                </p>
              </div>

              <ul className="mt-4 divide-y divide-[#e8e4dc]">
                {order.items.map((item) => (
                  <li key={item.cartKey} className="flex items-center gap-3 py-3">
                    <img
                      src={item.image}
                      alt={item.name}
                      loading="lazy"
                      decoding="async"
                      className="h-12 w-10 bg-[#f4f1ec] object-contain p-1 mix-blend-multiply"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12px] font-medium text-[#151413]">{item.name}</p>
                      <p className="text-[11px] text-[#66625c]">
                        {item.option}
                        {item.monogram ? ` · Monogram ${item.monogram}` : ''} × {item.quantity}
                      </p>
                    </div>
                    <span className="font-mono-tabular text-[12px] text-[#151413]">
                      {formatMoney(
                        item.unitPkr * item.quantity,
                        currency,
                        item.unitUsd * item.quantity
                      )}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="mt-3 border-t border-[#dedad2] pt-3 text-[13px]">
                <div className="flex justify-between font-semibold text-[#151413]">
                  <span>Total Paid</span>
                  <span className="font-mono-tabular">
                    {formatMoney(order.totalPkr, currency, order.totalUsd)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
