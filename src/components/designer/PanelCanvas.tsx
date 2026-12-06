import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
} from 'react';
import {
  Canvas,
  FabricImage,
  FabricText,
  Line,
  Rect,
  Textbox,
  type FabricObject,
} from 'fabric';
import type { DesignLayer, ImageLayer, PanelId, TextLayer } from '../../types';
import {
  getPanelAspect,
  getPanelTextureSize,
  PANEL_DEFS,
} from '../../config/product';
import { useConfigurator } from '../../state/configuratorStore';
import { designScaleForMode } from '../../lib/canvas';
import { createId } from '../../lib/id';
import { createTextLayer } from '../../lib/layers';
import type { ProcessedImage } from '../../lib/imageUpload';

export interface PanelCanvasHandle {
  addText: () => void;
  addImage: (image: ProcessedImage) => Promise<void>;
  deleteSelected: () => void;
  bringForward: () => void;
  sendBackward: () => void;
  duplicateSelected: () => Promise<void>;
  clearPanel: () => void;
  updateSelectedText: (patch: Partial<TextLayer>) => void;
  updateSelectedImage: (patch: Partial<ImageLayer>) => void;
}

interface PanelCanvasProps {
  panelId: PanelId;
  className?: string;
}

const SELECTION_STYLE = {
  borderColor: '#171717',
  cornerColor: '#171717',
  cornerStrokeColor: '#ffffff',
  cornerStyle: 'circle' as const,
  cornerSize: 10,
  transparentCorners: false,
  borderScaleFactor: 1.6,
  padding: 6,
};

function isTextObject(object: FabricObject): object is Textbox {
  const type = String(object.type).toLowerCase();
  return type === 'textbox' || type === 'text';
}

function isImageObject(object: FabricObject): object is FabricImage {
  return String(object.type).toLowerCase() === 'image';
}

function objectToLayer(
  object: FabricObject,
  canvasWidth: number,
  canvasHeight: number,
  textScale: number,
): DesignLayer | null {
  if (object.isGuide) return null;
  if (!object.layerId) object.layerId = createId(isTextObject(object) ? 'text' : 'image');
  const x = (object.left ?? 0) / canvasWidth;
  const y = (object.top ?? 0) / canvasHeight;
  if (isTextObject(object)) {
    return {
      id: object.layerId,
      type: 'text',
      text: object.text ?? '',
      x,
      y,
      scaleX: object.scaleX ?? 1,
      scaleY: object.scaleY ?? 1,
      angle: object.angle ?? 0,
      opacity: object.opacity ?? 1,
      fill: String(object.fill ?? '#17212b'),
      fontFamily: object.fontFamily ?? 'Arial, Helvetica, sans-serif',
      fontSize: (object.fontSize ?? 84) / textScale,
      fontWeight: object.fontWeight ?? 700,
      fontStyle: object.fontStyle === 'italic' ? 'italic' : 'normal',
      textAlign: (object.textAlign ?? 'center') as TextLayer['textAlign'],
      charSpacing: object.charSpacing ?? 0,
      lineHeight: object.lineHeight ?? 1.05,
      stroke: String(object.stroke ?? '#000000'),
      strokeWidth: (object.strokeWidth ?? 0) / textScale,
      width: (object.width ?? 600) / textScale,
    };
  }
  if (isImageObject(object)) {
    const src = object.layerSrc || object.getSrc();
    return {
      id: object.layerId,
      type: 'image',
      src,
      name: object.layerName || 'Uploaded artwork',
      x,
      y,
      scaleX: object.scaleX ?? 1,
      scaleY: object.scaleY ?? 1,
      angle: object.angle ?? 0,
      opacity: object.opacity ?? 1,
      naturalWidth: object.width ?? 1,
      naturalHeight: object.height ?? 1,
    };
  }
  return null;
}

function makeTextObject(
  layer: TextLayer,
  textScale: number,
  canvasWidth: number,
  canvasHeight: number,
): Textbox {
  const object = new Textbox(layer.text, {
    left: layer.x * canvasWidth,
    top: layer.y * canvasHeight,
    width: layer.width * textScale,
    fontSize: layer.fontSize * textScale,
    fontFamily: layer.fontFamily,
    fontWeight: layer.fontWeight,
    fontStyle: layer.fontStyle,
    textAlign: layer.textAlign,
    charSpacing: layer.charSpacing,
    lineHeight: layer.lineHeight,
    fill: layer.fill,
    stroke: layer.stroke,
    strokeWidth: layer.strokeWidth * textScale,
    opacity: layer.opacity,
    angle: layer.angle,
    scaleX: layer.scaleX,
    scaleY: layer.scaleY,
    originX: 'center',
    originY: 'center',
    splitByGrapheme: false,
    objectCaching: false,
    ...SELECTION_STYLE,
  });
  object.layerId = layer.id;
  object.layerKind = 'text';
  object.setControlsVisibility({ mt: false, mb: false });
  return object;
}

