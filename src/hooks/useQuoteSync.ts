import { useEffect } from 'react';
import { useConfigurator } from '../state/configuratorStore';
import { fetchQuote } from '../services/pricingApi';

export function useQuoteSync() {
  const config = useConfigurator((s) => s.config);
  const setQuote = useConfigurator((s) => s.setQuote);
  const quoteNonce = useConfigurator((s) => s.quoteNonce);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setQuote(useConfigurator.getState().quote, 'loading', null);
      try {
        const quote = await fetchQuote(config, controller.signal);
        if (!controller.signal.aborted) setQuote(quote, 'ready', null);
      } catch (error) {
        if (controller.signal.aborted) return;
        const message = error instanceof Error ? error.message : 'Pricing service unavailable.';
        setQuote(useConfigurator.getState().quote, 'error', message);
      }
    }, 260);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [config, setQuote, quoteNonce]);
}
