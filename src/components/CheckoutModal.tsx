import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CreditCard,
  Loader2,
  Lock,
  Smartphone,
  Truck,
  X,
} from 'lucide-react';
import { formatMoney, PKR_PER_USD } from '../data/catalog.ts';
import { submitNetlifyOrderForm, whatsAppOrderUrl } from '../orderAlerts.ts';
import type { CartItem, Currency, OrderRecord, PaymentMethod, ShippingDetails } from '../types.ts';

interface CheckoutModalProps {
  open: boolean;
  currency: Currency;
  items: CartItem[];
  onClose: () => void;
  onOrderComplete: (order: OrderRecord) => void;
  onTrackOrder: (orderNumber: string) => void;
}

export function CheckoutModal({
  open,
  currency,
  items,
  onClose,
  onOrderComplete,
  onTrackOrder,
}: CheckoutModalProps) {
  const [step, setStep] = useState<'shipping' | 'payment' | 'confirmed'>('shipping');
  const [shipping, setShipping] = useState<ShippingDetails>({
    fullName: '',
    email: '',
    phone: '',
    address: '',
    city: 'Karachi',
    country: 'Pakistan',
    postalCode: '',
    deliveryNotes: '',
  });

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('card');
  const [cardHolder, setCardHolder] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvc, setCvc] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);

  if (!open) return null;

  const subtotalPkr = items.reduce((s, i) => s + i.unitPkr * i.quantity, 0);
  const subtotalUsd = items.reduce((s, i) => s + i.unitUsd * i.quantity, 0);
  const discountPkr = items.reduce(
    (s, i) =>
      s + (i.discountPercent ? Math.round((i.unitPkr * i.quantity * i.discountPercent) / 100) : 0),
    0
  );
  const discountUsd = items.reduce(
    (s, i) =>
      s + (i.discountPercent ? Math.round((i.unitUsd * i.quantity * i.discountPercent) / 100) : 0),
    0
  );

  const netPkr = Math.max(0, subtotalPkr - discountPkr);
  const isPakistan = shipping.country.trim().toLowerCase() === 'pakistan';
  const shippingUsd = isPakistan ? 0 : 30;
  const shippingPkr = shippingUsd * PKR_PER_USD;
  const totalPkr = netPkr + shippingPkr;
  const totalUsd = Math.max(1, subtotalUsd - discountUsd + shippingUsd);

  const formatCardInput = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 16);
    return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
  };

  const formatExpiryInput = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 4);
    if (digits.length <= 2) return digits;
    return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  };

  const handleShippingNext = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (
      shipping.fullName.trim().length < 2 ||
      !shipping.email.includes('@') ||
      shipping.phone.trim().length < 6 ||
      shipping.address.trim().length < 4 ||
      shipping.city.trim().length < 2
    ) {
      setError('Please fill in your name, valid email, phone, street address, and city.');
      return;
    }
    setStep('payment');
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const intentRes = await fetch('/api/payments/create-intent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          method: paymentMethod,
          cardHolder,
          cardNumber,
          expiry,
          cvc,
        }),
      });
      const intentData = await intentRes.json();
      if (!intentRes.ok) {
        setError(intentData.error || 'Payment verification failed.');
        setSubmitting(false);
        return;
      }

      const orderRes = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items,
          currency,
          shipping,
          paymentToken: intentData.paymentToken,
        }),
      });
      const orderData = await orderRes.json();
      if (!orderRes.ok) {
        setError(orderData.error || 'Could not place order.');
        setSubmitting(false);
        return;
      }

      setConfirmedOrder(orderData.order);
      setStep('confirmed');
      onOrderComplete(orderData.order);
      void submitNetlifyOrderForm(orderData.order);
    } catch {
      setError('Network error while securing your order. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const resetAndClose = () => {
    setStep('shipping');
    setError('');
    setConfirmedOrder(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget && step !== 'confirmed') resetAndClose();
      }}
    >
      <div className="relative max-h-[92vh] w-full max-w-3xl overflow-y-auto border border-[#dedad2] bg-white">
        {/* Top Header */}
        <div className="flex items-center justify-between border-b border-[#dedad2] px-6 py-4">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-[#2a110e]" />
            <span className="text-[12px] font-semibold uppercase tracking-[0.16em] text-[#151413]">
              HA Leather Craft · Secure Checkout
            </span>
          </div>
          <button
            type="button"
            aria-label="Close checkout"
            onClick={resetAndClose}
            className="grid h-9 w-9 place-items-center text-[#151413] hover:bg-[#f4f1ec]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {step !== 'confirmed' ? (
          <div className="grid md:grid-cols-[1.25fr_0.9fr]">
            {/* Left Form */}
            <div className="p-6 md:p-8">
              <div className="mb-6 flex items-center gap-4 text-[12px]">
                <span
                  className={
                    step === 'shipping' ? 'font-semibold text-[#151413]' : 'text-[#66625c]'
                  }
                >
                  01. Delivery Details
                </span>
                <span className="text-[#dedad2]">/</span>
                <span
                  className={
                    step === 'payment' ? 'font-semibold text-[#151413]' : 'text-[#66625c]'
                  }
                >
                  02. Payment
                </span>
              </div>

              {error && (
                <div
                  role="alert"
                  className="mb-4 border border-[#2a110e]/30 bg-[#faf8f5] px-4 py-3 text-[12px] text-[#2a110e]"
                >
                  {error}
                </div>
              )}

              {step === 'shipping' && (
                <form onSubmit={handleShippingNext} className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-[11px] font-medium text-[#66625c]">
                        Full Name *
                      </label>
                      <input
                        required
                        type="text"
                        value={shipping.fullName}
                        onChange={(e) => setShipping({ ...shipping, fullName: e.target.value })}
                        placeholder="Amina Tariq"
                        className="mt-1 h-10 w-full border border-[#d4cfc7] px-3 text-[13px]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#66625c]">
                        Email Address *
                      </label>
                      <input
                        required
                        type="email"
                        value={shipping.email}
                        onChange={(e) => setShipping({ ...shipping, email: e.target.value })}
                        placeholder="amina@example.com"
                        className="mt-1 h-10 w-full border border-[#d4cfc7] px-3 text-[13px]"
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-[11px] font-medium text-[#66625c]">
                        Phone / WhatsApp *
                      </label>
                      <input
                        required
                        type="tel"
                        value={shipping.phone}
                        onChange={(e) => setShipping({ ...shipping, phone: e.target.value })}
                        placeholder="+92 300 0000000"
                        className="mt-1 h-10 w-full border border-[#d4cfc7] px-3 text-[13px]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#66625c]">
                        Country *
                      </label>
                      <select
                        value={shipping.country}
                        onChange={(e) => setShipping({ ...shipping, country: e.target.value })}
                        className="mt-1 h-10 w-full border border-[#d4cfc7] bg-white px-3 text-[13px]"
                      >
                        <option value="Pakistan">Pakistan (Free Delivery)</option>
                        <option value="United Arab Emirates">United Arab Emirates</option>
                        <option value="United Kingdom">United Kingdom</option>
                        <option value="United States">United States</option>
                        <option value="Canada">Canada</option>
                        <option value="Saudi Arabia">Saudi Arabia</option>
                        <option value="International">Other Worldwide</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-[#66625c]">
                      Street Address *
                    </label>
                    <input
                      required
                      type="text"
                      value={shipping.address}
                      onChange={(e) => setShipping({ ...shipping, address: e.target.value })}
                      placeholder="House / Suite, Street, Sector"
                      className="mt-1 h-10 w-full border border-[#d4cfc7] px-3 text-[13px]"
                    />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-[11px] font-medium text-[#66625c]">City *</label>
                      <input
                        required
                        type="text"
                        value={shipping.city}
                        onChange={(e) => setShipping({ ...shipping, city: e.target.value })}
                        placeholder="Karachi"
                        className="mt-1 h-10 w-full border border-[#d4cfc7] px-3 text-[13px]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#66625c]">
                        Postal Code
                      </label>
                      <input
                        type="text"
                        value={shipping.postalCode}
                        onChange={(e) => setShipping({ ...shipping, postalCode: e.target.value })}
                        placeholder="75500"
                        className="mt-1 h-10 w-full border border-[#d4cfc7] px-3 text-[13px]"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="mt-2 flex min-h-[48px] w-full items-center justify-center gap-2 bg-[#151413] text-[12px] font-medium text-white hover:bg-[#2a110e]"
                  >
                    <span>Continue to Payment</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </form>
              )}

              {step === 'payment' && (
                <form onSubmit={handlePlaceOrder} className="space-y-5">
                  <button
                    type="button"
                    onClick={() => setStep('shipping')}
                    className="inline-flex items-center gap-1.5 text-[12px] text-[#66625c] hover:text-[#151413]"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Edit delivery address</span>
                  </button>

                  {/* Payment Method Selector */}
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('card')}
                      className={`flex flex-col items-center gap-1.5 border p-3 text-[11px] font-medium transition-colors ${
                        paymentMethod === 'card'
                          ? 'border-[#151413] bg-[#faf8f5] text-[#151413]'
                          : 'border-[#dedad2] text-[#66625c]'
                      }`}
                    >
                      <CreditCard className="h-4 w-4" />
                      <span>Card</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('express')}
                      className={`flex flex-col items-center gap-1.5 border p-3 text-[11px] font-medium transition-colors ${
                        paymentMethod === 'express'
                          ? 'border-[#151413] bg-[#faf8f5] text-[#151413]'
                          : 'border-[#dedad2] text-[#66625c]'
                      }`}
                    >
                      <Smartphone className="h-4 w-4" />
                      <span>Express Pay</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('cod')}
                      className={`flex flex-col items-center gap-1.5 border p-3 text-[11px] font-medium transition-colors ${
                        paymentMethod === 'cod'
                          ? 'border-[#151413] bg-[#faf8f5] text-[#151413]'
                          : 'border-[#dedad2] text-[#66625c]'
                      }`}
                    >
                      <Truck className="h-4 w-4" />
                      <span>Cash on Delivery</span>
                    </button>
                  </div>

                  {paymentMethod === 'card' && (
                    <div className="space-y-3 border border-[#e8e4dc] bg-[#faf8f5] p-4">
                      <div>
                        <label className="block text-[11px] font-medium text-[#66625c]">
                          Cardholder Name
                        </label>
                        <input
                          required
                          type="text"
                          value={cardHolder}
                          onChange={(e) => setCardHolder(e.target.value)}
                          placeholder="Name on card"
                          className="mt-1 h-10 w-full border border-[#d4cfc7] bg-white px-3 text-[13px]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-[#66625c]">
                          Card Number
                        </label>
                        <input
                          required
                          inputMode="numeric"
                          value={cardNumber}
                          onChange={(e) => setCardNumber(formatCardInput(e.target.value))}
                          placeholder="4532 •••• •••• ••••"
                          className="mt-1 h-10 w-full border border-[#d4cfc7] bg-white px-3 font-mono-tabular text-[13px]"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-medium text-[#66625c]">
                            Expiry (MM/YY)
                          </label>
                          <input
                            required
                            inputMode="numeric"
                            value={expiry}
                            onChange={(e) => setExpiry(formatExpiryInput(e.target.value))}
                            placeholder="08/29"
                            className="mt-1 h-10 w-full border border-[#d4cfc7] bg-white px-3 font-mono-tabular text-[13px]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-[#66625c]">
                            Security Code
                          </label>
                          <input
                            required
                            inputMode="numeric"
                            maxLength={4}
                            value={cvc}
                            onChange={(e) => setCvc(e.target.value.replace(/\D/g, '').slice(0, 4))}
                            placeholder="123"
                            className="mt-1 h-10 w-full border border-[#d4cfc7] bg-white px-3 font-mono-tabular text-[13px]"
                          />
                        </div>
                      </div>
                      <p className="text-[11px] text-[#66625c]">
                        Encrypted tokenization. Raw card numbers are never stored on our servers.
                      </p>
                    </div>
                  )}

                  {paymentMethod === 'express' && (
                    <div className="border border-[#e8e4dc] bg-[#faf8f5] p-4 text-[13px] text-[#151413]">
                      Instant encrypted wallet authorization for{' '}
                      <span className="font-semibold">{shipping.email}</span>. Total authorized:{' '}
                      <span className="font-mono-tabular font-semibold">
                        {formatMoney(totalPkr, currency, totalUsd)}
                      </span>
                      .
                    </div>
                  )}

                  {paymentMethod === 'cod' && (
                    <div className="border border-[#e8e4dc] bg-[#faf8f5] p-4 text-[13px] text-[#151413]">
                      Pay{' '}
                      <span className="font-mono-tabular font-semibold">
                        {formatMoney(totalPkr, currency, totalUsd)}
                      </span>{' '}
                      upon courier delivery. Our Karachi studio confirms COD orders via WhatsApp at{' '}
                      <span className="font-medium">{shipping.phone}</span>.
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex min-h-[50px] w-full items-center justify-center gap-2 bg-[#151413] text-[12px] font-medium text-white transition-colors hover:bg-[#2a110e] disabled:opacity-60"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Authorizing &amp; Confirming...</span>
                      </>
                    ) : (
                      <>
                        <Lock className="h-3.5 w-3.5" />
                        <span>
                          Complete Order — {formatMoney(totalPkr, currency, totalUsd)}
                        </span>
                      </>
                    )}
                  </button>
                </form>
              )}
            </div>

            {/* Right Order Summary */}
            <div className="border-t border-[#dedad2] bg-[#faf8f5] p-6 md:border-t-0 md:border-l">
              <h3 className="font-display text-[22px] text-[#151413]">Order Summary</h3>
              <ul className="mt-4 max-h-64 divide-y divide-[#e8e4dc] overflow-y-auto">
                {items.map((item) => (
                  <li key={item.cartKey} className="flex items-center gap-3 py-3">
                    <img
                      src={item.image}
                      alt={item.name}
                      loading="lazy"
                      decoding="async"
                      className="h-12 w-10 shrink-0 bg-white object-contain p-1 mix-blend-multiply"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12px] font-medium text-[#151413]">{item.name}</p>
                      <p className="text-[11px] text-[#66625c]">
                        {item.option}
                        {item.finish ? ` · ${item.finish}` : ''}
                        {item.stitchTone ? ` · ${item.stitchTone}` : ''}
                        {item.monogram ? ` · ${item.monogram}` : ''} × {item.quantity}
                      </p>
                    </div>
                    <span className="font-mono-tabular text-[12px] text-[#151413]">
                      {formatMoney(item.unitPkr * item.quantity, currency, item.unitUsd * item.quantity)}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="mt-4 space-y-2 border-t border-[#dedad2] pt-4 text-[12px]">
                <div className="flex justify-between text-[#66625c]">
                  <span>Subtotal</span>
                  <span className="font-mono-tabular">
                    {formatMoney(subtotalPkr, currency, subtotalUsd)}
                  </span>
                </div>
                {discountPkr > 0 && (
                  <div className="flex justify-between text-[#2a110e]">
                    <span>Ensemble Savings (10%)</span>
                    <span className="font-mono-tabular">
                      −{formatMoney(discountPkr, currency, discountUsd)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-[#66625c]">
                  <span>Shipping ({isPakistan ? 'TCS Free' : 'DHL Express'})</span>
                  <span className="font-mono-tabular">
                    {shippingPkr === 0
                      ? 'Free'
                      : formatMoney(shippingPkr, currency, shippingUsd)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-[#dedad2] pt-2.5 text-[15px] font-semibold text-[#151413]">
                  <span>Total</span>
                  <span className="font-mono-tabular">
                    {formatMoney(totalPkr, currency, totalUsd)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        ) : (
          confirmedOrder && (
            <div className="p-8 text-center sm:p-10">
              <CheckCircle2 className="mx-auto h-12 w-12 stroke-[1.4] text-[#2a110e]" />
              <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#66625c]">
                Order Confirmed
              </p>
              <h3 className="mt-2 font-display text-[36px] leading-tight text-[#151413]">
                Thank you, {confirmedOrder.shipping.fullName}
              </h3>
              <p className="mx-auto mt-2 max-w-md text-[13px] leading-relaxed text-[#66625c]">
                Our Karachi leather artisans have received your order. Use your order number below
                to follow every stage from hide selection to courier delivery.
              </p>

              <div className="mx-auto mt-6 grid max-w-lg grid-cols-2 gap-4 border border-[#dedad2] bg-[#faf8f5] p-4 text-left sm:grid-cols-3">
                <div>
                  <span className="block text-[10px] uppercase tracking-[0.16em] text-[#66625c]">
                    Order Number
                  </span>
                  <span className="font-mono-tabular mt-1 block text-[14px] font-semibold text-[#151413]">
                    {confirmedOrder.orderNumber}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase tracking-[0.16em] text-[#66625c]">
                    Courier Waybill
                  </span>
                  <span className="font-mono-tabular mt-1 block text-[13px] text-[#151413]">
                    {confirmedOrder.trackingCode}
                  </span>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <span className="block text-[10px] uppercase tracking-[0.16em] text-[#66625c]">
                    Payment
                  </span>
                  <span className="mt-1 block text-[13px] text-[#151413]">
                    {confirmedOrder.payment.brand}
                    {confirmedOrder.payment.last4 ? ` •••• ${confirmedOrder.payment.last4}` : ''}
                  </span>
                </div>
              </div>

              <div className="mt-6 flex flex-col items-center gap-3">
                <a
                  href={whatsAppOrderUrl(confirmedOrder)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[48px] w-full max-w-lg items-center justify-center bg-[#151413] px-6 text-[12px] font-medium text-white hover:bg-[#2a110e]"
                >
                  Send order on WhatsApp
                </a>
                <div className="flex w-full max-w-lg flex-col justify-center gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={() => {
                    const num = confirmedOrder.orderNumber;
                    resetAndClose();
                    onTrackOrder(num);
                  }}
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 bg-[#151413] px-6 text-[12px] font-medium text-white hover:bg-[#2a110e]"
                >
                  <span>Track Order Live</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={resetAndClose}
                  className="inline-flex min-h-[46px] items-center justify-center border border-[#dedad2] px-6 text-[12px] font-medium text-[#151413] hover:border-[#151413]"
                >
                  Continue Exploring
                </button>
                </div>
              </div>
            </div>
          )
        )}
      </div>
    </div>
  );
}
