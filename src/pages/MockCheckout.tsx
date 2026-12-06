import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Download,
  FileText,
  Loader2,
  Lock,
  PackageCheck,
  ShieldCheck,
  Tent,
  Truck,
} from 'lucide-react';
import { getShopifyCart } from '../services/shopifyApi';
import { formatCurrency } from '../lib/format';
import { FRAMES, getSize, PANEL_DEFS, WALL_ORDER } from '../config/product';
import type { ShopifyCart } from '../types';

type Status = 'loading' | 'ready' | 'error';

export function MockCheckout() {
  const token = new URLSearchParams(window.location.search).get('token') ?? '';
  const [cart, setCart] = useState<ShopifyCart | null>(null);
  const [status, setStatus] = useState<Status>('loading');
  const [error, setError] = useState('');
  const [placing, setPlacing] = useState(false);
  const [placed, setPlaced] = useState(false);

  useEffect(() => {
    if (!token) {
      setStatus('error');
      setError('No cart token was supplied.');
      return;
    }
    let cancelled = false;
    getShopifyCart(token)
      .then((result) => {
        if (cancelled) return;
        setCart(result);
        setStatus('ready');
      })
      .catch((reason: unknown) => {
        if (cancelled) return;
        setStatus('error');
        setError(reason instanceof Error ? reason.message : 'Could not load the cart.');
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const placeOrder = () => {
    setPlacing(true);
    window.setTimeout(() => {
      setPlacing(false);
      setPlaced(true);
    }, 900);
  };

  const size = cart ? getSize(cart.config.size) : null;
  const frame = cart ? FRAMES.find((item) => item.id === cart.config.frame) : null;
  const walls = cart ? WALL_ORDER.filter((id) => cart.config.panels[id].mode !== 'none') : [];

  return (
    <div className="checkout-page">
      <header className="checkout-header">
        <a className="brand" href="/">
          <span className="brand__mark">
            <Tent size={21} />
          </span>
          <span className="brand__copy">
            <strong>Canopy Studio</strong>
            <small>Mock Shopify checkout</small>
          </span>
        </a>
        <span className="checkout-header__secure">
          <Lock size={14} /> Demo checkout — no payment is taken
        </span>
      </header>

      {status === 'loading' ? (
        <div className="checkout-state">
          <Loader2 size={26} className="spin" />
          <strong>Loading your cart…</strong>
          <p>Fetching the configuration, quote and attached production PDF.</p>
        </div>
      ) : null}

      {status === 'error' ? (
        <div className="checkout-state checkout-state--error">
          <ShieldCheck size={26} />
          <strong>Cart unavailable</strong>
          <p>{error}</p>
          <a className="button button--primary" href="/">
            <ArrowLeft size={15} /> Back to the configurator
          </a>
        </div>
      ) : null}

      {status === 'ready' && cart ? (
        <div className="checkout-grid">
          <section className="checkout-main">
            {placed ? (
              <div className="checkout-success">
                <span className="checkout-success__icon">
                  <CheckCircle2 size={30} />
                </span>
                <span className="eyebrow">Order confirmed</span>
                <h1>Your canopy is heading to production.</h1>
                <p>
                  This is a mock checkout, so no payment was charged. In production the same payload is
                  sent to Shopify, the production PDF is attached to the order, and fulfilment receives
                  the structured configuration.
                </p>
                <div className="checkout-success__grid">
                  <div>
                    <span>Order</span>
                    <strong>#CS-{token.slice(0, 6).toUpperCase()}</strong>
                  </div>
                  <div>
                    <span>Items</span>
                    <strong>{cart.line.quantity}</strong>
                  </div>
                  <div>
                    <span>Total</span>
                    <strong>{formatCurrency(cart.quote.total)}</strong>
                  </div>
                  <div>
                    <span>Lead time</span>
                    <strong>{cart.quote.leadTime}</strong>
                  </div>
                </div>
                <div className="checkout-success__actions">
                  <a className="button button--primary" href="/">
                    <Tent size={16} /> Design another tent
                  </a>
                  {cart.pdfUrl ? (
                    <a className="button button--secondary" href={cart.pdfUrl} target="_blank" rel="noreferrer">
                      <Download size={16} /> Production PDF
                    </a>
                  ) : null}
                </div>
              </div>
            ) : (
              <>
                <div className="checkout-section">
                  <div className="checkout-section__head">
                    <h2>Contact & delivery</h2>
                    <span className="badge">Mock details</span>
                  </div>
                  <div className="checkout-form-grid">
                    <label className="field">
                      <span className="field-label">Full name</span>
                      <input defaultValue="Alex Morgan" />
                    </label>
                    <label className="field">
                      <span className="field-label">Company</span>
                      <input defaultValue="Northstar Events" />
                    </label>
                    <label className="field">
                      <span className="field-label">Email</span>
                      <input defaultValue="alex@northstar.example" type="email" />
                    </label>
                    <label className="field">
                      <span className="field-label">Phone</span>
                      <input defaultValue="+91 98765 43210" />
                    </label>
                    <label className="field field--wide">
                      <span className="field-label">Delivery address</span>
                      <input defaultValue="14 Design District, Mumbai, MH 400013" />
                    </label>
                  </div>
                </div>

                <div className="checkout-section">
                  <div className="checkout-section__head">
                    <h2>Payment</h2>
                    <span className="badge badge--yellow">Shopify Payments (demo)</span>
                  </div>
                  <div className="checkout-payment">
                    <div className="checkout-payment__card">
                      <CreditCard size={18} />
                      <div>
                        <strong>Card ending 4242</strong>
                        <span>Expires 12/29 · Visa</span>
                      </div>
                      <CheckCircle2 size={18} />
                    </div>
                    <p>
                      Replace this page with the real <code>checkoutUrl</code> returned by the Shopify
                      Cart API. The configurator already sends the validated configuration, variant ID,
                      quote and production documents.
                    </p>
                  </div>
                </div>

                <div className="checkout-section checkout-section--handoff">
                  <PackageCheck size={20} />
                  <div>
                    <strong>What the order carries into production</strong>
                    <p>
                      Line item properties contain the size, frame, wall modes, print sides, add-ons,
                      configuration hash, PDF link and preview link. The full JSON is stored on the
                      cart line for downstream automation.
                    </p>
                  </div>
                </div>
              </>
            )}
          </section>

          <aside className="checkout-summary">
            <div className="checkout-summary__head">
              <span className="eyebrow">Order summary</span>
              <span>{cart.quote.quoteId}</span>
            </div>

            {cart.previewUrl ? (
              <div className="checkout-summary__preview">
                <img src={cart.previewUrl} alt="Configured tent preview" />
              </div>
            ) : null}

            <div className="checkout-summary__item">
              <div>
                <strong>{cart.line.title}</strong>
                <span>
                  {frame?.label} · {size?.label} · Qty {cart.line.quantity}
                </span>
                <div className="checkout-summary__chips">
                  {walls.map((id) => (
                    <span key={id} className="chip chip--muted">
                      {PANEL_DEFS[id].shortLabel} {cart.config.panels[id].mode}
                    </span>
                  ))}
                </div>
              </div>
              <strong>{formatCurrency(cart.quote.total)}</strong>
            </div>

            <div className="checkout-totals">
              {cart.quote.lines.map((line) => (
                <div key={line.id} className={line.amount < 0 ? 'is-discount' : ''}>
                  <span>{line.label}</span>
                  <span>
                    {line.amount < 0
                      ? `−${formatCurrency(Math.abs(line.amount))}`
                      : formatCurrency(line.amount)}
                  </span>
                </div>
              ))}
              <div className="checkout-totals__total">
                <span>Total</span>
                <strong>{formatCurrency(cart.quote.total)}</strong>
              </div>
            </div>

            <div className="checkout-summary__lead">
              <Truck size={15} />
              <span>
                <strong>{cart.quote.leadTime}</strong>
                <small>Production + shipping estimate</small>
              </span>
            </div>

            {cart.pdfUrl ? (
              <a className="checkout-summary__pdf" href={cart.pdfUrl} target="_blank" rel="noreferrer">
                <FileText size={17} />
                <span>
                  <strong>Production PDF attached</strong>
                  <small>Inspect the full build sheet</small>
                </span>
                <Download size={15} />
              </a>
            ) : null}

            {!placed ? (
              <button
                type="button"
                className="button button--primary button--large checkout-summary__pay"
                onClick={placeOrder}
                disabled={placing}
              >
                {placing ? <Loader2 size={17} className="spin" /> : <Lock size={16} />}
                {placing ? 'Placing order…' : `Place mock order · ${formatCurrency(cart.quote.total)}`}
              </button>
            ) : (
              <div className="checkout-summary__placed">
                <CheckCircle2 size={17} /> Order placed
              </div>
            )}

            <p className="checkout-summary__note">
              <ShieldCheck size={13} /> Server-recomputed price · PDF and preview stored with the cart
            </p>
            <a className="checkout-summary__back" href="/">
              <ArrowLeft size={14} /> Back to configurator
            </a>
          </aside>
        </div>
      ) : null}
    </div>
  );
}
