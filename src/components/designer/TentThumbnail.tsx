import { useEffect, useState } from 'react';
import { Box, Loader2 } from 'lucide-react';
import { useConfigurator } from '../../state/configuratorStore';
import { renderTentMockup } from '../../lib/canvas';

interface TentThumbnailProps {
  onOpen3D?: () => void;
  compact?: boolean;
}

export function TentThumbnail({ onOpen3D, compact }: TentThumbnailProps) {
  const config = useConfigurator((s) => s.config);
  const textures = useConfigurator((s) => s.textures);
  const [src, setSrc] = useState('');
  const [busy, setBusy] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setBusy(true);
    const timer = window.setTimeout(async () => {
      const data = await renderTentMockup(config, textures);
      if (!cancelled) {
        setSrc(data);
        setBusy(false);
      }
    }, 100);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [config, textures]);

  return (
    <div className={`tent-thumbnail ${compact ? 'tent-thumbnail--compact' : ''}`}>
      <div className="tent-thumbnail__label">
        <span>
          <Box size={12} /> Live 3D
        </span>
        {onOpen3D ? (
          <button type="button" onClick={onOpen3D}>
            Open 3D
          </button>
        ) : null}
      </div>
      <div className="tent-thumbnail__image">
        {busy ? (
          <span className="tent-thumbnail__busy">
            <Loader2 size={16} className="spin" />
          </span>
        ) : null}
        {src ? <img src={src} alt="Live tent configuration preview" /> : null}
      </div>
    </div>
  );
}
