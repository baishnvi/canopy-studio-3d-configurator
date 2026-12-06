import { useEffect } from 'react';
import { useConfigurator } from '../state/configuratorStore';
import { renderAllPanelTextures } from '../lib/canvas';

export function useTextureSync() {
  const config = useConfigurator((s) => s.config);
  const setTextures = useConfigurator((s) => s.setTextures);

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const textures = await renderAllPanelTextures(config);
        if (!cancelled) setTextures(textures);
      } catch (error) {
        console.error('Could not render panel textures', error);
      }
    }, 120);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [config, setTextures]);
}
