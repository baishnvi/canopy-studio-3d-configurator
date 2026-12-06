import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { Boxes, Layers, Loader2, ReceiptText, Settings2, Share2 } from 'lucide-react';
import { Header } from '../components/layout/Header';
import { OptionsPanel } from '../components/options/OptionsPanel';
import { Designer } from '../components/designer/Designer';
import { SummaryPanel } from '../components/summary/SummaryPanel';
import { CartModal } from '../components/cart/CartModal';
import { Toaster } from '../components/ui/Toaster';
import { ErrorBoundary } from '../components/ui/ErrorBoundary';
import { useQuoteSync } from '../hooks/useQuoteSync';
import { useTextureSync } from '../hooks/useTextureSync';
import { useEmbedBridge } from '../hooks/useEmbedBridge';
import { useConfigurator } from '../state/configuratorStore';
import { toast } from '../state/toastStore';
import { createShopifyCart } from '../services/shopifyApi';
import { fetchQuote } from '../services/pricingApi';
import { generateConfigurationPdf } from '../lib/pdf';
import { renderAllPanelTextures, renderTentMockup } from '../lib/canvas';
import { exportConfigJson, downloadBlob, readConfigFile } from '../lib/configIo';
import { getSize, FRAMES, SIZES, PANEL_DEFS } from '../config/product';
import type { ShopifyCart, SizeId } from '../types';

// The WebGL preview is only fetched when someone opens the 3D tab, keeping the
// first paint (2D editor + pricing) light on phones and slow networks.
const TentScene = lazy(() => import('../components/three/TentScene'));

type MobilePane = 'build' | 'design' | 'summary';

