import {
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import {
  ContactShadows,
  Grid,
  Html,
  OrbitControls,
  useGLTF,
  useProgress,
} from '@react-three/drei';
import {
  Box3,
  CanvasTexture,
  Color,
  DoubleSide,
  FrontSide,
  Mesh,
  Object3D,
  SRGBColorSpace,
  Texture,
  Vector3,
  type Material,
  type MeshStandardMaterial,
} from 'three';
import { Maximize2, Rotate3D, RotateCcw } from 'lucide-react';
import { useConfigurator } from '../../state/configuratorStore';
import { getSize, PANEL_DEFS } from '../../config/product';
import type { PanelId, TentConfig, WallPanelId } from '../../types';
import { ErrorBoundary } from '../ui/ErrorBoundary';

type CameraView = 'orbit' | 'front' | 'back' | 'left' | 'right' | 'top';

const VIEWS: { id: CameraView; label: string }[] = [
  { id: 'orbit', label: 'Orbit' },
  { id: 'front', label: 'Front' },
  { id: 'back', label: 'Back' },
  { id: 'left', label: 'Left' },
  { id: 'right', label: 'Right' },
  { id: 'top', label: 'Top' },
];

interface Metrics {
  scale: number;
  width: number;
  height: number;
  half: number;
  eaveY: number;
  peakY: number;
  center: Vector3;
  minY: number;
}

function computeMetrics(scene: Object3D, widthFt: number): Metrics {
  const box = new Box3().setFromObject(scene);
  const size = new Vector3();
  const center = new Vector3();
  box.getSize(size);
  box.getCenter(center);
  const scale = (widthFt * 0.3048) / Math.max(0.001, size.x);
  let fabricMin = Number.POSITIVE_INFINITY;
  let fabricMax = Number.NEGATIVE_INFINITY;
  scene.traverse((object) => {
    if (!(object as Mesh).isMesh) return;
    const material = (object as Mesh).material;
    const materials = Array.isArray(material) ? material : [material];
    const isFabric = materials.some((m) => /fabric/i.test(m?.name ?? ''));
    if (!isFabric) return;
    const fabricBox = new Box3().setFromObject(object);
    fabricMin = Math.min(fabricMin, fabricBox.min.y);
    fabricMax = Math.max(fabricMax, fabricBox.max.y);
  });
  const width = size.x * scale;
  const height = size.y * scale;
  const eaveY = Number.isFinite(fabricMin)
    ? (fabricMin - box.min.y) * scale
    : height * 0.42;
  const peakY = Number.isFinite(fabricMax)
    ? (fabricMax - box.min.y) * scale
    : height;
  return {
    scale,
    width,
    height,
    half: width / 2,
    eaveY: Math.max(0.45, eaveY),
    peakY: Math.max(eaveY + 0.2, peakY),
    center,
    minY: box.min.y,
  };
}

function cloneScene(scene: Object3D, weave: Texture, canopyColor: string): Object3D {
  const clone = scene.clone(true);
  clone.traverse((object) => {
    if (!(object as Mesh).isMesh) return;
    const mesh = object as Mesh;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map((material) => material.clone());
    } else if (mesh.material) {
      mesh.material = mesh.material.clone();
    }
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    materials.forEach((entry) => {
      const name = (entry?.name ?? '').toLowerCase();
      if (!name.includes('fabric')) return;
      const material = entry as MeshStandardMaterial;
      // Replace the baked 2K fabric maps before the model is first rendered so
      // the original texture pages never reach the GPU. This keeps the scene
      // light enough to run comfortably on integrated graphics.
      material.map = weave;
      material.color = new Color(canopyColor);
      if (name.includes('inner')) material.color.multiplyScalar(0.82);
      material.roughness = 0.92;
      material.metalness = 0;
      material.needsUpdate = true;
    });
  });
  return clone;
}

function useDataTexture(dataUrl: string | undefined): Texture | null {
  const [texture, setTexture] = useState<Texture | null>(null);
  useEffect(() => {
    if (!dataUrl) {
      setTexture(null);
      return;
    }
    let cancelled = false;
    const image = new Image();
    image.onload = () => {
      if (cancelled) return;
      const next = new Texture(image);
      next.colorSpace = SRGBColorSpace;
      next.anisotropy = 4;
      next.needsUpdate = true;
      setTexture(next);
    };
    image.onerror = () => {
      if (!cancelled) setTexture(null);
    };
    image.src = dataUrl;
    return () => {
      cancelled = true;
    };
  }, [dataUrl]);
  useEffect(() => {
    return () => {
      texture?.dispose();
    };
  }, [texture]);
  return texture;
}

