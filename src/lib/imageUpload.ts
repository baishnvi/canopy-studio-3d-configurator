import { loadImage } from './canvas';

const MAX_BYTES = 8 * 1024 * 1024;
const MAX_DIMENSION = 1500;

export interface ProcessedImage {
  dataUrl: string;
  name: string;
  naturalWidth: number;
  naturalHeight: number;
}

export async function processImageFile(file: File): Promise<ProcessedImage> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a PNG, JPG, WebP or SVG image.');
  }
  if (file.size > MAX_BYTES) {
    throw new Error('Image must be smaller than 8 MB.');
  }
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read that file.'));
    reader.readAsDataURL(file);
  });

  const img = await loadImage(rawDataUrl);
  const width = img.naturalWidth || 1200;
  const height = img.naturalHeight || 800;
  const ratio = Math.min(1, MAX_DIMENSION / Math.max(width, height));
  const outWidth = Math.max(1, Math.round(width * ratio));
  const outHeight = Math.max(1, Math.round(height * ratio));
  const canvas = document.createElement('canvas');
  canvas.width = outWidth;
  canvas.height = outHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Your browser could not prepare this image.');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, outWidth, outHeight);
  const preserveAlpha = file.type === 'image/png' || file.type === 'image/svg+xml' || file.type === 'image/webp';
  const mime = preserveAlpha ? 'image/png' : 'image/jpeg';
  const dataUrl = canvas.toDataURL(mime, 0.9);
  return {
    dataUrl,
    name: file.name.replace(/\.[^.]+$/, '') || 'Uploaded artwork',
    naturalWidth: outWidth,
    naturalHeight: outHeight,
  };
}
