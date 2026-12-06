import { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Clipboard,
  Code2,
  Copy,
  ExternalLink,
  Layers,
  Monitor,
  Radio,
  RefreshCw,
  Send,
  Smartphone,
  Boxes,
  Tent,
} from 'lucide-react';
import { Header } from '../components/layout/Header';
import { Toaster } from '../components/ui/Toaster';
import { toast } from '../state/toastStore';
import { SIZES } from '../config/product';
import type { PricingQuote, SizeId, TentConfig } from '../types';

interface BridgeEvent {
  id: string;
  type: string;
  summary: string;
  time: string;
}

const EMBED_EVENTS = [
  ['tent:ready', 'Iframe finished booting; includes config + quote'],
  ['tent:config-changed', 'User changed any option or artwork'],
  ['tent:quote', 'Server-priced quote refreshed'],
  ['tent:cart-created', 'Mock Shopify cart created with PDF'],
  ['tent:resize', 'Suggested iframe height'],
  ['tent:state', 'Reply to tent:request-state'],
];

const COMMAND_EVENTS = [
  ['tent:set-size', "{ type: 'tent:set-size', size: '8x8' }"],
  ['tent:set-view', "{ type: 'tent:set-view', view: '3d' }"],
  ['tent:set-config', "{ type: 'tent:set-config', config: { ... } }"],
  ['tent:request-state', "{ type: 'tent:request-state' }"],
];

function summarize(data: Record<string, unknown>): string {
  const quote = data.quote as PricingQuote | undefined;
  const config = data.config as TentConfig | undefined;
  const parts: string[] = [];
  if (config) parts.push(`${config.size} · ${config.frame}`);
  if (quote) parts.push(`₹${quote.total.toLocaleString('en-IN')}`);
  if (typeof data.height === 'number') parts.push(`${Math.round(data.height)}px tall`);
  if (data.cart) parts.push('cart created');
  return parts.join(' · ') || 'No payload';
}