function useFabricWeaveTexture(): Texture {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, 128, 128);
      ctx.strokeStyle = 'rgba(0,0,0,0.055)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 128; i += 4) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, 128);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(128, i);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      for (let i = 0; i < 240; i += 1) {
        ctx.fillRect(Math.random() * 128, Math.random() * 128, 1, 1);
      }
    }
    const next = new CanvasTexture(canvas);
    next.colorSpace = SRGBColorSpace;
    next.wrapS = 1000;
    next.wrapT = 1000;
    next.repeat.set(5, 5);
    next.anisotropy = 4;
    next.needsUpdate = true;
    return next;
  }, []);
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}

function TentModel({
  scene,
  metrics,
  canopyColor,
}: {
  scene: Object3D;
  metrics: Metrics;
  canopyColor: string;
}) {
  const weave = useFabricWeaveTexture();
  const clone = useMemo(() => cloneScene(scene, weave, canopyColor), [scene, weave, canopyColor]);

  useEffect(() => {
    return () => {
      clone.traverse((object) => {
        if (!(object as Mesh).isMesh) return;
        const materials = Array.isArray((object as Mesh).material)
          ? ((object as Mesh).material as Material[])
          : [(object as Mesh).material as Material];
        materials.forEach((material) => material.dispose());
      });
    };
  }, [clone]);

  return (
    <group
      position={[
        -metrics.center.x * metrics.scale,
        -metrics.minY * metrics.scale,
        -metrics.center.z * metrics.scale,
      ]}
    >
      <primitive object={clone} scale={metrics.scale} dispose={null} />
    </group>
  );
}

function wallTransform(side: WallPanelId, half: number): { position: [number, number, number]; rotation: [number, number, number] } {
  switch (side) {
    case 'front':
      return { position: [0, 0, half], rotation: [0, 0, 0] };
    case 'back':
      return { position: [0, 0, -half], rotation: [0, Math.PI, 0] };
    case 'left':
      return { position: [-half, 0, 0], rotation: [0, -Math.PI / 2, 0] };
    case 'right':
      return { position: [half, 0, 0], rotation: [0, Math.PI / 2, 0] };
  }
}

function TentWalls({
  config,
  metrics,
  textures,
}: {
  config: TentConfig;
  metrics: Metrics;
  textures: Partial<Record<PanelId, string>>;
}) {
  const sides: WallPanelId[] = ['front', 'left', 'back', 'right'];
  return (
    <group>
      {sides.map((side) => {
        const panel = config.panels[side];
        if (panel.mode === 'none') return null;
        const texture = textures[side];
        const height = panel.mode === 'half' ? metrics.eaveY * 0.52 : metrics.eaveY;
        const y = height / 2;
        const half = metrics.half * 0.998;
        const transform = wallTransform(side, half);
        return (
          <group key={side} position={transform.position} rotation={transform.rotation}>
            <WallPlane
              texture={texture}
              width={metrics.width}
              height={height}
              y={y}
              z={0.006}
              color={panel.design.background}
              doubleSided={panel.printSide === 'double'}
            />
            {panel.printSide === 'single' ? (
              <WallPlane
                texture={undefined}
                width={metrics.width}
                height={height}
                y={y}
                z={-0.006}
                color={lighten(panel.design.background, 0.12)}
                doubleSided={false}
                flip
              />
            ) : null}
          </group>
        );
      })}
    </group>
  );
}

function WallPlane({
  texture,
  width,
  height,
  y,
  z,
  color,
  doubleSided,
  flip,
}: {
  texture: string | undefined;
  width: number;
  height: number;
  y: number;
  z: number;
  color: string;
  doubleSided: boolean;
  flip?: boolean;
}) {
  const map = useDataTexture(texture);
  return (
    <mesh position={[0, y, z]} rotation={[0, flip ? Math.PI : 0, 0]} castShadow receiveShadow>
      <planeGeometry args={[width, height]} />
      <meshStandardMaterial
        map={map ?? undefined}
        color={map ? '#ffffff' : color}
        roughness={0.96}
        metalness={0}
        side={doubleSided ? DoubleSide : FrontSide}
        transparent={false}
      />
    </mesh>
  );
}

