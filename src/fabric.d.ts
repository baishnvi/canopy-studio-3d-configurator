import 'fabric';

declare module 'fabric' {
  interface FabricObject {
    layerId?: string;
    layerKind?: 'text' | 'image';
    layerSrc?: string;
    layerName?: string;
    isGuide?: boolean;
  }
}
