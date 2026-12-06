import type {
  AddonId,
  FrameOption,
  PanelId,
  PrintSide,
  SizeId,
  TentConfig,
  TextLayer,
  WallMode,
} from '../types';

export interface SizeOption {
  id: SizeId;
  label: string;
  widthFt: number;
  modelUrl: string;
  tagline: string;
  variantId: string;
  sku: string;
  popular?: boolean;
}

export interface FrameOptionDef {
  id: FrameOption;
  label: string;
  description: string;
}

export interface PanelDefinition {
  id: PanelId;
  label: string;
  shortLabel: string;
  description: string;
  kind: 'canopy' | 'wall';
  aspect: number;
  textureWidth: number;
  textureHeight: number;
  safeInset: number;
}

export interface AddonDefinition {
  id: AddonId;
  label: string;
  description: string;
}

export const PRODUCT_ID = 'custom-canopy-tent';
export const PRODUCT_TITLE = 'Custom Canopy Tent';
export const CURRENCY = 'INR';

export const SIZES: SizeOption[] = [
  {
    id: '5x5',
    label: "5' × 5'",
    widthFt: 5,
    modelUrl: '/models/Tent_5_5.glb',
    tagline: 'Compact booths & market stalls',
    variantId: 'gid://shopify/ProductVariant/5001001',
    sku: 'CANOPY-5X5',
  },
  {
    id: '6.5x6.5',
    label: "6.5' × 6.5'",
    widthFt: 6.5,
    modelUrl: '/models/Tent_6_5_6_5.glb',
    tagline: 'The flexible mid-size footprint',
    variantId: 'gid://shopify/ProductVariant/5001002',
    sku: 'CANOPY-65X65',
  },
  {
    id: '8x8',
    label: "8' × 8'",
    widthFt: 8,
    modelUrl: '/models/Tent_8_8.glb',
    tagline: 'Trade shows, teams & activations',
    variantId: 'gid://shopify/ProductVariant/5001003',
    sku: 'CANOPY-8X8',
    popular: true,
  },
];

export const FRAMES: FrameOptionDef[] = [
  {
    id: 'frame',
    label: 'Canopy + Frame',
    description: 'Printed canopy, aluminium frame, roller bag, ropes and stakes.',
  },
  {
    id: 'canopy-only',
    label: 'Canopy Only',
    description: 'Replacement printed top for an existing compatible frame.',
  },
  {
    id: 'light-up-frame',
    label: 'Light-Up Frame',
    description: 'Integrated LED frame for evening events and indoor booths.',
  },
];

export const WALL_MODES: { id: WallMode; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'full', label: 'Full' },
  { id: 'half', label: 'Half' },
];

export const PRINT_SIDES: { id: PrintSide; label: string; description: string }[] = [
  { id: 'single', label: 'Single-sided', description: 'Print on the outside face.' },
  { id: 'double', label: 'Double-sided', description: 'Print on both faces.' },
];

export const ADDONS: AddonDefinition[] = [
  {
    id: 'rush',
    label: 'Rush production',
    description: 'Priority production — ships in 2–3 business days.',
  },
  {
    id: 'design-service',
    label: 'Design service',
    description: 'Our artwork team polishes and preflights your files.',
  },
  {
    id: 'weight-bags',
    label: 'Weight bags (set of 4)',
    description: 'Keep your frame anchored on hard surfaces.',
  },
  {
    id: 'banner',
    label: 'Extra valance banner',
    description: 'A second branded banner strip for your setup.',
  },
];

export const PANEL_ORDER: PanelId[] = ['canopy', 'front', 'left', 'back', 'right'];
export const WALL_ORDER: Exclude<PanelId, 'canopy'>[] = ['front', 'left', 'back', 'right'];

export const PANEL_DEFS: Record<PanelId, PanelDefinition> = {
  canopy: {
    id: 'canopy',
    label: 'Canopy top',
    shortLabel: 'Canopy',
    description: 'Artwork repeats across all four roof panels.',
    kind: 'canopy',
    aspect: 1.6,
    textureWidth: 1200,
    textureHeight: 750,
    safeInset: 0.07,
  },
  front: {
    id: 'front',
    label: 'Front wall',
    shortLabel: 'Front',
    description: 'The main customer-facing wall.',
    kind: 'wall',
    aspect: 1.6,
    textureWidth: 1200,
    textureHeight: 750,
    safeInset: 0.06,
  },
  left: {
    id: 'left',
    label: 'Left wall',
    shortLabel: 'Left',
    description: 'Left-hand side of the tent.',
    kind: 'wall',
    aspect: 1.6,
    textureWidth: 1200,
    textureHeight: 750,
    safeInset: 0.06,
  },
  back: {
    id: 'back',
    label: 'Back wall',
    shortLabel: 'Back',
    description: 'Backdrop wall for your booth.',
    kind: 'wall',
    aspect: 1.6,
    textureWidth: 1200,
    textureHeight: 750,
    safeInset: 0.06,
  },
  right: {
    id: 'right',
    label: 'Right wall',
    shortLabel: 'Right',
    description: 'Right-hand side of the tent.',
    kind: 'wall',
    aspect: 1.6,
    textureWidth: 1200,
    textureHeight: 750,
    safeInset: 0.06,
  },
};

