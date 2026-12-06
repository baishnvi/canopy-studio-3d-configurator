import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  AddonId,
  DesignLayer,
  PanelId,
  PricingQuote,
  PrintSide,
  SizeId,
  TentConfig,
  WallMode,
} from '../types';
import { createDefaultConfig, panelIsEnabled } from '../config/product';

export type ViewMode = '2d' | '3d';
export type QuoteStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface ConfiguratorState {
  config: TentConfig;
  activePanel: PanelId;
  view: ViewMode;
  selectedLayerId: string | null;
  textures: Partial<Record<PanelId, string>>;
  quote: PricingQuote | null;
  quoteStatus: QuoteStatus;
  quoteError: string | null;
  quoteNonce: number;
  past: TentConfig[];
  future: TentConfig[];
  revision: number;
  hydrated: boolean;

  setSize: (size: SizeId) => void;
  setFrame: (frame: TentConfig['frame']) => void;
  setCanopyColor: (color: string) => void;
  setPanelMode: (panel: PanelId, mode: WallMode) => void;
  setPrintSide: (panel: PanelId, side: PrintSide) => void;
  setPanelBackground: (panel: PanelId, color: string) => void;
  setPanelLayers: (panel: PanelId, layers: DesignLayer[], history?: boolean) => void;
  updateLayer: (panel: PanelId, layerId: string, patch: Partial<DesignLayer>, history?: boolean) => void;
  removeLayer: (panel: PanelId, layerId: string, history?: boolean) => void;
  addLayer: (panel: PanelId, layer: DesignLayer, history?: boolean) => void;
  setNotes: (notes: string) => void;
  setQuantity: (quantity: number) => void;
  toggleAddon: (id: AddonId) => void;
  setActivePanel: (panel: PanelId) => void;
  setView: (view: ViewMode) => void;
  setSelectedLayer: (id: string | null) => void;
  setQuote: (quote: PricingQuote | null, status: QuoteStatus, error?: string | null) => void;
  refreshQuote: () => void;
  setTextures: (textures: Partial<Record<PanelId, string>>) => void;
  undo: () => void;
  redo: () => void;
  reset: () => void;
  importConfig: (config: TentConfig) => void;
  markHydrated: () => void;
}

let lastHistoryAt = 0;

function cloneConfig(config: TentConfig): TentConfig {
  return JSON.parse(JSON.stringify(config)) as TentConfig;
}

export function normalizeConfig(input: unknown): TentConfig {
  const fallback = createDefaultConfig();
  if (!input || typeof input !== 'object') return fallback;
  const raw = input as Partial<TentConfig>;
  const panels = { ...fallback.panels };
  if (raw.panels && typeof raw.panels === 'object') {
    (Object.keys(fallback.panels) as PanelId[]).forEach((id) => {
      const incoming = (raw.panels as Record<string, unknown>)[id];
      if (incoming && typeof incoming === 'object') {
        const p = incoming as Record<string, unknown>;
        const design = (p.design && typeof p.design === 'object' ? p.design : {}) as Record<string, unknown>;
        panels[id] = {
          ...fallback.panels[id],
          ...(typeof p.mode === 'string' ? { mode: p.mode as WallMode } : {}),
          ...(typeof p.printSide === 'string' ? { printSide: p.printSide as PrintSide } : {}),
          design: {
            background:
              typeof design.background === 'string'
                ? design.background
                : fallback.panels[id].design.background,
            layers: Array.isArray(design.layers)
              ? (design.layers as DesignLayer[]).filter((l) => l && (l.type === 'text' || l.type === 'image'))
              : [],
          },
        };
      }
    });
  }
  const addons = { ...fallback.addons };
  if (raw.addons && typeof raw.addons === 'object') {
    const rawAddons = raw.addons as Partial<Record<AddonId, unknown>>;
    (Object.keys(addons) as AddonId[]).forEach((id) => {
      const value = rawAddons[id];
      if (typeof value === 'boolean') addons[id] = value;
    });
  }
  return {
    ...fallback,
    ...raw,
    version: 1,
    panels,
    addons,
    quantity: Math.max(1, Math.min(100, Number(raw.quantity) || 1)),
    notes: typeof raw.notes === 'string' ? raw.notes.slice(0, 2000) : '',
  };
}

