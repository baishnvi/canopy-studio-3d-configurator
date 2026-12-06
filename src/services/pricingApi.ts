import type { PricingQuote, TentConfig } from '../types';
import { PRODUCT_ID } from '../config/product';

const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined)?.replace(/\/$/, '') ?? '';

async function parseError(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as { error?: string; message?: string };
    return data.error || data.message || `Request failed (${response.status})`;
  } catch {
    return `Request failed (${response.status})`;
  }
}

export async function fetchQuote(config: TentConfig, signal?: AbortSignal): Promise<PricingQuote> {
  const response = await fetch(`${API_BASE}/api/pricing/quote`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ productId: PRODUCT_ID, config }),
    signal,
  });
  if (!response.ok) throw new Error(await parseError(response));
  return (await response.json()) as PricingQuote;
}
