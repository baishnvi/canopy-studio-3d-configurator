import { useRef } from 'react';
import {
  AlertCircle,
  Check,
  ChevronDown,
  Download,
  FileJson,
  Loader2,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Truck,
  Upload,
} from 'lucide-react';
import { useConfigurator } from '../../state/configuratorStore';
import { formatCurrency } from '../../lib/format';
import { FRAMES, getSize, PANEL_DEFS, WALL_ORDER } from '../../config/product';

interface SummaryPanelProps {
  onAddToCart: () => void;
  onDownloadPdf: () => void;
  onExport: () => void;
  onImport: (file: File) => void;
  onReset: () => void;
  cartBusy: boolean;
  pdfBusy: boolean;
  compact?: boolean;
}

export function SummaryPanel({
  onAddToCart,
  onDownloadPdf,
  onExport,
  onImport,
  onReset,
  cartBusy,
  pdfBusy,
  compact,
}: SummaryPanelProps) {
  const config = useConfigurator((s) => s.config);
  const quote = useConfigurator((s) => s.quote);
  const quoteStatus = useConfigurator((s) => s.quoteStatus);
  const quoteError = useConfigurator((s) => s.quoteError);
  const refreshQuote = useConfigurator((s) => s.refreshQuote);
  const fileRef = useRef<HTMLInputElement>(null);
  const size = getSize(config.size);
  const frame = FRAMES.find((f) => f.id === config.frame);
  const walls = WALL_ORDER.filter((id) => config.panels[id].mode !== 'none');
  const total = quote?.total ?? 0;
  const disabled = !quote || quoteStatus === 'error';

  return (
    <div className={`summary-panel ${compact ? 'summary-panel--compact' : ''}`}>
      <div className="summary-panel__head">
        <span className="eyebrow">Your configuration</span>
        <h2>{size.label} custom canopy</h2>
        <p>
          {frame?.label} · {config.canopyColor.toUpperCase()}
        </p>
      </div>

      <div className="summary-chips">
        <span className="chip">
          <Check size={12} /> {size.label}
        </span>
        <span className="chip">
          <Check size={12} /> {frame?.label}
        </span>
        {walls.length ? (
          <span className="chip">
            <Check size={12} /> {walls.length} wall{walls.length > 1 ? 's' : ''}
          </span>
        ) : null}
        {config.panels.canopy.design.layers.length ? (
          <span className="chip">
            <Check size={12} /> Canopy artwork
          </span>
        ) : null}
      </div>

      <div className="price-block">
        <div className="price-block__label">
          <span>Estimated total</span>
          {quoteStatus === 'loading' ? (
            <span className="price-block__sync">
              <Loader2 size={12} className="spin" /> Updating
            </span>
          ) : (
            <span className="price-block__sync price-block__sync--ok">
              <ShieldCheck size={12} /> API priced
            </span>
          )}
        </div>
        <div className="price-block__total">
          {quote ? formatCurrency(total) : <span className="price-skeleton" />}
          {quote ? (
            <small>
              {quote.quantity > 1
                ? `for ${quote.quantity} units · ${formatCurrency(quote.unitTotal ?? Math.round(quote.total / quote.quantity))} each`
                : 'per tent, before shipping'}
            </small>
          ) : null}
        </div>
        {quote ? (
          <div className="price-block__meta">
            <span>
              <Truck size={13} /> {quote.leadTime}
            </span>
            <span>{quote.sku}</span>
          </div>
        ) : null}
      </div>

      {quoteStatus === 'error' ? (
        <div className="quote-error">
          <AlertCircle size={16} />
          <div>
            <strong>Pricing service unavailable</strong>
            <p>{quoteError}</p>
            <button type="button" onClick={refreshQuote}>
              <RefreshCw size={13} /> Retry
            </button>
          </div>
        </div>
      ) : null}

      {quote ? (
        <details className="price-breakdown" open={!compact}>
          <summary>
            <span>Price breakdown</span>
            <ChevronDown size={15} />
          </summary>
          <div className="price-breakdown__lines">
            {quote.lines.map((line) => (
              <div
                key={line.id}
                className={`price-line ${line.category === 'discount' ? 'price-line--discount' : ''}`}
              >
                <span>{line.label}</span>
                <span>{line.amount < 0 ? `−${formatCurrency(Math.abs(line.amount))}` : formatCurrency(line.amount)}</span>
              </div>
            ))}
            <div className="price-line price-line--total">
              <span>Total</span>
              <span>{formatCurrency(quote.total)}</span>
            </div>
          </div>
        </details>
      ) : null}

      <div className="summary-actions">
        <button
          type="button"
          className="button button--primary button--large"
          onClick={onAddToCart}
          disabled={disabled || cartBusy}
        >
          {cartBusy ? <Loader2 size={17} className="spin" /> : <ShoppingBag size={17} />}
          {cartBusy ? 'Preparing cart…' : 'Add to cart'}
        </button>
        <button
          type="button"
          className="button button--secondary button--large"
          onClick={onDownloadPdf}
          disabled={pdfBusy || !quote}
        >
          {pdfBusy ? <Loader2 size={17} className="spin" /> : <Download size={17} />}
          {pdfBusy ? 'Building PDF…' : 'Production PDF'}
        </button>
      </div>

      <div className="summary-utility">
        <button type="button" onClick={onExport}>
          <FileJson size={14} /> Save config
        </button>
        <button type="button" onClick={() => fileRef.current?.click()}>
          <Upload size={14} /> Import
        </button>
        <button type="button" onClick={onReset}>
          <RotateCcw size={14} /> Reset
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) onImport(file);
            event.target.value = '';
          }}
        />
      </div>

      <div className="summary-trust">
        <span>
          <ShieldCheck size={13} /> Mock Shopify checkout
        </span>
        <span>
          <Check size={13} /> PDF attached to cart
        </span>
      </div>

      {!compact ? (
        <div className="summary-note">
          <strong>Production-ready handoff</strong>
          <p>
            The final configuration, panel previews and price are stored as structured data and sent to the
            Shopify cart adapter — not scraped from the UI.
          </p>
        </div>
      ) : null}
    </div>
  );
}