export function Studio({ embedded = false }: { embedded?: boolean }) {
  useQuoteSync();
  useTextureSync();
  useEmbedBridge(embedded);

  const config = useConfigurator((s) => s.config);
  const textures = useConfigurator((s) => s.textures);
  const quote = useConfigurator((s) => s.quote);
  const view = useConfigurator((s) => s.view);
  const activePanel = useConfigurator((s) => s.activePanel);
  const setView = useConfigurator((s) => s.setView);
  const setSize = useConfigurator((s) => s.setSize);
  const importConfig = useConfigurator((s) => s.importConfig);
  const reset = useConfigurator((s) => s.reset);

  const [cart, setCart] = useState<ShopifyCart | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [cartBusy, setCartBusy] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [mobilePane, setMobilePane] = useState<MobilePane>('design');

  const size = getSize(config.size);
  const frame = FRAMES.find((item) => item.id === config.frame);
  const panelDef = PANEL_DEFS[activePanel];

  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get('size');
    if (requested && SIZES.some((item) => item.id === requested)) {
      setSize(requested as SizeId);
    }
  }, [setSize]);

  const handleAddToCart = useCallback(async () => {
    setCartBusy(true);
    try {
      const freshTextures = await renderAllPanelTextures(config);
      const previewDataUrl = await renderTentMockup(config, freshTextures);
      const activeQuote = quote ?? (await fetchQuote(config));
      const pdf = await generateConfigurationPdf(config, freshTextures, activeQuote);
      const created = await createShopifyCart({
        config,
        previewDataUrl,
        pdfDataUrl: pdf.dataUrl,
      });
      setCart(created);
      setCartOpen(true);
      window.dispatchEvent(new CustomEvent('tent:cart-created', { detail: created }));
      toast('Cart created. Production PDF attached.', 'success');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Could not create the cart.', 'error');
    } finally {
      setCartBusy(false);
    }
  }, [config, quote]);

  const handleDownloadPdf = useCallback(async () => {
    setPdfBusy(true);
    try {
      const freshTextures = await renderAllPanelTextures(config);
      const activeQuote = quote ?? (await fetchQuote(config));
      const pdf = await generateConfigurationPdf(config, freshTextures, activeQuote);
      downloadBlob(pdf.blob, pdf.filename);
      toast('Production PDF downloaded.', 'success');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Could not build the PDF.', 'error');
    } finally {
      setPdfBusy(false);
    }
  }, [config, quote]);

  const handleImport = useCallback(
    async (file: File) => {
      try {
        const imported = await readConfigFile(file);
        importConfig(imported);
        toast(`Loaded configuration from ${file.name}.`, 'success');
      } catch (error) {
        toast(error instanceof Error ? error.message : 'Could not import that file.', 'error');
      }
    },
    [importConfig],
  );

  const handleReset = useCallback(() => {
    if (!window.confirm('Reset the design back to the demo configuration?')) return;
    reset();
    toast('Configuration reset.', 'info');
  }, [reset]);

  const handleCheckout = useCallback(() => {
    if (!cart) return;
    window.location.assign(cart.checkoutUrl);
  }, [cart]);

  return (
    <div className={`app ${embedded ? 'app--embed' : ''}`}>
      <Header embedded={embedded} />

      <main className="studio" data-mobile-pane={mobilePane}>
        <aside className="studio__options">
          <OptionsPanel />
        </aside>

        <section className="studio__center">
          <div className="workspace-topbar">
            <div className="workspace-topbar__title">
              <span className="eyebrow">Live workspace</span>
              <div>
                <strong>{size.label} canopy</strong>
                <span>
                  {frame?.label} · {panelDef.label}
                </span>
              </div>
            </div>
            <div className="workspace-topbar__actions">
              <button
                type="button"
                className="mini-button"
                onClick={() => {
                  const next = view === '2d' ? '3d' : '2d';
                  setView(next);
                  setMobilePane('design');
                }}
              >
                {view === '2d' ? <Boxes size={14} /> : <Layers size={14} />}
                {view === '2d' ? 'Open 3D' : 'Back to 2D'}
              </button>
              {!embedded ? (
                <a className="mini-button" href="/embed-demo">
                  <Share2 size={13} /> Embed
                </a>
              ) : null}
            </div>
          </div>

          <div className="workspace">
            {view === '2d' ? (
              <div className="workspace__pane workspace__pane--design is-visible">
                <ErrorBoundary
                  fallback={
                    <div className="panel-fallback">
                      <strong>The 2D editor hit an unexpected error.</strong>
                      <p>Reset the design or reload the page to continue.</p>
                    </div>
                  }
                >
                  <Designer />
                </ErrorBoundary>
              </div>
            ) : (
              <div className="workspace__pane workspace__pane--3d is-visible">
                <ErrorBoundary
                  fallback={
                    <div className="panel-fallback">
                      <strong>The 3D preview could not start.</strong>
                      <p>Your browser may not support WebGL. The 2D editor and pricing still work.</p>
                    </div>
                  }
                >
                  <Suspense
                    fallback={
                      <div className="panel-fallback">
                        <strong>Loading 3D preview…</strong>
                        <p>Fetching the tent model and materials.</p>
                      </div>
                    }
                  >
                    <TentScene />
                  </Suspense>
                </ErrorBoundary>
              </div>
            )}
          </div>
        </section>

        <aside className="studio__summary">
          <SummaryPanel
            compact={embedded}
            onAddToCart={() => void handleAddToCart()}
            onDownloadPdf={() => void handleDownloadPdf()}
            onExport={() => {
              exportConfigJson(config);
              toast('Configuration JSON saved.', 'success');
            }}
            onImport={(file) => void handleImport(file)}
            onReset={handleReset}
            cartBusy={cartBusy}
            pdfBusy={pdfBusy}
          />
        </aside>
      </main>

      {!embedded ? (
        <footer className="app-footer">
          <div>
            <strong>Canopy Studio</strong>
            <span>React + TypeScript · Fabric.js 2D · Three.js 3D · Express pricing + Shopify adapter</span>
          </div>
          <div className="app-footer__links">
            <a href="/embed-demo">Iframe embed demo</a>
            <a href="/api/health" target="_blank" rel="noreferrer">
              API health
            </a>
          </div>
        </footer>
      ) : null}

      <nav className="mobile-tabs" aria-label="Configurator sections">
        <button
          type="button"
          className={mobilePane === 'build' ? 'is-active' : ''}
          onClick={() => setMobilePane('build')}
        >
          <Settings2 size={17} /> Build
        </button>
        <button
          type="button"
          className={mobilePane === 'design' ? 'is-active' : ''}
          onClick={() => setMobilePane('design')}
        >
          {view === '3d' ? <Boxes size={17} /> : <Layers size={17} />} Design
        </button>
        <button
          type="button"
          className={mobilePane === 'summary' ? 'is-active' : ''}
          onClick={() => setMobilePane('summary')}
        >
          <ReceiptText size={17} /> Price
        </button>
      </nav>

      {cartBusy || pdfBusy ? (
        <div className="busy-badge" role="status" aria-live="polite">
          <Loader2 size={15} className="spin" />
          {cartBusy ? 'Building cart and production PDF…' : 'Rendering production PDF…'}
        </div>
      ) : null}

      <CartModal
        open={cartOpen}
        cart={cart}
        onClose={() => setCartOpen(false)}
        onCheckout={handleCheckout}
      />
      <Toaster />
    </div>
  );
}
