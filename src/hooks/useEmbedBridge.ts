import { useEffect, useRef } from 'react';
import { useConfigurator } from '../state/configuratorStore';
import type { SizeId, TentConfig } from '../types';
import { SIZES } from '../config/product';

function resolveParentOrigin(): string {
  const params = new URLSearchParams(window.location.search);
  const explicit = params.get('parent_origin');
  if (explicit) {
    try {
      return new URL(explicit).origin;
    } catch {
      return explicit;
    }
  }
  if (document.referrer) {
    try {
      return new URL(document.referrer).origin;
    } catch {
      return '*';
    }
  }
  return '*';
}

export function useEmbedBridge(enabled: boolean) {
  const config = useConfigurator((s) => s.config);
  const quote = useConfigurator((s) => s.quote);
  const quoteStatus = useConfigurator((s) => s.quoteStatus);
  const importConfig = useConfigurator((s) => s.importConfig);
  const setSize = useConfigurator((s) => s.setSize);
  const setView = useConfigurator((s) => s.setView);
  const readySent = useRef(false);

  useEffect(() => {
    if (!enabled) return;
    const parentOrigin = resolveParentOrigin();
    const targetOrigin = parentOrigin === '*' ? '*' : parentOrigin;

    const post = (type: string, payload: Record<string, unknown> = {}) => {
      if (window.parent === window) return;
      try {
        window.parent.postMessage({ type, source: 'canopy-studio', ...payload }, targetOrigin);
      } catch {
        // The host may have navigated away; the demo keeps working standalone.
      }
    };

    const sendState = (event: string) => {
      post(event, {
        config: useConfigurator.getState().config,
        quote: useConfigurator.getState().quote,
        quoteStatus: useConfigurator.getState().quoteStatus,
      });
    };

    const onMessage = (event: MessageEvent) => {
      if (event.source !== window.parent) return;
      if (targetOrigin !== '*' && event.origin !== targetOrigin) return;
      const data = event.data as { type?: string; config?: TentConfig; size?: SizeId; view?: '2d' | '3d' };
      if (!data || typeof data !== 'object') return;
      switch (data.type) {
        case 'tent:set-config':
          if (data.config) importConfig(data.config);
          break;
        case 'tent:set-size':
          if (data.size && SIZES.some((s) => s.id === data.size)) setSize(data.size);
          break;
        case 'tent:set-view':
          if (data.view === '2d' || data.view === '3d') setView(data.view);
          break;
        case 'tent:request-state':
          sendState('tent:state');
          break;
        default:
          break;
      }
    };

    const onCart = (event: Event) => {
      const detail = (event as CustomEvent).detail;
      post('tent:cart-created', { cart: detail });
    };

    const resize = () => {
      const height = Math.max(560, Math.ceil(document.documentElement.scrollHeight));
      post('tent:resize', { height });
    };

    window.addEventListener('message', onMessage);
    window.addEventListener('tent:cart-created', onCart);
    const observer = new ResizeObserver(resize);
    observer.observe(document.body);
    const readyTimer = window.setTimeout(() => {
      if (!readySent.current) {
        readySent.current = true;
        sendState('tent:ready');
      }
      resize();
    }, 300);

    return () => {
      window.removeEventListener('message', onMessage);
      window.removeEventListener('tent:cart-created', onCart);
      observer.disconnect();
      window.clearTimeout(readyTimer);
    };
  }, [enabled, importConfig, setSize, setView]);

  useEffect(() => {
    if (!enabled || !readySent.current) return;
    const timer = window.setTimeout(() => {
      if (window.parent === window) return;
      const parentOrigin = resolveParentOrigin();
      window.parent.postMessage(
        {
          type: 'tent:config-changed',
          source: 'canopy-studio',
          config,
          quote: useConfigurator.getState().quote,
          quoteStatus: useConfigurator.getState().quoteStatus,
        },
        parentOrigin,
      );
    }, 260);
    return () => window.clearTimeout(timer);
  }, [config, quote, quoteStatus, enabled]);

  useEffect(() => {
    if (!enabled || !quote || quoteStatus !== 'ready') return;
    if (window.parent === window) return;
    const parentOrigin = resolveParentOrigin();
    window.parent.postMessage(
      { type: 'tent:quote', source: 'canopy-studio', quote, config: useConfigurator.getState().config },
      parentOrigin,
    );
  }, [quote, quoteStatus, enabled]);
}