async function makeImageObject(
  layer: ImageLayer,
  canvasWidth: number,
  canvasHeight: number,
): Promise<FabricImage> {
  const object = await FabricImage.fromURL(layer.src);
  object.set({
    left: layer.x * canvasWidth,
    top: layer.y * canvasHeight,
    scaleX: layer.scaleX,
    scaleY: layer.scaleY,
    angle: layer.angle,
    opacity: layer.opacity,
    originX: 'center',
    originY: 'center',
    ...SELECTION_STYLE,
  });
  object.layerId = layer.id;
  object.layerKind = 'image';
  object.layerSrc = layer.src;
  object.layerName = layer.name;
  return object;
}

export const PanelCanvas = forwardRef<PanelCanvasHandle, PanelCanvasProps>(function PanelCanvas(
  { panelId, className },
  ref,
) {
  const canvasElRef = useRef<HTMLCanvasElement | null>(null);
  const fabricRef = useRef<Canvas | null>(null);
  const loadingRef = useRef(true);
  const setPanelLayers = useConfigurator((s) => s.setPanelLayers);
  const setSelectedLayer = useConfigurator((s) => s.setSelectedLayer);
  const selectedLayerId = useConfigurator((s) => s.selectedLayerId);
  const revision = useConfigurator((s) => s.revision);
  const mode = useConfigurator((s) => (panelId === 'canopy' ? 'full' : s.config.panels[panelId].mode));
  const panel = useConfigurator((s) => s.config.panels[panelId]);
  const canopyColor = useConfigurator((s) => s.config.canopyColor);

  const { width, height } = getPanelTextureSize(panelId, mode);
  const textScale = designScaleForMode(panelId, mode);
  const aspect = getPanelAspect(panelId, mode);

  const syncLayers = useCallback(
    (history: boolean) => {
      const canvas = fabricRef.current;
      if (!canvas || loadingRef.current) return;
      const layers = canvas
        .getObjects()
        .map((object) => objectToLayer(object, width, height, textScale))
        .filter((layer): layer is DesignLayer => Boolean(layer));
      setPanelLayers(panelId, layers, history);
      const active = canvas.getActiveObject();
      setSelectedLayer(active?.layerId ?? null);
    },
    [height, panelId, setPanelLayers, setSelectedLayer, textScale, width],
  );

  useEffect(() => {
    const el = canvasElRef.current;
    if (!el) return;
    loadingRef.current = true;
    const state = useConfigurator.getState();
    const currentPanel = state.config.panels[panelId];
    const currentMode = panelId === 'canopy' ? 'full' : currentPanel.mode;
    const size = getPanelTextureSize(panelId, currentMode);
    const scale = designScaleForMode(panelId, currentMode);
    const canvas = new Canvas(el, {
      width: size.width,
      height: size.height,
      backgroundColor:
        panelId === 'canopy' ? state.config.canopyColor : currentPanel.design.background,
      preserveObjectStacking: true,
      selection: true,
      controlsAboveOverlay: true,
      enableRetinaScaling: true,
      uniformScaling: false,
    });
    fabricRef.current = canvas;
    canvas.setDimensions({ width: size.width, height: size.height });

    // Guides sit behind the artwork. They are never exported or included in
    // the structured configuration.
    const inset = PANEL_DEFS[panelId].safeInset;
    const safe = new Rect({
      left: size.width * inset,
      top: size.height * inset,
      width: size.width * (1 - inset * 2),
      height: size.height * (1 - inset * 2),
      fill: 'transparent',
      stroke: 'rgba(23, 33, 43, 0.28)',
      strokeWidth: 1,
      strokeDashArray: [6, 6],
      selectable: false,
      evented: false,
      excludeFromExport: true,
      isGuide: true,
    });
    canvas.add(safe);

    if (panelId === 'canopy') {
      const seamStyle = {
        stroke: 'rgba(23, 33, 43, 0.14)',
        strokeWidth: 1,
        strokeDashArray: [4, 7],
        selectable: false,
        evented: false,
        excludeFromExport: true,
        isGuide: true,
      };
      canvas.add(
        new Line([0, 0, size.width, size.height], seamStyle),
        new Line([size.width, 0, 0, size.height], seamStyle),
        new Line([size.width / 2, 0, size.width / 2, size.height], seamStyle),
        new Line([0, size.height / 2, size.width, size.height / 2], seamStyle),
      );
    } else {
      const foldStyle = {
        stroke: 'rgba(23, 33, 43, 0.12)',
        strokeWidth: 1,
        strokeDashArray: [4, 8],
        selectable: false,
        evented: false,
        excludeFromExport: true,
        isGuide: true,
      };
      canvas.add(
        new Line([size.width * 0.04, 0, size.width * 0.04, size.height], foldStyle),
        new Line([size.width * 0.96, 0, size.width * 0.96, size.height], foldStyle),
      );
    }

    const guideLabel = new FabricText(
      panelId === 'canopy'
        ? 'SAFE AREA · ARTWORK REPEATS ON ALL FOUR ROOF PANELS'
        : `SAFE AREA · ${currentMode === 'half' ? 'HALF' : 'FULL'} WALL`,
      {
        left: size.width / 2,
        top: size.height - Math.max(16, size.height * 0.035),
        originX: 'center',
        originY: 'center',
        fontFamily: 'Arial, Helvetica, sans-serif',
        fontSize: Math.max(10, size.height * 0.016),
        fill: 'rgba(23, 33, 43, 0.38)',
        selectable: false,
        evented: false,
        excludeFromExport: true,
        isGuide: true,
      },
    );
    canvas.add(guideLabel);

    const load = async () => {
      const objects: FabricObject[] = [];
      for (const layer of currentPanel.design.layers) {
        try {
          if (layer.type === 'text') objects.push(makeTextObject(layer, scale, size.width, size.height));
          else objects.push(await makeImageObject(layer, size.width, size.height));
        } catch (error) {
          console.warn('Could not load layer', layer.id, error);
        }
      }
      if (objects.length) canvas.add(...objects);
      loadingRef.current = false;
      canvas.requestRenderAll();
      setSelectedLayer(null);
    };
    void load();

    const onSelection = () => {
      const active = canvas.getActiveObject();
      setSelectedLayer(active?.layerId ?? null);
    };
    const onModified = () => syncLayers(true);
    const onLive = () => syncLayers(false);
    const onTextChanged = () => syncLayers(false);
    const onEditingExited = () => syncLayers(true);
    const onAddedOrRemoved = () => {
      if (!loadingRef.current) syncLayers(true);
    };

    canvas.on('selection:created', onSelection);
    canvas.on('selection:updated', onSelection);
    canvas.on('selection:cleared', () => setSelectedLayer(null));
    canvas.on('object:modified', onModified);
    canvas.on('object:moving', onLive);
    canvas.on('object:scaling', onLive);
    canvas.on('object:rotating', onLive);
    canvas.on('text:changed', onTextChanged);
    canvas.on('text:editing:exited', onEditingExited);
    canvas.on('object:added', onAddedOrRemoved);
    canvas.on('object:removed', onAddedOrRemoved);

    return () => {
      loadingRef.current = true;
      canvas.off();
      fabricRef.current = null;
      void canvas.dispose();
    };
  }, [panelId, mode, revision, setSelectedLayer, syncLayers]);

  // Keep the Fabric background in sync with the colour pickers without
  // recreating the canvas (which would interrupt editing).
  useEffect(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    canvas.backgroundColor = panelId === 'canopy' ? canopyColor : panel.design.background;
    canvas.requestRenderAll();
  }, [canopyColor, panel.design.background, panelId]);

  useEffect(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const active = canvas.getActiveObject();
    if (selectedLayerId) {
      if (active?.layerId === selectedLayerId) return;
      const object = canvas.getObjects().find((o) => o.layerId === selectedLayerId);
      if (object) {
        canvas.setActiveObject(object);
        canvas.requestRenderAll();
      }
    } else if (active) {
      canvas.discardActiveObject();
      canvas.requestRenderAll();
    }
  }, [selectedLayerId]);

  useImperativeHandle(
    ref,
    () => ({
      addText: () => {
        const canvas = fabricRef.current;
        if (!canvas) return;
        const layer = createTextLayer({
          x: 0.5,
          y: 0.5,
          text: 'YOUR TEXT',
          fontSize: 84,
          width: 640,
          fill: panelId === 'canopy' ? '#17212b' : '#17212b',
        });
        const object = makeTextObject(layer, textScale, width, height);
        canvas.add(object);
        canvas.setActiveObject(object);
        canvas.requestRenderAll();
      },
      addImage: async (image: ProcessedImage) => {
        const canvas = fabricRef.current;
        if (!canvas) return;
        const fit = Math.min(
          (width * 0.4) / Math.max(1, image.naturalWidth),
          (height * 0.4) / Math.max(1, image.naturalHeight),
          1,
        );
        const layer: ImageLayer = {
          id: createId('image'),
          type: 'image',
          src: image.dataUrl,
          name: image.name,
          x: 0.5,
          y: 0.5,
          scaleX: fit,
          scaleY: fit,
          angle: 0,
          opacity: 1,
          naturalWidth: image.naturalWidth,
          naturalHeight: image.naturalHeight,
        };
        const object = await makeImageObject(layer, width, height);
        canvas.add(object);
        canvas.setActiveObject(object);
        canvas.requestRenderAll();
      },
      deleteSelected: () => {
        const canvas = fabricRef.current;
        if (!canvas) return;
        const active = canvas.getActiveObjects().filter((o) => !o.isGuide);
        if (!active.length && selectedLayerId) {
          const fallback = canvas.getObjects().find((o) => o.layerId === selectedLayerId);
          if (fallback) active.push(fallback);
        }
        if (!active.length) return;
        canvas.discardActiveObject();
        canvas.remove(...active);
        canvas.requestRenderAll();
      },
      bringForward: () => {
        const canvas = fabricRef.current;
        const active = canvas?.getActiveObject();
        if (!canvas || !active) return;
        canvas.bringObjectForward(active);
        canvas.requestRenderAll();
        syncLayers(true);
      },
      sendBackward: () => {
        const canvas = fabricRef.current;
        const active = canvas?.getActiveObject();
        if (!canvas || !active) return;
        canvas.sendObjectBackwards(active);
        canvas.requestRenderAll();
        syncLayers(true);
      },
      duplicateSelected: async () => {
        const canvas = fabricRef.current;
        const active = canvas?.getActiveObject();
        if (!canvas || !active || active.isGuide) return;
        const layer = objectToLayer(active, width, height, textScale);
        if (!layer) return;
        const copy: DesignLayer = {
          ...layer,
          id: createId(layer.type),
          x: Math.min(0.92, Math.max(0.08, layer.x + 0.04)),
          y: Math.min(0.92, Math.max(0.08, layer.y + 0.04)),
        };
        const object =
          copy.type === 'text'
            ? makeTextObject(copy, textScale, width, height)
            : await makeImageObject(copy, width, height);
        canvas.add(object);
        canvas.setActiveObject(object);
        canvas.requestRenderAll();
      },
      clearPanel: () => {
        const canvas = fabricRef.current;
        if (!canvas) return;
        const objects = canvas.getObjects().filter((o) => !o.isGuide);
        canvas.discardActiveObject();
        canvas.remove(...objects);
        canvas.requestRenderAll();
      },
      updateSelectedText: (patch) => {
        const canvas = fabricRef.current;
        const active = canvas?.getActiveObject();
        if (!canvas || !active || !isTextObject(active)) return;
        const next: Record<string, unknown> = { ...patch };
        if (typeof patch.fontSize === 'number') next.fontSize = patch.fontSize * textScale;
        if (typeof patch.width === 'number') next.width = patch.width * textScale;
        if (typeof patch.strokeWidth === 'number') next.strokeWidth = patch.strokeWidth * textScale;
        delete next.id;
        delete next.type;
        delete next.x;
        delete next.y;
        active.set(next);
        canvas.requestRenderAll();
        syncLayers(false);
      },
      updateSelectedImage: (patch) => {
        const canvas = fabricRef.current;
        const active = canvas?.getActiveObject();
        if (!canvas || !active || !isImageObject(active)) return;
        const next: Record<string, unknown> = { ...patch };
        delete next.id;
        delete next.type;
        delete next.x;
        delete next.y;
        active.set(next);
        canvas.requestRenderAll();
        syncLayers(false);
      },
    }),
    [height, panelId, selectedLayerId, syncLayers, textScale, width],
  );

  return (
    <div className={`design-canvas-wrap ${className ?? ''}`} style={{ aspectRatio: String(aspect) }}>
      <canvas ref={canvasElRef} />
    </div>
  );
});
