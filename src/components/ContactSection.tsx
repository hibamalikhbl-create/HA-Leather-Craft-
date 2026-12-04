import { useState } from 'react';
import { Check, Instagram, Loader2, Mail, MapPin, Phone, Send } from 'lucide-react';

export function ContactSection() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [interest, setInterest] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSending(true);
    const fields = new URLSearchParams({
      'form-name': 'inquiry',
      'bot-field': '',
      subject: `Atelier inquiry from ${name.trim()}`,
      name: name.trim(),
      email: email.trim(),
      interest: interest.trim(),
      message: message.trim(),
    });
    try {
      const res = await fetch('/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: fields.toString(),
      });
      if (!res.ok) {
        setError(
          'We could not send that from the site. Email haleathercraft@gmail.com or WhatsApp +92 304 202 4555 and the atelier will reply directly.'
        );
        return;
      }
      setSent(true);
      setName('');
      setEmail('');
      setInterest('');
      setMessage('');
    } catch {
      setError(
        'We could not send that from the site. Email haleathercraft@gmail.com or WhatsApp +92 304 202 4555 and the atelier will reply directly.'
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <section id="contact" className="border-t border-[#dedad2] bg-white py-20 lg:py-24">
      <div className="mx-auto grid max-w-[1440px] gap-12 px-6 md:grid-cols-2 lg:px-12">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#2a110e]">
            Get in Touch
          </p>
          <h2 className="mt-3 font-display text-[36px] leading-[1.06] text-[#151413] sm:text-[46px]">
            Whether it&apos;s one wallet or a thousand — we&apos;re here.
          </h2>
          <p className="mt-4 max-w-md text-[14px] leading-relaxed text-[#66625c]">
            For custom leather orders, corporate bulk inquiries, monogram requests, or lifetime
            stitch repair — reach our Karachi studio directly.
          </p>

          <div className="mt-8 space-y-4">
            <a
              href="mailto:haleathercraft@gmail.com"
              className="flex items-center gap-4 border border-[#e8e4dc] bg-[#faf8f5] p-4 transition-colors hover:border-[#151413]"
            >
              <Mail className="h-5 w-5 text-[#2a110e]" />
              <div>
                <p className="text-[10px] uppercase tracking-[0.16em] text-[#66625c]">Email</p>
                <p className="text-[14px] font-medium text-[#151413]">haleathercraft@gmail.com</p>
              </div>
            </a>

            <a
              href="tel:+923042024555"
              className="flex items-center gap-4 border border-[#e8e4dc] bg-[#faf8f5] p-4 transition-colors hover:border-[#151413]"
            >
              <Phone className="h-5 w-5 text-[#2a110e]" />
              <div>
                <p className="text-[10px] uppercase tracking-[0.16em] text-[#66625c]">
                  Pakistan · WhatsApp &amp; Atelier Line
                </p>
                <p className="font-mono-tabular text-[14px] font-medium text-[#151413]">
                  +92 304 202 4555
                </p>
              </div>
            </a>

            <a
              href="tel:+13468740583"
              className="flex items-center gap-4 border border-[#e8e4dc] bg-[#faf8f5] p-4 transition-colors hover:border-[#151413]"
            >
              <Phone className="h-5 w-5 text-[#2a110e]" />
              <div>
                <p className="text-[10px] uppercase tracking-[0.16em] text-[#66625c]">
                  USA · Direct Line
                </p>
                <p className="font-mono-tabular text-[14px] font-medium text-[#151413]">
                  +1 (346) 874 0583
                </p>
              </div>
            </a>

            <a
              href="https://www.instagram.com/haleathercraft/"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-4 border border-[#e8e4dc] bg-[#faf8f5] p-4 transition-colors hover:border-[#151413]"
            >
              <Instagram className="h-5 w-5 text-[#2a110e]" />
              <div>
                <p className="text-[10px] uppercase tracking-[0.16em] text-[#66625c]">
                  Instagram · Celebrity Reels &amp; Atelier Feed
                </p>
                <p className="text-[14px] font-medium text-[#151413]">@haleathercraft</p>
              </div>
            </a>

            <div className="flex items-center gap-4 border border-[#e8e4dc] bg-[#faf8f5] p-4">
              <MapPin className="h-5 w-5 text-[#2a110e]" />
              <div>
                <p className="text-[10px] uppercase tracking-[0.16em] text-[#66625c]">Atelier</p>
                <p className="text-[14px] font-medium text-[#151413]">Karachi, Pakistan</p>
              </div>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="border border-[#dedad2] bg-[#faf8f5] p-6 sm:p-8">
          <h3 className="font-display text-[28px] text-[#151413]">Send an Atelier Inquiry</h3>
          <p className="mt-1 text-[13px] text-[#66625c]">
            We respond promptly during Karachi studio hours.
          </p>

          {error && (
            <p className="mt-4 border border-[#2a110e]/30 bg-white px-4 py-2.5 text-[12px] text-[#2a110e]">
              {error}
            </p>
          )}

          {sent ? (
            <div className="mt-6 border border-[#dedad2] bg-white p-6 text-center">
              <Check className="mx-auto h-8 w-8 text-[#2a110e]" />
              <p className="mt-2 font-display text-[24px] text-[#151413]">Inquiry Received</p>
              <p className="mt-1 text-[13px] text-[#66625c]">
                Thank you. Our Karachi atelier team will reply to your email shortly.
              </p>
              <button
                type="button"
                onClick={() => setSent(false)}
                className="mt-4 text-[12px] font-medium text-[#151413] underline underline-offset-4"
              >
                Send another message
              </button>
            </div>
          ) : (
            <div className="mt-6 space-y-4">
              <input
                required
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name *"
                className="h-11 w-full border border-[#d4cfc7] bg-white px-3.5 text-[13px]"
              />
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email address *"
                className="h-11 w-full border border-[#d4cfc7] bg-white px-3.5 text-[13px]"
              />
              <input
                type="text"
                value={interest}
                onChange={(e) => setInterest(e.target.value)}
                placeholder="Product or custom request (e.g. 50 monogrammed wallets)"
                className="h-11 w-full border border-[#d4cfc7] bg-white px-3.5 text-[13px]"
              />
              <textarea
                required
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Your message *"
                className="w-full border border-[#d4cfc7] bg-white p-3.5 text-[13px]"
              />
              <button
                type="submit"
                disabled={sending}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 bg-[#151413] px-6 text-[12px] font-medium text-white transition-colors hover:bg-[#2a110e]"
              >
                {sending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    <Send className="h-3.5 w-3.5" />
                    <span>Send Atelier Inquiry</span>
                  </>
                )}
              </button>
            </div>
          )}
        </form>
      </div>
    </section>
  );
}
