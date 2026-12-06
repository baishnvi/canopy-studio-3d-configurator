import {
  ArrowRight,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import type { ShopifyCart } from '../../types';
import { Modal } from '../ui/Modal';
import { formatCurrency } from '../../lib/format';
import { FRAMES, getSize, PANEL_DEFS, WALL_ORDER } from '../../config/product';

interface CartModalProps {
  open: boolean;
  cart: ShopifyCart | null;
  onClose: () => void;
  onCheckout: () => void;
}

export function CartModal({ open, cart, onClose, onCheckout }: CartModalProps) {
  if (!cart) return null;
  const size = getSize(cart.config.size);
  const frame = FRAMES.find((item) => item.id === cart.config.frame);
  const walls = WALL_ORDER.filter((id) => cart.config.panels[id].mode !== 'none');
  const properties = Object.entries(cart.line.properties).filter(
    ([key]) => key !== 'Configuration JSON',
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      wide
      title="Added to your cart"
      subtitle={`${size.label} custom canopy · ${cart.quote.quoteId}`}
      footer={
        <div className="cart-modal__footer">
          <button type="button" className="button button--ghost" onClick={onClose}>
            Keep designing
          </button>
          <div className="cart-modal__footer-right">
            {cart.pdfUrl ? (
              <a className="button button--secondary" href={cart.pdfUrl} target="_blank" rel="noreferrer">
                <Download size={16} /> Open production PDF
              </a>
            ) : null}
            <button type="button" className="button button--primary" onClick={onCheckout}>
              <ShoppingBag size={16} /> Go to checkout
              <ArrowRight size={15} />
            </button>
          </div>
        </div>
      }
    >
      <div className="cart-modal">
        <div className="cart-modal__preview">
          <div className="cart-modal__preview-frame">
            {cart.previewUrl ? (
              <img src={cart.previewUrl} alt={`${size.label} custom canopy preview`} />
            ) : (
              <div className="cart-modal__preview-empty">Preview stored with your cart</div>
            )}
          </div>
          <div className="cart-modal__badges">
            <span>
              <CheckCircle2 size={13} /> Configuration locked
            </span>
            <span>
              <FileText size={13} /> PDF attached
            </span>
            <span>
              <ShieldCheck size={13} /> Server-validated price
            </span>
          </div>
          <p className="cart-modal__hint">
            This is a mock Shopify cart. The same payload shape is accepted by the Shopify Cart API;
            swap the adapter to create a real cart and checkout.
          </p>
        </div>

        <div className="cart-modal__details">
          <div className="cart-line">
            <div>
              <span className="eyebrow">Line item</span>
              <h3>{cart.line.title}</h3>
              <p>
                {frame?.label} · {cart.config.canopyColor.toUpperCase()} · Qty {cart.line.quantity}
              </p>
            </div>
            <strong>{formatCurrency(cart.quote.total)}</strong>
          </div>

          <div className="cart-modal__chips">
            <span className="chip">{size.label}</span>
            <span className="chip">{frame?.label}</span>
            <span className="chip">{walls.length} wall{walls.length === 1 ? '' : 's'}</span>
            {walls.map((id) => (
              <span key={id} className="chip chip--muted">
                {PANEL_DEFS[id].shortLabel}: {cart.config.panels[id].mode} /{' '}
                {cart.config.panels[id].printSide}
              </span>
            ))}
          </div>

          <div className="cart-properties">
            <div className="cart-properties__head">
              <span>Shopify line item properties</span>
              <span>{properties.length} fields</span>
            </div>
            {properties.map(([key, value]) => (
              <div key={key} className="cart-property">
                <span>{key}</span>
                <strong title={value}>{value}</strong>
              </div>
            ))}
          </div>

          <div className="cart-modal__handoff">
            <Sparkles size={16} />
            <div>
              <strong>Production handoff ready</strong>
              <p>
                Variant <code>{cart.line.variantId.split('/').pop()}</code> · cart{' '}
                <code>{cart.cartId.split('/').pop()}</code> · PDF and preview are stored server-side
                and linked from the line item.
              </p>
            </div>
          </div>

          {cart.pdfUrl ? (
            <a className="cart-modal__pdf" href={cart.pdfUrl} target="_blank" rel="noreferrer">
              <FileText size={18} />
              <span>
                <strong>Production summary PDF</strong>
                <small>Configuration, pricing, artwork previews and structured JSON</small>
              </span>
              <ExternalLink size={15} />
            </a>
          ) : null}
        </div>
      </div>
    </Modal>
  );
}
