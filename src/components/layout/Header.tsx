import { useEffect, useState } from 'react';
import { Boxes, ExternalLink, Layers, ShoppingBag, Tent } from 'lucide-react';
import { useConfigurator } from '../../state/configuratorStore';
import { formatCurrency } from '../../lib/format';
import { getSize } from '../../config/product';

interface HeaderProps {
  embedded?: boolean;
}

type Health = 'checking' | 'ok' | 'down';

export function Header({ embedded }: HeaderProps) {
  const config = useConfigurator((s) => s.config);
  const quote = useConfigurator((s) => s.quote);
  const view = useConfigurator((s) => s.view);
  const setView = useConfigurator((s) => s.setView);
  const [health, setHealth] = useState<Health>('checking');
  const size = getSize(config.size);

  useEffect(() => {
    if (embedded) return;
    let cancelled = false;
    const controller = new AbortController();
    fetch('/api/health', { signal: controller.signal })
      .then((response) => {
        if (!cancelled) setHealth(response.ok ? 'ok' : 'down');
      })
      .catch(() => {
        if (!cancelled) setHealth('down');
      });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [embedded]);

  if (embedded) {
    return (
      <header className="app-header app-header--embed">
        <a className="brand" href="/" target="_blank" rel="noreferrer">
          <span className="brand__mark">
            <Tent size={20} />
          </span>
          <span className="brand__copy">
            <strong>Canopy Studio</strong>
            <small>Custom tent configurator</small>
          </span>
        </a>
        <div className="embed-header__right">
          <span className="embed-header__price">
            {quote ? formatCurrency(quote.total) : 'Getting price…'}
            <small>{size.label}</small>
          </span>
          <a className="button button--ghost button--small" href="/" target="_blank" rel="noreferrer">
            <ExternalLink size={14} /> Full studio
          </a>
        </div>
      </header>
    );
  }

  return (
    <header className="app-header">
      <a className="brand" href="/">
        <span className="brand__mark">
          <Tent size={21} />
        </span>
        <span className="brand__copy">
          <strong>Canopy Studio</strong>
          <small>Custom tent configurator</small>
        </span>
      </a>

      <div className="header-product">
        <span className="header-product__thumb">
          <Boxes size={16} />
        </span>
        <div>
          <strong>10×10 Custom Canopy Tent</strong>
          <small>Design · Price · Production PDF</small>
        </div>
      </div>

      <div className="header-nav">
        <div className="header-toggle" role="group" aria-label="Preview mode">
          <button
            type="button"
            className={view === '2d' ? 'is-active' : ''}
            onClick={() => setView('2d')}
          >
            <Layers size={14} /> 2D design
          </button>
          <button
            type="button"
            className={view === '3d' ? 'is-active' : ''}
            onClick={() => setView('3d')}
          >
            <Boxes size={14} /> 3D preview
          </button>
        </div>
        <a className="header-link" href="/embed-demo">
          <ShoppingBag size={14} /> Embed demo
        </a>
        <span className={`api-badge api-badge--${health}`}>
          <span className="api-badge__dot" />
          {health === 'ok' ? 'Pricing API live' : health === 'down' ? 'API offline' : 'Connecting…'}
        </span>
      </div>
    </header>
  );
}
