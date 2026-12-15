export type Studio3DObjectType = 
  | 'box' 
  | 'butterfly' 
  | 'particles' 
  | 'light' 
  | 'camera' 
  | 'sphere' 
  | 'plane';

export type MaterialType = 
  | 'plastic' 
  | 'metal' 
  | 'glass' 
  | 'gold' 
  | 'silver' 
  | 'neon' 
  | 'matte' 
  | 'glossy';

export type ParticlePresetType = 
  | 'sparkles' 
  | 'stars' 
  | 'dust' 
  | 'magic' 
  | 'confetti' 
  | 'smoke' 
  | 'hearts' 
  | 'snow';

export type EasingType = 
  | 'linear' 
  | 'easeIn' 
  | 'easeOut' 
  | 'easeInOut' 
  | 'cubic' 
  | 'elastic';

export interface Vector3D {
  x: number;
  y: number;
  z: number;
}

export interface Studio3DKeyframe {
  id: string;
  frame: number;
  property: string; // e.g. 'lidAngle' | 'position.y' | 'rotation.y' | 'scale' | 'opacity' | 'lightIntensity'
  value: number;
  easing?: EasingType;
}

export interface Studio3DObjectBase {
  id: string;
  name: string;
  type: Studio3DObjectType;
  visible: boolean;
  locked: boolean;
  position: Vector3D;
  rotation: Vector3D;
  scale: Vector3D;
  opacity: number;
  color: string;
  material: MaterialType;
  metallic: number;
  roughness: number;
  keyframes: Studio3DKeyframe[];
}

export interface Studio3DBoxObject extends Studio3DObjectBase {
  type: 'box';
  width: number;
  height: number;
  depth: number;
  innerColor: string;
  lidAngle: number; // 0 (closed) to 120 (fully open)
  lidHinge: 'back' | 'left' | 'right';
  ribbonEnabled: boolean;
  ribbonColor: string;
  wallThickness: number;
  openStartFrame: number;
  openEndFrame: number;
}

export interface Studio3DButterflyObject extends Studio3DObjectBase {
  type: 'butterfly';
  butterflyCount: number;
  wingFlapSpeed: number; // cycles per second
  flightSpeed: number;
  flightDirection: Vector3D;
  randomness: number; // 0 to 1
  startFrame: number;
  endFrame: number;
  startPosition: Vector3D;
  endPosition: Vector3D;
  lifetime: number;
  wingColor: string;
  wingSecondaryColor: string;
  wingSpan: number;
}

export interface Studio3DParticleObject extends Studio3DObjectBase {
  type: 'particles';
  preset: ParticlePresetType;
  particleCount: number;
  lifetime: number; // in frames
  speed: number;
  direction: Vector3D;
  gravity: number;
  spread: number;
  size: number;
  sizeVariation: number;
  emissionRate: number;
  colors: string[];
  startFrame: number;
  endFrame: number;
}

export interface Studio3DLightObject extends Studio3DObjectBase {
  type: 'light';
  lightType: 'ambient' | 'point' | 'directional';
  intensity: number;
  glow: boolean;
}

export type Studio3DObject = 
  | Studio3DBoxObject 
  | Studio3DButterflyObject 
  | Studio3DParticleObject 
  | Studio3DLightObject 
  | Studio3DObjectBase;

export interface Studio3DScene {
  name: string;
  duration: number; // total frames, e.g. 180 (3s at 60fps)
  fps: number; // 60
  background: 'transparent' | 'solid' | 'gradient';
  backgroundColor: string;
  objects: Studio3DObject[];
  camera: {
    fov: number;
    position: Vector3D;
    target: Vector3D;
  };
}

export interface Studio3DProject {
  version: string;
  scene: Studio3DScene;
  createdAt: string;
  updatedAt: string;
}

export interface TGSCompatibilityReport {
  valid: boolean;
  canvasDimension: { width: number; height: number; valid: boolean };
  durationSeconds: number;
  durationValid: boolean;
  fps: number;
  fpsValid: boolean;
  estimatedGzipSizeBytes: number;
  sizeValid: boolean;
  layerCount: number;
  warnings: string[];
  errors: string[];
  tips: string[];
}
