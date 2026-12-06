import type { ShopifyCart, TentConfig } from '../types';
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

export interface CreateCartPayload {
  config: TentConfig;
  previewDataUrl?: string;
  pdfDataUrl?: string;
}

export async function createShopifyCart(payload: CreateCartPayload): Promise<ShopifyCart> {
  const response = await fetch(`${API_BASE}/api/shopify/cart`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ productId: PRODUCT_ID, ...payload }),
  });
  if (!response.ok) throw new Error(await parseError(response));
  return (await response.json()) as ShopifyCart;
}

export async function getShopifyCart(token: string): Promise<ShopifyCart> {
  const response = await fetch(`${API_BASE}/api/shopify/cart/${encodeURIComponent(token)}`);
  if (!response.ok) throw new Error(await parseError(response));
  return (await response.json()) as ShopifyCart;
}

export function cartPdfUrl(token: string): string {
  return `${API_BASE}/api/shopify/cart/${encodeURIComponent(token)}/pdf`;
}

export function cartPreviewUrl(token: string): string {
  return `${API_BASE}/api/shopify/cart/${encodeURIComponent(token)}/preview`;
}
