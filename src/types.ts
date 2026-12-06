export type SizeId = '5x5' | '6.5x6.5' | '8x8';
export type FrameOption = 'frame' | 'canopy-only' | 'light-up-frame';
export type PanelId = 'canopy' | 'front' | 'back' | 'left' | 'right';
export type WallPanelId = Exclude<PanelId, 'canopy'>;
export type WallMode = 'none' | 'full' | 'half';
export type PrintSide = 'single' | 'double';
export type AddonId = 'rush' | 'design-service' | 'weight-bags' | 'banner';

export interface TextLayer {
  id: string;
  type: 'text';
  text: string;
  /** Normalized 0..1 centre position inside the panel design canvas. */
  x: number;
  y: number;
  scaleX: number;
  scaleY: number;
  angle: number;
  opacity: number;
  fill: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: string | number;
  fontStyle: 'normal' | 'italic';
  textAlign: 'left' | 'center' | 'right';
  charSpacing: number;
  lineHeight: number;
  stroke: string;
  strokeWidth: number;
  /** Width of the text box in design-canvas pixels. */
  width: number;
}

export interface ImageLayer {
  id: string;
  type: 'image';
  /** Data URL (downscaled upload) or remote URL. */
  src: string;
  name: string;
  x: number;
  y: number;
  scaleX: number;
  scaleY: number;
  angle: number;
  opacity: number;
  naturalWidth: number;
  naturalHeight: number;
}

export type DesignLayer = TextLayer | ImageLayer;

export interface PanelDesign {
  /** Wall fabric / background colour. The canopy uses `canopyColor` instead. */
  background: string;
  layers: DesignLayer[];
}

export interface PanelConfig {
  id: PanelId;
  mode: WallMode;
  printSide: PrintSide;
  design: PanelDesign;
}

export interface AddonConfig {
  rush: boolean;
  'design-service': boolean;
  'weight-bags': boolean;
  banner: boolean;
}

export interface TentConfig {
  version: 1;
  size: SizeId;
  frame: FrameOption;
  canopyColor: string;
  panels: Record<PanelId, PanelConfig>;
  addons: AddonConfig;
  notes: string;
  quantity: number;
}

export type PricingCategory = 'base' | 'walls' | 'addons' | 'customization' | 'discount';

export interface PricingLine {
  id: string;
  label: string;
  amount: number;
  category: PricingCategory;
}

export interface PricingQuote {
  quoteId: string;
  currency: string;
  currencySymbol: string;
  base: number;
  lines: PricingLine[];
  subtotal: number;
  discount: number;
  total: number;
  quantity: number;
  unitTotal?: number;
  leadTime: string;
  productionDays: number;
  variantId: string;
  sku: string;
  productTitle: string;
  configurationHash: string;
  generatedAt: string;
}

export interface PanelSummary {
  id: PanelId;
  label: string;
  mode: WallMode;
  printSide: PrintSide;
  printed: boolean;
  layerCount: number;
}

export interface ShopifyCartLine {
  id: string;
  variantId: string;
  title: string;
  quantity: number;
  price: number;
  properties: Record<string, string>;
}

export interface ShopifyCart {
  token: string;
  cartId: string;
  checkoutUrl: string;
  line: ShopifyCartLine;
  quote: PricingQuote;
  config: TentConfig;
  previewUrl: string | null;
  pdfUrl: string | null;
  createdAt: string;
}

export interface SavedDesign {
  version: 1;
  config: TentConfig;
  savedAt: string;
}