function CanopyDecals({
  config,
  metrics,
  textures,
}: {
  config: TentConfig;
  metrics: Metrics;
  textures: Partial<Record<PanelId, string>>;
}) {
  const texture = useDataTexture(textures.canopy);
  if (!texture) return null;
  const slopeRise = Math.max(0.2, metrics.peakY - metrics.eaveY);
  const slopeLength = Math.sqrt(slopeRise * slopeRise + metrics.half * metrics.half);
  const angle = Math.atan2(slopeRise, metrics.half);
  const decalHeight = slopeLength * 0.42;
  const decalWidth = Math.min(metrics.half * 1.35, decalHeight * 1.6);
  const t = 0.68;
  const y = metrics.peakY - slopeRise * t;
  const z = metrics.half * t;
  const normalOffset = 0.022;
  const sides: { rotation: [number, number, number]; z: number }[] = [
    { rotation: [0, 0, 0], z },
    { rotation: [0, Math.PI, 0], z },
    { rotation: [0, Math.PI / 2, 0], z },
    { rotation: [0, -Math.PI / 2, 0], z },
  ];
  return (
    <group>
      {sides.map((side, index) => (
        <group key={index} rotation={side.rotation}>
          <mesh
            position={[
              0,
              y + Math.cos(angle) * normalOffset,
              side.z + Math.sin(angle) * normalOffset,
            ]}
            rotation={[angle - Math.PI / 2, 0, 0]}
            renderOrder={3}
          >
            <planeGeometry args={[decalWidth, decalHeight]} />
            <meshStandardMaterial
              map={texture}
              transparent
              alphaTest={0.01}
              depthWrite={false}
              depthTest={false}
              side={FrontSide}
              roughness={0.9}
              metalness={0}
              polygonOffset
              polygonOffsetFactor={-2}
              polygonOffsetUnits={-2}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function lighten(hex: string, amount: number): string {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = Number.parseInt(full, 16);
  if (Number.isNaN(num)) return hex;
  const r = Math.min(255, ((num >> 16) & 255) + Math.round(255 * amount));
  const g = Math.min(255, ((num >> 8) & 255) + Math.round(255 * amount));
  const b = Math.min(255, (num & 255) + Math.round(255 * amount));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

function CameraRig({
  view,
  metrics,
  controlsRef,
}: {
  view: CameraView;
  metrics: Metrics;
  controlsRef: RefObject<any>;
}) {
  const { camera } = useThree();
  useEffect(() => {
    const distance = Math.max(metrics.width, metrics.height) * 1.9 + 0.9;
    const target = new Vector3(0, metrics.height * 0.44, 0);
    let position: Vector3;
    let up = new Vector3(0, 1, 0);
    switch (view) {
      case 'front':
        position = new Vector3(0, metrics.height * 0.55, distance);
        break;
      case 'back':
        position = new Vector3(0, metrics.height * 0.55, -distance);
        break;
      case 'left':
        position = new Vector3(-distance, metrics.height * 0.55, 0);
        break;
      case 'right':
        position = new Vector3(distance, metrics.height * 0.55, 0);
        break;
      case 'top':
        position = new Vector3(0.01, metrics.height * 3.1, 0.01);
        target.set(0, 0, 0);
        up = new Vector3(0, 0, -1);
        break;
      case 'orbit':
      default:
        position = new Vector3(distance * 0.8, metrics.height * 1.02, distance * 0.9);
        break;
    }
    camera.position.copy(position);
    camera.up.copy(up);
    camera.lookAt(target);
    const controls = controlsRef.current;
    if (controls) {
      controls.target.copy(target);
      controls.update();
    }
  }, [camera, controlsRef, metrics, view]);
  return null;
}

function SceneError() {
  return (
    <Html center>
      <div className="scene-error">
        <strong>3D model could not load</strong>
        <span>Check that the GLB files are available in /models.</span>
      </div>
    </Html>
  );
}

function SceneContent({
  config,
  textures,
  view,
  controlsRef,
}: {
  config: TentConfig;
  textures: Partial<Record<PanelId, string>>;
  view: CameraView;
  controlsRef: RefObject<any>;
}) {
  const size = getSize(config.size);
  const { scene } = useGLTF(size.modelUrl);
  const metrics = useMemo(() => computeMetrics(scene, size.widthFt), [scene, size.widthFt]);

  return (
    <>
      <CameraRig view={view} metrics={metrics} controlsRef={controlsRef} />
      <ambientLight intensity={0.55} />
      <hemisphereLight args={['#ffffff', '#9aa8b6', 1.35]} />
      <directionalLight
        position={[5, 8, 6]}
        intensity={2.4}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={6}
        shadow-camera-bottom={-6}
        shadow-bias={-0.0004}
      />
      <directionalLight position={[-5, 4, -4]} intensity={0.85} color="#dfe9ff" />

      <TentModel scene={scene} metrics={metrics} canopyColor={config.canopyColor} />
      <TentWalls config={config} metrics={metrics} textures={textures} />
      <CanopyDecals config={config} metrics={metrics} textures={textures} />

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.004, 0]} receiveShadow>
        <circleGeometry args={[24, 72]} />
        <meshStandardMaterial color="#dfe6ec" roughness={0.98} metalness={0} />
      </mesh>
      <Grid
        position={[0, 0.001, 0]}
        args={[24, 24]}
        cellSize={0.5}
        cellThickness={0.6}
        cellColor="#cbd4dd"
        sectionSize={2}
        sectionThickness={1}
        sectionColor="#b7c3ce"
        fadeDistance={18}
        fadeStrength={1.5}
        infiniteGrid
      />
      <ContactShadows
        position={[0, 0.002, 0]}
        opacity={0.38}
        scale={Math.max(7, metrics.width * 3.2)}
        blur={2.6}
        far={4}
        resolution={512}
        color="#1d2a36"
      />
    </>
  );
}

function SceneLoader() {
  const { active, progress } = useProgress();
  if (!active) return null;
  return (
    <div className="scene-loader">
      <span className="scene-loader__spinner" />
      <span>Loading 3D model · {Math.round(progress)}%</span>
    </div>
  );
}

export default function TentScene({ className }: { className?: string }) {
  const config = useConfigurator((s) => s.config);
  const textures = useConfigurator((s) => s.textures);
  const [view, setView] = useState<CameraView>('orbit');
  const controlsRef = useRef<any>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const toggleFullscreen = () => {
    const element = containerRef.current;
    if (!element) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void element.requestFullscreen?.();
  };

  return (
    <div className={`tent-scene ${className ?? ''}`} ref={containerRef}>
      <Canvas
        shadows
        dpr={[1, 1.75]}
        camera={{ position: [4.2, 2.8, 4.6], fov: 35, near: 0.05, far: 100 }}
        gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true }}
        onCreated={({ gl }) => {
          gl.setClearColor(0x000000, 0);
        }}
      >
        <Suspense fallback={null}>
          <ErrorBoundary fallback={<SceneError />}>
            <SceneContent config={config} textures={textures} view={view} controlsRef={controlsRef} />
          </ErrorBoundary>
        </Suspense>
        <OrbitControls
          ref={controlsRef}
          makeDefault
          enableDamping
          dampingFactor={0.08}
          minDistance={1}
          maxDistance={28}
          maxPolarAngle={Math.PI / 2.02}
          target={[0, 1, 0]}
        />
      </Canvas>

      <SceneLoader />

      <div className="scene-controls" role="group" aria-label="3D camera view">
        {VIEWS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={view === item.id ? 'is-active' : ''}
            onClick={() => setView(item.id)}
          >
            {item.label}
          </button>
        ))}
        <span className="scene-controls__divider" />
        <button type="button" onClick={() => setView('orbit')} title="Reset view">
          <RotateCcw size={14} />
        </button>
        <button type="button" onClick={toggleFullscreen} title="Fullscreen">
          <Maximize2 size={14} />
        </button>
      </div>

      <div className="scene-badge">
        <Rotate3D size={13} /> Live 3D · synced with 2D
      </div>
      <div className="scene-hint">
        Left-click drag to rotate · scroll to zoom · right-click drag to pan
      </div>
    </div>
  );
}