export function EmbedDemo() {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [events, setEvents] = useState<BridgeEvent[]>([]);
  const [ready, setReady] = useState(false);
  const [iframeHeight, setIframeHeight] = useState(920);
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [copied, setCopied] = useState<'snippet' | 'listen' | null>(null);
  const [lastQuote, setLastQuote] = useState<PricingQuote | null>(null);
  const [origin, setOrigin] = useState('');

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== iframeRef.current?.contentWindow) return;
      const data = event.data as Record<string, unknown> | null;
      if (!data || data.source !== 'canopy-studio' || typeof data.type !== 'string') return;
      setEvents((current) =>
        [
          {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            type: data.type as string,
            summary: summarize(data),
            time: new Date().toLocaleTimeString(),
          },
          ...current,
        ].slice(0, 12),
      );
      if (data.type === 'tent:ready') setReady(true);
      if (data.type === 'tent:resize' && typeof data.height === 'number') {
        setIframeHeight(Math.max(620, Math.min(1400, Math.round(data.height))));
      }
      if (data.type === 'tent:quote' && data.quote) setLastQuote(data.quote as PricingQuote);
      if (data.type === 'tent:config-changed' && data.quote) {
        setLastQuote(data.quote as PricingQuote);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const send = (message: Record<string, unknown>) => {
    const frame = iframeRef.current;
    if (!frame?.contentWindow) return;
    frame.contentWindow.postMessage({ ...message, source: 'canopy-studio-host' }, origin || '*');
  };

  const embedUrl = origin ? `${origin}/embed?parent_origin=${encodeURIComponent(origin)}` : '/embed';

  const snippet = `<iframe
  src="${embedUrl}"
  title="Custom tent configurator"
  style="width:100%; min-height:${iframeHeight}px; border:0"
  allow="clipboard-write"
></iframe>

<script>
  window.addEventListener('message', (event) => {
    if (event.data?.source !== 'canopy-studio') return;

    if (event.data.type === 'tent:quote') {
      document.querySelector('#price').textContent =
        event.data.quote.total.toLocaleString('en-IN');
    }

    if (event.data.type === 'tent:resize') {
      document.querySelector('iframe').style.height =
        event.data.height + 'px';
    }
  });

  // Send commands into the iframe when needed:
  // iframe.contentWindow.postMessage(
  //   { type: 'tent:set-size', size: '8x8' },
  //   '${origin || 'https://your-domain.com'}'
  // );
</script>`;

  const listenerSnippet = `const iframe = document.querySelector('iframe');

function send(type, payload = {}) {
  iframe.contentWindow.postMessage(
    { type, ...payload },
    '${origin || 'https://your-domain.com'}'
  );
}

// Price flows out of the iframe
window.addEventListener('message', (event) => {
  if (event.data?.source !== 'canopy-studio') return;
  if (event.data.type === 'tent:quote') {
    updateCartPrice(event.data.quote);
  }
  if (event.data.type === 'tent:cart-created') {
    window.location.href = event.data.cart.checkoutUrl;
  }
});

// Commands flow into the iframe
send('tent:set-size', { size: '8x8' });
send('tent:set-view', { view: '3d' });
send('tent:request-state');`;

  const copy = async (text: string, kind: 'snippet' | 'listen') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(kind);
      toast('Copied to clipboard.', 'success');
      window.setTimeout(() => setCopied(null), 1800);
    } catch {
      toast('Clipboard access was blocked by the browser.', 'error');
    }
  };

  return (
    <div className="app app--demo">
      <Header />
      <main className="demo">
        <section className="demo-hero">
          <span className="eyebrow">Iframe integration</span>
          <h1>
            Drop the full configurator into a
            <span className="demo-hero__highlight"> Shopify product page.</span>
          </h1>
          <p>
            The studio runs standalone at <code>/embed</code>, talks to the host with postMessage, and
            never needs access to the parent DOM. The host receives live configuration, pricing and the
            cart payload.
          </p>
          <div className="demo-hero__actions">
            <a className="button button--primary" href="/embed" target="_blank" rel="noreferrer">
              <ExternalLink size={16} /> Open embed view
            </a>
            <a className="button button--secondary" href="/">
              <Tent size={16} /> Open full studio
            </a>
          </div>
          <div className="demo-hero__stats">
            <div>
              <strong>0</strong>
              <span>DOM assumptions</span>
            </div>
            <div>
              <strong>2-way</strong>
              <span>postMessage bridge</span>
            </div>
            <div>
              <strong>{SIZES.length}</strong>
              <span>GLB-backed sizes</span>
            </div>
          </div>
        </section>

        <section className="demo-live">
          <div className="demo-live__bar">
            <div className="demo-live__status">
              <span className={`live-dot ${ready ? 'is-live' : ''}`} />
              <strong>{ready ? 'Iframe connected' : 'Waiting for iframe…'}</strong>
              <span>{lastQuote ? `Live quote ₹${lastQuote.total.toLocaleString('en-IN')}` : 'No quote yet'}</span>
            </div>
            <div className="demo-live__controls">
              <div className="segmented segmented--small" role="group" aria-label="Send size">
                {SIZES.map((size) => (
                  <button
                    key={size.id}
                    type="button"
                    onClick={() => send({ type: 'tent:set-size', size: size.id as SizeId })}
                  >
                    {size.label}
                  </button>
                ))}
              </div>
              <div className="segmented segmented--small" role="group" aria-label="Send view">
                <button type="button" onClick={() => send({ type: 'tent:set-view', view: '2d' })}>
                  <Layers size={13} /> 2D
                </button>
                <button type="button" onClick={() => send({ type: 'tent:set-view', view: '3d' })}>
                  <Boxes size={13} /> 3D
                </button>
              </div>
              <button
                type="button"
                className="mini-button"
                onClick={() => send({ type: 'tent:request-state' })}
              >
                <RefreshCw size={13} /> Request state
              </button>
              <div className="segmented segmented--icon" role="group" aria-label="Iframe width">
                <button
                  type="button"
                  className={device === 'desktop' ? 'is-active' : ''}
                  onClick={() => setDevice('desktop')}
                  aria-label="Desktop width"
                >
                  <Monitor size={14} />
                </button>
                <button
                  type="button"
                  className={device === 'mobile' ? 'is-active' : ''}
                  onClick={() => setDevice('mobile')}
                  aria-label="Mobile width"
                >
                  <Smartphone size={14} />
                </button>
              </div>
            </div>
          </div>

          <div className={`demo-live__stage demo-live__stage--${device}`}>
            <div className="demo-live__frame">
              <iframe
                ref={iframeRef}
                title="Canopy Studio embedded configurator"
                src={embedUrl}
                style={{ height: `${iframeHeight}px` }}
                allow="clipboard-write"
              />
            </div>
          </div>
        </section>

        <section className="demo-grid">
          <div className="demo-card">
            <div className="demo-card__head">
              <span className="demo-card__icon">
                <Radio size={17} />
              </span>
              <div>
                <h2>Live event stream</h2>
                <p>Messages emitted by the configurator in real time.</p>
              </div>
            </div>
            <div className="event-log">
              {events.length === 0 ? (
                <p className="event-log__empty">Interact with the iframe to see events.</p>
              ) : (
                events.map((event) => (
                  <div key={event.id} className="event-row">
                    <span className="event-row__type">{event.type}</span>
                    <span className="event-row__summary">{event.summary}</span>
                    <span className="event-row__time">{event.time}</span>
                  </div>
                ))
              )}
            </div>
            <div className="demo-card__note">
              <Send size={14} />
              <span>
                Host → iframe commands: {SIZES.map((size) => size.label).join(', ')}, 2D/3D, request
                state, set full config.
              </span>
            </div>
          </div>

          <div className="demo-card">
            <div className="demo-card__head">
              <span className="demo-card__icon">
                <Clipboard size={17} />
              </span>
              <div>
                <h2>Embed snippet</h2>
                <p>One iframe plus a tiny message listener.</p>
              </div>
              <button
                type="button"
                className="mini-button"
                onClick={() => void copy(snippet, 'snippet')}
              >
                {copied === 'snippet' ? <Check size={13} /> : <Copy size={13} />}
                {copied === 'snippet' ? 'Copied' : 'Copy'}
              </button>
            </div>
            <pre className="code-block">
              <code>{snippet}</code>
            </pre>
          </div>
        </section>

        <section className="demo-contract">
          <div className="demo-contract__intro">
            <span className="eyebrow">Integration contract</span>
            <h2>Structured messages, no scraping.</h2>
            <p>
              Every event carries the same structured configuration used by the pricing service, PDF
              generator and Shopify adapter. You can trust the payload because the server recomputes the
              price before the cart is created.
            </p>
            <div className="demo-contract__callout">
              <Code2 size={16} />
              <span>
                Parent origin is read from <code>?parent_origin=</code> or the referrer, and enforced on
                inbound messages.
              </span>
            </div>
          </div>
          <div className="demo-contract__tables">
            <div className="event-table">
              <div className="event-table__head">
                <span>Iframe → host</span>
                <span>Payload</span>
              </div>
              {EMBED_EVENTS.map(([name, description]) => (
                <div key={name} className="event-table__row">
                  <code>{name}</code>
                  <span>{description}</span>
                </div>
              ))}
            </div>
            <div className="event-table">
              <div className="event-table__head">
                <span>Host → iframe</span>
                <span>Example</span>
              </div>
              {COMMAND_EVENTS.map(([name, example]) => (
                <div key={name} className="event-table__row">
                  <code>{name}</code>
                  <span>{example}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="demo-code">
          <div className="demo-code__head">
            <div>
              <span className="eyebrow">Host page code</span>
              <h2>Wire pricing and checkout into your storefront.</h2>
            </div>
            <button
              type="button"
              className="button button--secondary button--small"
              onClick={() => void copy(listenerSnippet, 'listen')}
            >
              {copied === 'listen' ? <Check size={14} /> : <Copy size={14} />}
              {copied === 'listen' ? 'Copied' : 'Copy listener'}
            </button>
          </div>
          <pre className="code-block code-block--tall">
            <code>{listenerSnippet}</code>
          </pre>
          <div className="demo-code__links">
            <a href="/embed" target="_blank" rel="noreferrer">
              Open /embed <ArrowUpRight size={13} />
            </a>
            <a href="/api/health" target="_blank" rel="noreferrer">
              API health <ArrowUpRight size={13} />
            </a>
            <span>Parent origin: {origin || 'not available'}</span>
          </div>
        </section>
      </main>
      <Toaster />
    </div>
  );
}
