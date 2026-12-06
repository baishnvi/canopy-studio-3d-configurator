import { normalizeConfig } from '../state/configuratorStore';
import type { SavedDesign, TentConfig } from '../types';

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function exportConfigJson(config: TentConfig, filename = 'canopy-configuration.json') {
  const payload: SavedDesign = {
    version: 1,
    config,
    savedAt: new Date().toISOString(),
  };
  downloadBlob(
    new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }),
    filename,
  );
}

export async function readConfigFile(file: File): Promise<TentConfig> {
  if (!file.name.toLowerCase().endsWith('.json') && file.type !== 'application/json') {
    throw new Error('Please choose a JSON configuration file.');
  }
  if (file.size > 2 * 1024 * 1024) {
    throw new Error('Configuration file is too large.');
  }
  const text = await file.text();
  const parsed = JSON.parse(text) as Partial<SavedDesign> | Partial<TentConfig>;
  const candidate = 'config' in parsed && parsed.config ? parsed.config : parsed;
  return normalizeConfig(candidate);
}
