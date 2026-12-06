import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  ChevronDown,
  Copy,
  Image as ImageIcon,
  Italic,
  Layers3,
  MoveDown,
  MoveUp,
  Trash2,
  Type,
} from 'lucide-react';
import type { ImageLayer, TextLayer } from '../../types';
import { FONT_FAMILIES, FONT_LABELS, PANEL_DEFS } from '../../config/product';
import { useConfigurator } from '../../state/configuratorStore';
import { layerLabel } from '../../lib/layers';

interface SelectedLayerControlsProps {
  onUpdateText: (patch: Partial<TextLayer>) => void;
  onUpdateImage: (patch: Partial<ImageLayer>) => void;
  onDelete: () => void;
  onBringForward: () => void;
  onSendBackward: () => void;
  onDuplicate: () => void;
  onSelectLayer: (id: string) => void;
}

export function SelectedLayerControls({
  onUpdateText,
  onUpdateImage,
  onDelete,
  onBringForward,
  onSendBackward,
  onDuplicate,
  onSelectLayer,
}: SelectedLayerControlsProps) {
  const activePanel = useConfigurator((s) => s.activePanel);
  const config = useConfigurator((s) => s.config);
  const selectedLayerId = useConfigurator((s) => s.selectedLayerId);
  const panel = config.panels[activePanel];
  const layers = panel.design.layers;
  const selected = layers.find((l) => l.id === selectedLayerId) ?? null;
  const def = PANEL_DEFS[activePanel];

  return (
    <div className="inspector">
      <div className="inspector__head">
        <div>
          <span className="eyebrow">Selected panel</span>
          <h3>{def.label}</h3>
        </div>
        <span className="badge">{def.kind === 'canopy' ? 'Roof print' : `${panel.mode} wall`}</span>
      </div>
      <p className="inspector__desc">{def.description}</p>

      {selected?.type === 'text' ? (
        <div className="control-group">
          <div className="control-group__title">
            <Type size={14} /> Text
          </div>
          <label className="field field--tight">
            <span className="field-label">Content</span>
            <textarea
              rows={2}
              value={selected.text}
              onChange={(e) => onUpdateText({ text: e.target.value })}
            />
          </label>
          <div className="control-row">
            <label className="field field--tight">
              <span className="field-label">Font</span>
              <select
                value={selected.fontFamily}
                onChange={(e) => onUpdateText({ fontFamily: e.target.value })}
              >
                {FONT_FAMILIES.map((font) => (
                  <option key={font} value={font}>
                    {FONT_LABELS[font] ?? font}
                  </option>
                ))}
              </select>
            </label>
            <label className="field field--tight field--size">
              <span className="field-label">Size</span>
              <input
                type="number"
                min={8}
                max={260}
                value={Math.round(selected.fontSize)}
                onChange={(e) => onUpdateText({ fontSize: Number(e.target.value) || 8 })}
              />
            </label>
          </div>
          <div className="button-row">
            <button
              type="button"
              className={`icon-toggle ${Number(selected.fontWeight) >= 700 ? 'is-active' : ''}`}
              onClick={() => onUpdateText({ fontWeight: Number(selected.fontWeight) >= 700 ? 400 : 700 })}
              aria-label="Bold"
            >
              <Bold size={15} />
            </button>
            <button
              type="button"
              className={`icon-toggle ${selected.fontStyle === 'italic' ? 'is-active' : ''}`}
              onClick={() => onUpdateText({ fontStyle: selected.fontStyle === 'italic' ? 'normal' : 'italic' })}
              aria-label="Italic"
            >
              <Italic size={15} />
            </button>
            <span className="button-row__divider" />
            {(['left', 'center', 'right'] as const).map((align) => {
              const Icon = align === 'left' ? AlignLeft : align === 'center' ? AlignCenter : AlignRight;
              return (
                <button
                  key={align}
                  type="button"
                  className={`icon-toggle ${selected.textAlign === align ? 'is-active' : ''}`}
                  onClick={() => onUpdateText({ textAlign: align })}
                  aria-label={`Align ${align}`}
                >
                  <Icon size={15} />
                </button>
              );
            })}
          </div>
          <div className="control-row">
            <label className="field field--tight field--color">
              <span className="field-label">Colour</span>
              <span className="color-field">
                <input
                  type="color"
                  value={selected.fill}
                  onChange={(e) => onUpdateText({ fill: e.target.value })}
                />
                <span>{selected.fill.toUpperCase()}</span>
              </span>
            </label>
            <label className="field field--tight">
              <span className="field-label">Spacing</span>
              <input
                type="range"
                min={0}
                max={200}
                value={selected.charSpacing}
                onChange={(e) => onUpdateText({ charSpacing: Number(e.target.value) })}
              />
            </label>
          </div>
          <label className="field field--tight">
            <span className="field-label">Opacity</span>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.05}
              value={selected.opacity}
              onChange={(e) => onUpdateText({ opacity: Number(e.target.value) })}
            />
          </label>
        </div>
      ) : null}

      {selected?.type === 'image' ? (
        <div className="control-group">
          <div className="control-group__title">
            <ImageIcon size={14} /> Image
          </div>
          <div className="image-meta">
            <strong>{selected.name}</strong>
            <span>
              {selected.naturalWidth} × {selected.naturalHeight}px
            </span>
          </div>
          <label className="field field--tight">
            <span className="field-label">Opacity</span>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.05}
              value={selected.opacity}
              onChange={(e) => onUpdateImage({ opacity: Number(e.target.value) })}
            />
          </label>
          <p className="hint">Drag the corner handles on the canvas to resize. Drag the top handle to rotate.</p>
        </div>
      ) : null}

      {selected ? (
        <div className="button-row button-row--wrap">
          <button type="button" className="mini-button" onClick={onBringForward}>
            <MoveUp size={13} /> Front
          </button>
          <button type="button" className="mini-button" onClick={onSendBackward}>
            <MoveDown size={13} /> Back
          </button>
          <button type="button" className="mini-button" onClick={onDuplicate}>
            <Copy size={13} /> Duplicate
          </button>
          <button type="button" className="mini-button mini-button--danger" onClick={onDelete}>
            <Trash2 size={13} /> Delete
          </button>
        </div>
      ) : (
        <p className="inspector__empty">
          Select a layer on the canvas to edit its typography, colour and placement.
        </p>
      )}

      <div className="layer-list">
        <div className="layer-list__head">
          <span>
            <Layers3 size={13} /> Layers
          </span>
          <span>{layers.length}</span>
        </div>
        {layers.length === 0 ? (
          <p className="layer-list__empty">No artwork yet. Add text or upload a logo.</p>
        ) : (
          [...layers].reverse().map((layer) => {
            const Icon = layer.type === 'text' ? Type : ImageIcon;
            return (
              <button
                key={layer.id}
                type="button"
                className={`layer-row ${layer.id === selectedLayerId ? 'is-active' : ''}`}
                onClick={() => onSelectLayer(layer.id)}
              >
                <span className="layer-row__icon">
                  <Icon size={13} />
                </span>
                <span className="layer-row__label">{layerLabel(layer)}</span>
                <ChevronDown size={13} className="layer-row__chevron" />
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
