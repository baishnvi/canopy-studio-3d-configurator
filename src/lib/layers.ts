import type { DesignLayer, ImageLayer, PanelId, TentConfig, TextLayer } from '../types';
import { FONT_FAMILIES } from '../config/product';
import { createId } from './id';

export function createTextLayer(overrides: Partial<TextLayer> = {}): TextLayer {
  return {
    id: createId('text'),
    type: 'text',
    text: 'YOUR TEXT',
    x: 0.5,
    y: 0.5,
    scaleX: 1,
    scaleY: 1,
    angle: 0,
    opacity: 1,
    fill: '#17212b',
    fontFamily: FONT_FAMILIES[0],
    fontSize: 84,
    fontWeight: 700,
    fontStyle: 'normal',
    textAlign: 'center',
    charSpacing: 20,
    lineHeight: 1.05,
    stroke: '#000000',
    strokeWidth: 0,
    width: 640,
    ...overrides,
  };
}

export function createImageLayer(
  src: string,
  name: string,
  naturalWidth: number,
  naturalHeight: number,
  overrides: Partial<ImageLayer> = {},
): ImageLayer {
  const maxWidth = 520;
  const fit = Math.min(1, maxWidth / Math.max(1, naturalWidth));
  return {
    id: createId('image'),
    type: 'image',
    src,
    name,
    x: 0.5,
    y: 0.5,
    scaleX: fit,
    scaleY: fit,
    angle: 0,
    opacity: 1,
    naturalWidth,
    naturalHeight,
    ...overrides,
  };
}

export function layerLabel(layer: DesignLayer): string {
  if (layer.type === 'text') return layer.text.trim() || 'Text layer';
  return layer.name || 'Image layer';
}

export function panelLayerCount(config: TentConfig, panel: PanelId): number {
  return config.panels[panel].design.layers.length;
}

export function hasArtwork(config: TentConfig, panel: PanelId): boolean {
  return panelLayerCount(config, panel) > 0;
}
