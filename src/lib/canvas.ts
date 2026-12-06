import type { DesignLayer, PanelId, TentConfig } from '../types';
import { getPanelAspect, getPanelTextureSize, getSize } from '../config/product';

const imageCache = new Map<string, Promise<HTMLImageElement>>();

export function loadImage(src: string): Promise<HTMLImageElement> {
  const cached = imageCache.get(src);
  if (cached) return cached;
  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Could not load image: ${src.slice(0, 80)}`));
    img.src = src;
  });
  imageCache.set(src, promise);
  promise.catch(() => imageCache.delete(src));
  return promise;
}

export function designScaleForMode(panel: PanelId, mode: 'full' | 'half' | 'none'): number {
  const size = getPanelTextureSize(panel, mode);
  return size.height / 750;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = Number.parseInt(full, 16);
  if (Number.isNaN(num)) return [245, 184, 61];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function shade(hex: string, amount: number): string {
  const [r, g, b] = hexToRgb(hex);
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return `rgb(${clamp(r + amount)}, ${clamp(g + amount)}, ${clamp(b + amount)})`;
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const paragraphs = text.split('\n');
  const lines: string[] = [];
  for (const paragraph of paragraphs) {
    if (!paragraph.trim()) {
      lines.push('');
      continue;
    }
    const words = paragraph.split(/\s+/);
    let line = '';
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth || !line) {
        line = candidate;
      } else {
        lines.push(line);
        line = word;
      }
    }
    if (line) lines.push(line);
  }
  return lines.length ? lines : [''];
}

function drawTextLayer(
  ctx: CanvasRenderingContext2D,
  layer: Extract<DesignLayer, { type: 'text' }>,
  width: number,
  height: number,
  scale: number,
) {
  const fontSize = layer.fontSize * scale;
  const boxWidth = Math.max(24, layer.width * scale);
  ctx.save();
  ctx.translate(layer.x * width, layer.y * height);
  ctx.rotate((layer.angle * Math.PI) / 180);
  ctx.scale(layer.scaleX, layer.scaleY);
  ctx.globalAlpha = layer.opacity;
  ctx.font = `${layer.fontStyle} ${layer.fontWeight} ${fontSize}px ${layer.fontFamily}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = layer.textAlign;
  const letterSpacing = (layer.charSpacing / 1000) * fontSize;
  try {
    (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${letterSpacing}px`;
  } catch {
    // Older browsers simply render without extra letter spacing.
  }
  const lines = wrapText(ctx, layer.text, boxWidth);
  const lineHeight = fontSize * layer.lineHeight;
  const startY = -((lines.length - 1) * lineHeight) / 2;
  const alignX = layer.textAlign === 'left' ? -boxWidth / 2 : layer.textAlign === 'right' ? boxWidth / 2 : 0;
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const y = startY + i * lineHeight;
    if (layer.strokeWidth > 0) {
      ctx.lineWidth = layer.strokeWidth * scale;
      ctx.strokeStyle = layer.stroke;
      ctx.strokeText(line, alignX, y);
    }
    ctx.fillStyle = layer.fill;
    ctx.fillText(line, alignX, y);
  }
  ctx.restore();
}

async function drawImageLayer(
  ctx: CanvasRenderingContext2D,
  layer: Extract<DesignLayer, { type: 'image' }>,
  width: number,
  height: number,
  scale: number,
) {
  try {
    const img = await loadImage(layer.src);
    const w = img.naturalWidth * layer.scaleX * scale;
    const h = img.naturalHeight * layer.scaleY * scale;
    ctx.save();
    ctx.translate(layer.x * width, layer.y * height);
    ctx.rotate((layer.angle * Math.PI) / 180);
    ctx.globalAlpha = layer.opacity;
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();
  } catch (error) {
    console.warn(error);
  }
}

export interface RenderPanelOptions {
  /** Forces a background (used by the PDF to put the canopy on its fabric colour). */
  backgroundOverride?: string;
  transparentBackground?: boolean;
  scale?: number;
}

export async function renderPanelTexture(
  config: TentConfig,
  panel: PanelId,
  options: RenderPanelOptions = {},
): Promise<string> {
  const mode = panel === 'canopy' ? 'full' : config.panels[panel].mode;
  const { width, height } = getPanelTextureSize(panel, mode);
  const renderScale = options.scale ?? 1;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * renderScale);
  canvas.height = Math.round(height * renderScale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.scale(renderScale, renderScale);
  const design = config.panels[panel].design;
  const background =
    options.backgroundOverride ??
    (panel === 'canopy' ? config.canopyColor : design.background);
  if (!options.transparentBackground && background && background !== 'transparent') {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);
  }
  const designScale = designScaleForMode(panel, mode);
  for (const layer of design.layers) {
    if (layer.type === 'text') {
      drawTextLayer(ctx, layer, width, height, designScale);
    } else {
      // Images keep their pixel size across full/half wall modes; text scales
      // with the canvas height so a design always fits the shorter panel.
      await drawImageLayer(ctx, layer, width, height, 1);
    }
  }
  return canvas.toDataURL('image/png');
}

export async function renderAllPanelTextures(
  config: TentConfig,
): Promise<Partial<Record<PanelId, string>>> {
  const panels: PanelId[] = ['canopy', 'front', 'left', 'back', 'right'];
  const entries = await Promise.all(
    panels.map(async (panel) => {
      if (panel !== 'canopy' && config.panels[panel].mode === 'none') return null;
      // The canopy artwork is projected onto the 3D roof as a decal, so it must
      // stay transparent. Walls include their printed background colour.
      const texture = await renderPanelTexture(
        config,
        panel,
        panel === 'canopy' ? { transparentBackground: true } : {},
      );
      return [panel, texture] as const;
    }),
  );
  return Object.fromEntries(entries.filter(Boolean) as [PanelId, string][]);
}

function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const sw = w / scale;
  const sh = h / scale;
  const sx = (img.naturalWidth - sw) / 2;
  const sy = (img.naturalHeight - sh) / 2;
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

async function safeImage(src: string | undefined): Promise<HTMLImageElement | null> {
  if (!src) return null;
  try {
    return await loadImage(src);
  } catch {
    return null;
  }
}

function drawWallQuad(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  color: string,
  x: number,
  y: number,
  width: number,
  height: number,
  slope: number,
  alpha = 1,
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.transform(1, slope, 0, 1, x, y);
  if (img) {
    drawImageCover(ctx, img, 0, 0, width, height);
  } else {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.restore();
}

/**
 * A lightweight 2.5D product illustration used for the PDF cover and the
 * designer's mini preview. It uses the exact same panel textures as the 3D
 * scene, so it stays in sync without creating a second WebGL context.
 */
export async function renderTentMockup(
  config: TentConfig,
  textures: Partial<Record<PanelId, string>>,
): Promise<string> {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 760;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const bg = ctx.createLinearGradient(0, 0, 0, 760);
  bg.addColorStop(0, '#f8fafc');
  bg.addColorStop(1, '#e4ebf2');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1200, 760);

  // soft floor glow
  const glow = ctx.createRadialGradient(600, 660, 20, 600, 660, 430);
  glow.addColorStop(0, 'rgba(23, 33, 43, 0.18)');
  glow.addColorStop(1, 'rgba(23, 33, 43, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.ellipse(600, 665, 440, 90, 0, 0, Math.PI * 2);
  ctx.fill();

  const [canopyImg, frontImg, leftImg, rightImg] = await Promise.all([
    safeImage(textures.canopy),
    safeImage(textures.front),
    safeImage(textures.left),
    safeImage(textures.right),
  ]);

  const canopy = config.canopyColor;
  const frontMode = config.panels.front.mode;
  const leftMode = config.panels.left.mode;
  const rightMode = config.panels.right.mode;
  const fullTop = 350;
  const floor = 650;
  const wallTop = (mode: 'none' | 'full' | 'half') => (mode === 'half' ? 500 : fullTop);

  // legs
  ctx.strokeStyle = '#3d4650';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(330, 640);
  ctx.lineTo(330, 705);
  ctx.moveTo(870, 640);
  ctx.lineTo(870, 705);
  ctx.moveTo(205, 600);
  ctx.lineTo(205, 655);
  ctx.moveTo(995, 600);
  ctx.lineTo(995, 655);
  ctx.stroke();

  // left wall
  if (leftMode !== 'none') {
    const top = wallTop(leftMode);
    drawWallQuad(
      ctx,
      leftImg,
      config.panels.left.design.background,
      190,
      top,
      140,
      floor - top,
      0.3,
      0.94,
    );
  }
  // right wall
  if (rightMode !== 'none') {
    const top = wallTop(rightMode);
    drawWallQuad(
      ctx,
      rightImg,
      config.panels.right.design.background,
      870,
      top,
      140,
      floor - top,
      -0.3,
      0.94,
    );
  }

  // open interior
  if (frontMode === 'none') {
    ctx.fillStyle = 'rgba(23, 33, 43, 0.06)';
    ctx.fillRect(330, fullTop, 540, floor - fullTop);
  }

  // front wall
  if (frontMode !== 'none') {
    const top = wallTop(frontMode);
    if (frontImg) {
      drawImageCover(ctx, frontImg, 330, top, 540, floor - top);
    } else {
      ctx.fillStyle = config.panels.front.design.background;
      ctx.fillRect(330, top, 540, floor - top);
    }
    ctx.strokeStyle = 'rgba(23, 33, 43, 0.15)';
    ctx.lineWidth = 2;
    ctx.strokeRect(330, top, 540, floor - top);
  }

  // canopy roof planes
  const peak: [number, number] = [600, 110];
  const fl: [number, number] = [330, 350];
  const fr: [number, number] = [870, 350];
  const bl: [number, number] = [180, 310];
  const br: [number, number] = [1020, 310];

  const triangle = (a: [number, number], b: [number, number], c: [number, number], fill: string) => {
    ctx.beginPath();
    ctx.moveTo(...a);
    ctx.lineTo(...b);
    ctx.lineTo(...c);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  };

  triangle(peak, fl, fr, shade(canopy, 22));
  triangle(peak, bl, fl, shade(canopy, -28));
  triangle(peak, fr, br, shade(canopy, -10));

  // canopy artwork clipped to the front roof face
  if (canopyImg) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(...peak);
    ctx.lineTo(...fl);
    ctx.lineTo(...fr);
    ctx.closePath();
    ctx.clip();
    ctx.globalAlpha = 0.96;
    const targetW = 540;
    const targetH = 260;
    const imgRatio = canopyImg.naturalWidth / canopyImg.naturalHeight;
    let dw = targetW;
    let dh = dw / imgRatio;
    if (dh < targetH) {
      dh = targetH;
      dw = dh * imgRatio;
    }
    ctx.drawImage(canopyImg, 600 - dw / 2, 110 + (240 - dh) / 2, dw, dh);
    ctx.restore();
  }

  // valance band
  const valanceH = 44;
  if (canopyImg) {
    drawImageCover(ctx, canopyImg, 330, 350, 540, valanceH);
  } else {
    ctx.fillStyle = shade(canopy, -12);
    ctx.fillRect(330, 350, 540, valanceH);
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.lineWidth = 2;
  ctx.strokeRect(330, 350, 540, valanceH);

  // roof seams and highlights
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(...peak);
  ctx.lineTo(600, 360);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(23, 33, 43, 0.12)';
  ctx.beginPath();
  ctx.moveTo(...peak);
  ctx.lineTo(...fl);
  ctx.moveTo(...peak);
  ctx.lineTo(...fr);
  ctx.stroke();

  // peak cap
  ctx.fillStyle = '#2a323a';
  ctx.beginPath();
  ctx.arc(600, 108, 7, 0, Math.PI * 2);
  ctx.fill();

  // subtle label
  const size = getSize(config.size);
  ctx.fillStyle = 'rgba(23, 33, 43, 0.5)';
  ctx.font = '600 18px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${size.label} custom canopy`, 36, 720);

  return canvas.toDataURL('image/png');
}

export function getPanelAspectSafe(panel: PanelId, mode: 'full' | 'half' | 'none'): number {
  return getPanelAspect(panel, mode);
}
