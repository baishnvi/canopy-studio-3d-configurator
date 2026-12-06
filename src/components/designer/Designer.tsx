import { useRef, useState } from 'react';
import {
  Copy,
  ImagePlus,
  Layers3,
  Loader2,
  MoveDown,
  MoveUp,
  Palette,
  Redo2,
  RotateCcw,
  Square,
  Tent,
  Trash2,
  Type,
  Undo2,
  X,
} from 'lucide-react';
import { PanelCanvas, type PanelCanvasHandle } from './PanelCanvas';
import { SelectedLayerControls } from './SelectedLayerControls';
import { TentThumbnail } from './TentThumbnail';
import { useConfigurator, getEnabledPanels } from '../../state/configuratorStore';
import { CANOPY_COLORS, PANEL_DEFS, WALL_COLORS, WALL_MODES } from '../../config/product';
import { processImageFile } from '../../lib/imageUpload';
import { toast } from '../../state/toastStore';

export function Designer() {
  const canvasRef = useRef<PanelCanvasHandle>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const activePanel = useConfigurator((s) => s.activePanel);
  const config = useConfigurator((s) => s.config);
  const setActivePanel = useConfigurator((s) => s.setActivePanel);
  const setSelectedLayer = useConfigurator((s) => s.setSelectedLayer);
  const setCanopyColor = useConfigurator((s) => s.setCanopyColor);
  const setPanelBackground = useConfigurator((s) => s.setPanelBackground);
  const undo = useConfigurator((s) => s.undo);
  const redo = useConfigurator((s) => s.redo);
  const past = useConfigurator((s) => s.past);
  const future = useConfigurator((s) => s.future);
  const setView = useConfigurator((s) => s.setView);
  const [bgOpen, setBgOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(false);

  const def = PANEL_DEFS[activePanel];
  const panel = config.panels[activePanel];
  const enabledPanels = getEnabledPanels(config);
  const background = activePanel === 'canopy' ? config.canopyColor : panel.design.background;
  const swatches = activePanel === 'canopy' ? CANOPY_COLORS : WALL_COLORS;
  const modeLabel = activePanel === 'canopy' ? 'Roof print' : WALL_MODES.find((m) => m.id === panel.mode)?.label;

  const call = (fn: (handle: PanelCanvasHandle) => void) => {
    const handle = canvasRef.current;
    if (handle) fn(handle);
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const processed = await processImageFile(file);
      await canvasRef.current?.addImage(processed);
      toast(`${processed.name} added to ${def.label.toLowerCase()}.`, 'success');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Could not add that image.', 'error');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className={`designer ${inspectorOpen ? 'is-inspector-open' : ''}`}>
      <div className="designer__top">
        <div className="panel-tabs" role="tablist" aria-label="Tent panels">
          {enabledPanels.map((id) => {
            const p = config.panels[id];
            const Icon = id === 'canopy' ? Tent : Square;
            const active = activePanel === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`panel-tab ${active ? 'is-active' : ''}`}
                onClick={() => setActivePanel(id)}
              >
                <Icon size={15} />
                <span>{PANEL_DEFS[id].shortLabel}</span>
                {p.design.layers.length ? <span className="panel-tab__dot" aria-label="Has artwork" /> : null}
              </button>
            );
          })}
        </div>
        <div className="panel-meta">
          <span className="badge badge--dark">{modeLabel}</span>
          {activePanel !== 'canopy' ? (
            <span className="badge">{panel.printSide === 'double' ? 'Double-sided' : 'Single-sided'}</span>
          ) : null}
          <button
            type="button"
            className="mini-button inspector-toggle"
            onClick={() => setInspectorOpen((open) => !open)}
          >
            <Layers3 size={13} /> Layers
          </button>
        </div>
      </div>

      <div className="designer__body">
        <div className="designer__toolrail">
          <button
            type="button"
            className="tool-button"
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            title="Upload artwork"
          >
            {uploading ? <Loader2 size={18} className="spin" /> : <ImagePlus size={18} />}
            <span>Uploads</span>
          </button>
          <button
            type="button"
            className="tool-button"
            onClick={() => call((h) => h.addText())}
            title="Add text"
          >
            <Type size={18} />
            <span>Text</span>
          </button>
          <button
            type="button"
            className={`tool-button ${bgOpen ? 'is-active' : ''}`}
            onClick={() => setBgOpen((open) => !open)}
            title="Change background colour"
          >
            <Palette size={18} />
            <span>Colour</span>
          </button>
          <button
            type="button"
            className="tool-button"
            onClick={() => setInspectorOpen((open) => !open)}
            title="Layers and properties"
          >
            <Layers3 size={18} />
            <span>Layers</span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            hidden
            onChange={(event) => {
              void handleFile(event.target.files?.[0]);
              event.target.value = '';
            }}
          />
        </div>

        <div className="designer__canvas-col">
          <div className="canvas-stage">
            <div className="canvas-stage__topline">
              <div>
                <span className="eyebrow">{def.label}</span>
                <h3>{activePanel === 'canopy' ? 'Design the roof print' : `Design the ${def.shortLabel.toLowerCase()} wall`}</h3>
              </div>
              <span className="canvas-stage__hint">
                Drag to move · corners to scale · top handle to rotate
              </span>
            </div>
            <PanelCanvas ref={canvasRef} panelId={activePanel} />
            <div className="canvas-stage__footer">
              <span>
                Safe area guides are shown in the editor but are never printed.
              </span>
              <span>{background.toUpperCase()}</span>
            </div>
            <TentThumbnail onOpen3D={() => setView('3d')} />
          </div>

          <div className="designer__bottombar">
            <div className="bottombar-group">
              <button type="button" onClick={undo} disabled={!past.length} title="Undo">
                <Undo2 size={15} />
              </button>
              <button type="button" onClick={redo} disabled={!future.length} title="Redo">
                <Redo2 size={15} />
              </button>
            </div>
            <span className="bottombar-divider" />
            <div className="bottombar-group">
              <button type="button" onClick={() => call((h) => h.bringForward())} title="Bring forward">
                <MoveUp size={15} />
              </button>
              <button type="button" onClick={() => call((h) => h.sendBackward())} title="Send backward">
                <MoveDown size={15} />
              </button>
              <button type="button" onClick={() => call((h) => void h.duplicateSelected())} title="Duplicate layer">
                <Copy size={15} />
              </button>
              <button type="button" onClick={() => call((h) => h.deleteSelected())} title="Delete layer">
                <Trash2 size={15} />
              </button>
            </div>
            <span className="bottombar-divider" />
            <button
              type="button"
              className="bottombar-reset"
              onClick={() => {
                call((h) => h.clearPanel());
                setSelectedLayer(null);
                toast(`${def.label} cleared.`, 'info');
              }}
            >
              <RotateCcw size={14} /> Clear panel
            </button>
            <span className="bottombar-spacer" />
            <span className="bottombar-note">
              <Layers3 size={13} /> {panel.design.layers.length} layer(s)
            </span>
          </div>
        </div>

        <aside className="designer__inspector">
          <button type="button" className="inspector-close" onClick={() => setInspectorOpen(false)}>
            <X size={15} /> Close
          </button>
          <SelectedLayerControls
            onUpdateText={(patch) => call((h) => h.updateSelectedText(patch))}
            onUpdateImage={(patch) => call((h) => h.updateSelectedImage(patch))}
            onDelete={() => call((h) => h.deleteSelected())}
            onBringForward={() => call((h) => h.bringForward())}
            onSendBackward={() => call((h) => h.sendBackward())}
            onDuplicate={() => call((h) => void h.duplicateSelected())}
            onSelectLayer={(id) => setSelectedLayer(id)}
          />
        </aside>
      </div>

      {bgOpen ? (
        <div className="colour-popover">
          <div className="colour-popover__head">
            <div>
              <span className="eyebrow">{activePanel === 'canopy' ? 'Canopy fabric' : 'Wall background'}</span>
              <strong>{background.toUpperCase()}</strong>
            </div>
            <button type="button" className="icon-button" onClick={() => setBgOpen(false)} aria-label="Close colour picker">
              <X size={15} />
            </button>
          </div>
          <div className="swatches">
            {swatches.map((color) => (
              <button
                key={color}
                type="button"
                className={`swatch ${background.toLowerCase() === color.toLowerCase() ? 'is-active' : ''}`}
                style={{ background: color }}
                onClick={() => {
                  if (activePanel === 'canopy') setCanopyColor(color);
                  else setPanelBackground(activePanel, color);
                }}
                aria-label={`Use ${color}`}
              />
            ))}
          </div>
          <label className="colour-popover__custom">
            <span>Custom colour</span>
            <input
              type="color"
              value={background}
              onChange={(e) => {
                if (activePanel === 'canopy') setCanopyColor(e.target.value);
                else setPanelBackground(activePanel, e.target.value);
              }}
            />
          </label>
          <p className="hint">
            {activePanel === 'canopy'
              ? 'This colour fills the fabric behind your roof artwork.'
              : 'This colour is printed as the wall background.'}
          </p>
        </div>
      ) : null}
    </div>
  );
}