export const useConfigurator = create<ConfiguratorState>()(
  persist(
    (set, get) => {
      const applyConfig = (next: TentConfig, history = true) => {
        const current = get().config;
        if (JSON.stringify(current) === JSON.stringify(next)) return;
        const now = Date.now();
        const shouldPush = history && now - lastHistoryAt > 650;
        if (history) lastHistoryAt = now;
        set({
          config: next,
          past: shouldPush ? [...get().past.slice(-49), current] : get().past,
          future: history ? [] : get().future,
        });
      };

      const patchPanel = (panel: PanelId, patch: Partial<TentConfig['panels'][PanelId]>, history = true) => {
        const current = get().config;
        const next: TentConfig = {
          ...current,
          panels: {
            ...current.panels,
            [panel]: { ...current.panels[panel], ...patch },
          },
        };
        applyConfig(next, history);
      };

      return {
        config: createDefaultConfig(),
        activePanel: 'canopy',
        view: '2d',
        selectedLayerId: null,
        textures: {},
        quote: null,
        quoteStatus: 'idle',
        quoteError: null,
        quoteNonce: 0,
        past: [],
        future: [],
        revision: 0,
        hydrated: false,

        setSize: (size) => {
          applyConfig({ ...get().config, size });
        },
        setFrame: (frame) => {
          applyConfig({ ...get().config, frame });
        },
        setCanopyColor: (color) => {
          const current = get().config;
          applyConfig({
            ...current,
            canopyColor: color,
            panels: {
              ...current.panels,
              canopy: {
                ...current.panels.canopy,
                design: { ...current.panels.canopy.design, background: color },
              },
            },
          });
        },
        setPanelMode: (panel, mode) => {
          patchPanel(panel, { mode });
          if (panel !== 'canopy' && mode === 'none' && get().activePanel === panel) {
            set({ activePanel: 'canopy', selectedLayerId: null });
          }
          if (panel !== 'canopy' && mode !== 'none') {
            set({ activePanel: panel, selectedLayerId: null });
          }
        },
        setPrintSide: (panel, printSide) => {
          patchPanel(panel, { printSide });
        },
        setPanelBackground: (panel, color) => {
          const current = get().config;
          patchPanel(
            panel,
            {
              design: { ...current.panels[panel].design, background: color },
            },
            true,
          );
        },
        setPanelLayers: (panel, layers, history = true) => {
          const current = get().config;
          patchPanel(
            panel,
            {
              design: { ...current.panels[panel].design, layers },
            },
            history,
          );
        },
        addLayer: (panel, layer, history = true) => {
          const current = get().config;
          patchPanel(
            panel,
            {
              design: {
                ...current.panels[panel].design,
                layers: [...current.panels[panel].design.layers, layer],
              },
            },
            history,
          );
          set({ selectedLayerId: layer.id });
        },
        updateLayer: (panel, layerId, patch, history = true) => {
          const current = get().config;
          const layers = current.panels[panel].design.layers.map((l) =>
            l.id === layerId ? ({ ...l, ...patch } as DesignLayer) : l,
          );
          patchPanel(
            panel,
            { design: { ...current.panels[panel].design, layers } },
            history,
          );
        },
        removeLayer: (panel, layerId, history = true) => {
          const current = get().config;
          const layers = current.panels[panel].design.layers.filter((l) => l.id !== layerId);
          patchPanel(
            panel,
            { design: { ...current.panels[panel].design, layers } },
            history,
          );
          if (get().selectedLayerId === layerId) set({ selectedLayerId: null });
        },
        setNotes: (notes) => {
          applyConfig({ ...get().config, notes: notes.slice(0, 2000) }, false);
        },
        setQuantity: (quantity) => {
          applyConfig({ ...get().config, quantity: Math.max(1, Math.min(100, Math.round(quantity) || 1)) }, false);
        },
        toggleAddon: (id) => {
          const current = get().config;
          applyConfig({
            ...current,
            addons: { ...current.addons, [id]: !current.addons[id] },
          });
        },
        setActivePanel: (panel) => {
          if (!panelIsEnabled(get().config, panel)) return;
          set({ activePanel: panel, selectedLayerId: null });
        },
        setView: (view) => set({ view }),
        setSelectedLayer: (id) => set({ selectedLayerId: id }),
        setQuote: (quote, status, error = null) => set({ quote, quoteStatus: status, quoteError: error }),
        refreshQuote: () => set({ quoteNonce: get().quoteNonce + 1 }),
        setTextures: (textures) => set({ textures }),
        undo: () => {
          const { past, config, future } = get();
          if (!past.length) return;
          const previous = past[past.length - 1];
          set({
            config: cloneConfig(previous),
            past: past.slice(0, -1),
            future: [config, ...future].slice(0, 50),
            revision: get().revision + 1,
            selectedLayerId: null,
          });
        },
        redo: () => {
          const { future, config, past } = get();
          if (!future.length) return;
          const next = future[0];
          set({
            config: cloneConfig(next),
            past: [...past, config].slice(-50),
            future: future.slice(1),
            revision: get().revision + 1,
            selectedLayerId: null,
          });
        },
        reset: () => {
          set({
            config: createDefaultConfig(),
            activePanel: 'canopy',
            selectedLayerId: null,
            past: [...get().past.slice(-49), get().config],
            future: [],
            revision: get().revision + 1,
          });
        },
        importConfig: (config) => {
          set({
            config: normalizeConfig(config),
            activePanel: 'canopy',
            selectedLayerId: null,
            past: [...get().past.slice(-49), get().config],
            future: [],
            revision: get().revision + 1,
          });
        },
        markHydrated: () => set({ hydrated: true }),
      };
    },
    {
      name: 'canopy-studio-config-v1',
      version: 1,
      partialize: (state) => ({ config: state.config }),
      merge: (persisted, current) => {
        const p = persisted as { config?: TentConfig } | undefined;
        return {
          ...current,
          config: normalizeConfig(p?.config),
        };
      },
      onRehydrateStorage: () => (state) => {
        state?.markHydrated();
      },
    },
  ),
);

export function getEnabledPanels(config: TentConfig): PanelId[] {
  return (['canopy', 'front', 'left', 'back', 'right'] as PanelId[]).filter((p) =>
    panelIsEnabled(config, p),
  );
}
