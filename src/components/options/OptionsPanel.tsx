import { useState } from 'react';
import {
  Check,
  ChevronDown,
  Frame,
  Layers3,
  Minus,
  Plus,
  Sparkles,
  Square,
  Tent,
} from 'lucide-react';
import type { AddonId, PanelId, WallMode } from '../../types';
import {
  ADDONS,
  FRAMES,
  PRINT_SIDES,
  SIZES,
  WALL_MODES,
  WALL_ORDER,
  PANEL_DEFS,
  panelIsEnabled,
} from '../../config/product';
import { useConfigurator } from '../../state/configuratorStore';
import { formatCurrency } from '../../lib/format';

function OptionSection({
  title,
  subtitle,
  children,
  defaultOpen = true,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <details
      className="option-section"
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary>
        <div>
          <span className="option-section__title">{title}</span>
          {subtitle ? <span className="option-section__subtitle">{subtitle}</span> : null}
        </div>
        <ChevronDown size={16} className="option-section__chevron" />
      </summary>
      <div className="option-section__body">{children}</div>
    </details>
  );
}

function wallModeLabel(mode: WallMode): string {
  return WALL_MODES.find((m) => m.id === mode)?.label ?? mode;
}

export function OptionsPanel() {
  const config = useConfigurator((s) => s.config);
  const quote = useConfigurator((s) => s.quote);
  const activePanel = useConfigurator((s) => s.activePanel);
  const setSize = useConfigurator((s) => s.setSize);
  const setFrame = useConfigurator((s) => s.setFrame);
  const setPanelMode = useConfigurator((s) => s.setPanelMode);
  const setPrintSide = useConfigurator((s) => s.setPrintSide);
  const toggleAddon = useConfigurator((s) => s.toggleAddon);
  const setNotes = useConfigurator((s) => s.setNotes);
  const setQuantity = useConfigurator((s) => s.setQuantity);
  const setActivePanel = useConfigurator((s) => s.setActivePanel);

  const wallPrice = (panel: PanelId) =>
    quote?.lines.find((line) => line.id === `wall-${panel}`)?.amount;
  const addonPrice = (id: AddonId) =>
    quote?.lines.find((line) => line.id === `addon-${id}`)?.amount;

  return (
    <div className="options-panel">
      <div className="options-panel__intro">
        <span className="eyebrow">Build your booth</span>
        <h2>Configure your tent</h2>
        <p>Every panel is independent. Change a size, add a wall, then make it yours.</p>
      </div>

      <OptionSection title="1 · Size" subtitle="Choose your footprint">
        <div className="size-grid">
          {SIZES.map((size) => (
            <button
              key={size.id}
              type="button"
              className={`size-card ${config.size === size.id ? 'is-active' : ''}`}
              onClick={() => setSize(size.id)}
              aria-pressed={config.size === size.id}
            >
              <span className="size-card__top">
                <span className="size-card__label">{size.label}</span>
                {size.popular ? <span className="pill pill--yellow">Popular</span> : null}
                {config.size === size.id ? <Check size={15} className="size-card__check" /> : null}
              </span>
              <span className="size-card__tagline">{size.tagline}</span>
            </button>
          ))}
        </div>
      </OptionSection>

      <OptionSection title="2 · Frame" subtitle="What ships with your canopy">
        <div className="stack">
          {FRAMES.map((frame) => (
            <button
              key={frame.id}
              type="button"
              className={`radio-card ${config.frame === frame.id ? 'is-active' : ''}`}
              onClick={() => setFrame(frame.id)}
              aria-pressed={config.frame === frame.id}
            >
              <span className="radio-card__mark">
                {config.frame === frame.id ? <Check size={13} /> : null}
              </span>
              <span className="radio-card__copy">
                <span className="radio-card__label">{frame.label}</span>
                <span className="radio-card__desc">{frame.description}</span>
              </span>
              {config.frame === frame.id ? <Frame size={18} className="radio-card__icon" /> : null}
            </button>
          ))}
        </div>
      </OptionSection>

      <OptionSection title="3 · Walls" subtitle="Print each side independently">
        <div className="wall-list">
          {WALL_ORDER.map((panel) => {
            const p = config.panels[panel];
            const enabled = p.mode !== 'none';
            const price = wallPrice(panel);
            return (
              <div
                key={panel}
                className={`wall-row ${enabled ? 'is-enabled' : ''} ${activePanel === panel ? 'is-active' : ''}`}
              >
                <button
                  type="button"
                  className="wall-row__name"
                  onClick={() => setActivePanel(panel)}
                  disabled={!enabled}
                  title={enabled ? `Customize ${PANEL_DEFS[panel].label}` : 'Add this wall to customize it'}
                >
                  <span className="wall-row__icon">
                    <Square size={15} />
                  </span>
                  <span>
                    <strong>{PANEL_DEFS[panel].shortLabel}</strong>
                    <small>{enabled ? 'Customize panel' : 'Not included'}</small>
                  </span>
                </button>
                <div className="wall-row__controls">
                  <div className="segmented segmented--small" role="group" aria-label={`${panel} wall option`}>
                    {WALL_MODES.map((mode) => (
                      <button
                        key={mode.id}
                        type="button"
                        className={p.mode === mode.id ? 'is-active' : ''}
                        onClick={() => setPanelMode(panel, mode.id)}
                        aria-pressed={p.mode === mode.id}
                      >
                        {wallModeLabel(mode.id)}
                      </button>
                    ))}
                  </div>
                  {enabled ? (
                    <>
                      <div className="segmented segmented--tiny" role="group" aria-label={`${panel} print side`}>
                        {PRINT_SIDES.map((side) => (
                          <button
                            key={side.id}
                            type="button"
                            className={p.printSide === side.id ? 'is-active' : ''}
                            onClick={() => setPrintSide(panel, side.id)}
                            aria-pressed={p.printSide === side.id}
                          >
                            {side.label.replace('-sided', '')}
                          </button>
                        ))}
                      </div>
                      <span className="wall-row__price">{price ? formatCurrency(price) : '—'}</span>
                    </>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
        <p className="hint">
          <Layers3 size={14} /> Enable a wall to unlock its own 2D canvas and 3D print area.
        </p>
      </OptionSection>

      <OptionSection title="4 · Extras" subtitle="Finishing touches and services">
        <div className="stack stack--tight">
          {ADDONS.map((addon) => {
            const checked = config.addons[addon.id];
            const price = addonPrice(addon.id);
            return (
              <label key={addon.id} className={`check-row ${checked ? 'is-checked' : ''}`}>
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleAddon(addon.id)}
                />
                <span className="check-row__box">{checked ? <Check size={12} /> : null}</span>
                <span className="check-row__copy">
                  <span className="check-row__label">{addon.label}</span>
                  <span className="check-row__desc">{addon.description}</span>
                </span>
                <span className="check-row__price">{price ? formatCurrency(price) : '—'}</span>
              </label>
            );
          })}
        </div>
      </OptionSection>

      <OptionSection title="5 · Quantity & notes" subtitle="Order details for production">
        <div className="quantity-row">
          <span className="field-label">Quantity</span>
          <div className="stepper">
            <button type="button" onClick={() => setQuantity(config.quantity - 1)} aria-label="Decrease quantity">
              <Minus size={14} />
            </button>
            <input
              type="number"
              min={1}
              max={100}
              value={config.quantity}
              onChange={(e) => setQuantity(Number(e.target.value))}
              aria-label="Quantity"
            />
            <button type="button" onClick={() => setQuantity(config.quantity + 1)} aria-label="Increase quantity">
              <Plus size={14} />
            </button>
          </div>
        </div>
        {config.quantity >= 3 ? (
          <p className="hint hint--yellow">
            <Sparkles size={14} /> Quantity discount applied: {config.quantity >= 5 ? '10%' : '5%'}.
          </p>
        ) : null}
        <label className="field">
          <span className="field-label">Design notes (optional)</span>
          <textarea
            value={config.notes}
            maxLength={2000}
            rows={3}
            placeholder="Pantone references, placement notes, install instructions…"
            onChange={(e) => setNotes(e.target.value)}
          />
        </label>
      </OptionSection>

      <div className="options-panel__footer">
        <Tent size={16} />
        <span>
          Built for {PANEL_DEFS[activePanel].label.toLowerCase()} · {config.panels[activePanel].design.layers.length} layer(s)
        </span>
      </div>
    </div>
  );
}