export const CANOPY_COLORS = [
  '#f5b83d',
  '#f7f7f5',
  '#1c1c1c',
  '#16324f',
  '#b3261e',
  '#1f5c3a',
  '#8ecae6',
  '#e8a0bf',
];

export const WALL_COLORS = [
  '#f5b83d',
  '#f7f7f5',
  '#1c1c1c',
  '#16324f',
  '#b3261e',
  '#1f5c3a',
  '#8ecae6',
  '#e8a0bf',
];

export const FONT_FAMILIES = [
  'Arial, Helvetica, sans-serif',
  'Georgia, serif',
  'Impact, Haettenschweiler, sans-serif',
  'Trebuchet MS, sans-serif',
  'Courier New, monospace',
  'Times New Roman, serif',
  'Verdana, sans-serif',
];

export const FONT_LABELS: Record<string, string> = {
  'Arial, Helvetica, sans-serif': 'Arial',
  'Georgia, serif': 'Georgia',
  'Impact, Haettenschweiler, sans-serif': 'Impact',
  'Trebuchet MS, sans-serif': 'Trebuchet',
  'Courier New, monospace': 'Courier',
  'Times New Roman, serif': 'Times',
  'Verdana, sans-serif': 'Verdana',
};

export function getSize(id: SizeId): SizeOption {
  return SIZES.find((s) => s.id === id) ?? SIZES[2];
}

export function getPanelAspect(panel: PanelId, mode: WallMode): number {
  const def = PANEL_DEFS[panel];
  if (def.kind === 'canopy') return def.aspect;
  return mode === 'half' ? 3.2 : def.aspect;
}

export function getPanelTextureSize(panel: PanelId, mode: WallMode): { width: number; height: number } {
  const def = PANEL_DEFS[panel];
  const aspect = getPanelAspect(panel, mode);
  return { width: def.textureWidth, height: Math.round(def.textureWidth / aspect) };
}

export function panelIsEnabled(config: TentConfig, panel: PanelId): boolean {
  return panel === 'canopy' || config.panels[panel].mode !== 'none';
}

function makeText(partial: Partial<TextLayer> = {}): TextLayer {
  return {
    id: `layer-${Math.random().toString(36).slice(2, 10)}`,
    type: 'text',
    text: 'YOUR BRAND',
    x: 0.5,
    y: 0.5,
    scaleX: 1,
    scaleY: 1,
    angle: 0,
    opacity: 1,
    fill: '#17212b',
    fontFamily: FONT_FAMILIES[0],
    fontSize: 92,
    fontWeight: 700,
    fontStyle: 'normal',
    textAlign: 'center',
    charSpacing: 40,
    lineHeight: 1.05,
    stroke: '#000000',
    strokeWidth: 0,
    width: 640,
    ...partial,
  };
}

export function createDefaultConfig(): TentConfig {
  const yellow = '#f5b83d';
  return {
    version: 1,
    size: '8x8',
    frame: 'frame',
    canopyColor: yellow,
    panels: {
      canopy: {
        id: 'canopy',
        mode: 'none',
        printSide: 'single',
        design: {
          background: yellow,
          layers: [
            makeText({
              id: 'default-canopy-text',
              text: 'YOUR BRAND',
              fontSize: 96,
              charSpacing: 55,
              fill: '#17212b',
            }),
          ],
        },
      },
      front: {
        id: 'front',
        mode: 'full',
        printSide: 'single',
        design: {
          background: yellow,
          layers: [
            makeText({
              id: 'default-front-text',
              text: 'YOUR BRAND',
              fontSize: 78,
              charSpacing: 30,
              fill: '#17212b',
              width: 720,
            }),
          ],
        },
      },
      left: {
        id: 'left',
        mode: 'none',
        printSide: 'single',
        design: { background: yellow, layers: [] },
      },
      back: {
        id: 'back',
        mode: 'none',
        printSide: 'single',
        design: { background: yellow, layers: [] },
      },
      right: {
        id: 'right',
        mode: 'none',
        printSide: 'single',
        design: { background: yellow, layers: [] },
      },
    },
    addons: {
      rush: false,
      'design-service': false,
      'weight-bags': false,
      banner: false,
    },
    notes: '',
    quantity: 1,
  };
}

export const DEFAULT_CONFIG = createDefaultConfig();
