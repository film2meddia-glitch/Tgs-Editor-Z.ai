import { 
  EasingType, 
  Studio3DObject, 
  Studio3DBoxObject, 
  Studio3DButterflyObject, 
  Studio3DParticleObject, 
  Vector3D 
} from '../../types/studio3d';

/**
 * Mathematical easing functions
 */
export function evaluateEasing(t: number, easing: EasingType = 'easeInOut'): number {
  const clampT = Math.max(0, Math.min(1, t));
  switch (easing) {
    case 'linear':
      return clampT;
    case 'easeIn':
      return clampT * clampT * clampT;
    case 'easeOut':
      return 1 - Math.pow(1 - clampT, 3);
    case 'easeInOut':
      return clampT < 0.5 
        ? 4 * clampT * clampT * clampT 
        : 1 - Math.pow(-2 * clampT + 2, 3) / 2;
    case 'cubic':
      return clampT * clampT * (3 - 2 * clampT);
    case 'elastic': {
      if (clampT === 0) return 0;
      if (clampT === 1) return 1;
      const c4 = (2 * Math.PI) / 3;
      return -Math.pow(2, 10 * clampT - 10) * Math.sin((clampT * 10 - 10.75) * c4);
    }
    default:
      return clampT;
  }
}

/**
 * Interpolate numeric value from keyframes or default value
 */
export function interpolateProperty(
  obj: Studio3DObject,
  property: string,
  currentFrame: number,
  fallback: number
): number {
  if (!obj.keyframes || obj.keyframes.length === 0) {
    return fallback;
  }

  const matching = obj.keyframes
    .filter((k) => k.property === property)
    .sort((a, b) => a.frame - b.frame);

  if (matching.length === 0) return fallback;
  if (matching.length === 1) return matching[0].value;

  if (currentFrame <= matching[0].frame) {
    return matching[0].value;
  }
  if (currentFrame >= matching[matching.length - 1].frame) {
    return matching[matching.length - 1].value;
  }

  for (let i = 0; i < matching.length - 1; i++) {
    const k1 = matching[i];
    const k2 = matching[i + 1];
    if (currentFrame >= k1.frame && currentFrame <= k2.frame) {
      const span = k2.frame - k1.frame;
      if (span <= 0) return k2.value;
      const progress = (currentFrame - k1.frame) / span;
      const eased = evaluateEasing(progress, k2.easing || 'easeInOut');
      return k1.value + (k2.value - k1.value) * eased;
    }
  }

  return fallback;
}

/**
 * Evaluate Box Lid Angle (0 degrees = closed, 105 degrees = open)
 */
export function evaluateBoxLidAngle(box: Studio3DBoxObject, currentFrame: number): number {
  if (box.keyframes && box.keyframes.some((k) => k.property === 'lidAngle')) {
    return interpolateProperty(box, 'lidAngle', currentFrame, 0);
  }

  // Fallback to openStartFrame & openEndFrame
  const start = box.openStartFrame ?? 30;
  const end = box.openEndFrame ?? 60;
  if (currentFrame < start) return 0;
  if (currentFrame >= end) return box.lidAngle ?? 105;
  const prog = evaluateEasing((currentFrame - start) / (end - start), 'easeInOut');
  return (box.lidAngle ?? 105) * prog;
}

export interface EvaluatedButterflyState {
  index: number;
  position: Vector3D;
  rotation: Vector3D;
  scale: number;
  wingFlapAngle: number; // in radians
  opacity: number;
}

/**
 * Deterministic PRNG for stable animation across frames
 */
function pseudoRandom(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Evaluates state of all butterflies at currentFrame
 */
export function evaluateButterflies(
  butterflyObj: Studio3DButterflyObject,
  currentFrame: number
): EvaluatedButterflyState[] {
  const count = butterflyObj.butterflyCount || 12;
  const startFrame = butterflyObj.startFrame ?? 60;
  const endFrame = butterflyObj.endFrame ?? 165;
  const flapSpeed = butterflyObj.wingFlapSpeed || 15;
  const randomness = butterflyObj.randomness ?? 0.4;
  const states: EvaluatedButterflyState[] = [];

  for (let i = 0; i < count; i++) {
    const seed = (i + 1) * 31.7;
    const rndX = (pseudoRandom(seed) - 0.5) * 2;
    const rndZ = (pseudoRandom(seed + 1.2) - 0.5) * 2;
    const rndSpeed = 0.8 + pseudoRandom(seed + 2.3) * 0.4;
    const stagger = (i / count) * 25; // staggered emergence

    const effectiveStart = startFrame + stagger;
    const effectiveEnd = endFrame + stagger * 0.5;

    let progress = 0;
    let opacity = 0;
    let scale = 1.0;

    if (currentFrame < effectiveStart) {
      // Still hidden inside box
      progress = 0;
      opacity = 0;
      scale = 0.01;
    } else if (currentFrame >= effectiveEnd) {
      progress = 1.0;
      opacity = 0;
      scale = 1.0;
    } else {
      const rawProg = (currentFrame - effectiveStart) / (effectiveEnd - effectiveStart);
      progress = evaluateEasing(rawProg, 'easeOut');
      // Fade in quickly, stay visible, fade out near end
      if (rawProg < 0.15) {
        opacity = rawProg / 0.15;
        scale = Math.max(0.1, rawProg / 0.15);
      } else if (rawProg > 0.85) {
        opacity = 1 - (rawProg - 0.85) / 0.15;
        scale = 1.0;
      } else {
        opacity = 1.0;
        scale = 1.0;
      }
    }

    // 3D Flight trajectory: starts from inside box (0, 0, 0), ascends with spiral swirl
    const heightRise = 220 * progress * rndSpeed;
    const spiralRadius = (18 + 70 * progress) * (1 + randomness * rndX);
    const spiralAngle = progress * Math.PI * 3.5 * (rndX >= 0 ? 1 : -1) + (i * Math.PI * 2) / count;

    const posX = Math.sin(spiralAngle) * spiralRadius + rndX * 30 * progress;
    const posY = heightRise - 10 + Math.sin(currentFrame * 0.15 + i) * 6;
    const posZ = Math.cos(spiralAngle) * spiralRadius * 0.7 + rndZ * 30 * progress;

    // Wing flap oscillation (sine wave)
    const flapFreq = flapSpeed * 0.4;
    const flapPhase = currentFrame * flapFreq + i * 1.5;
    const wingAngle = Math.sin(flapPhase) * 1.1; // -65 to +65 degrees

    // Heading direction tilt
    const rotY = spiralAngle + Math.PI / 2;
    const rotX = -0.3 + Math.cos(flapPhase * 0.5) * 0.15;
    const rotZ = Math.sin(flapPhase) * 0.2;

    states.push({
      index: i,
      position: { x: posX, y: posY, z: posZ },
      rotation: { x: rotX, y: rotY, z: rotZ },
      scale: scale * (0.8 + pseudoRandom(seed + 3.4) * 0.4),
      wingFlapAngle: wingAngle,
      opacity,
    });
  }

  return states;
}

export interface EvaluatedParticleState {
  index: number;
  position: Vector3D;
  scale: number;
  rotation: number;
  color: string;
  opacity: number;
}

/**
 * Evaluates state of active particles at currentFrame
 */
export function evaluateParticles(
  particleObj: Studio3DParticleObject,
  currentFrame: number
): EvaluatedParticleState[] {
  const count = particleObj.particleCount || 30;
  const startFrame = particleObj.startFrame ?? 30;
  const endFrame = particleObj.endFrame ?? 170;
  const lifetime = particleObj.lifetime || 45;
  const colors = particleObj.colors?.length ? particleObj.colors : ['#FFD700', '#FF8C00', '#00FFFF', '#FFFFFF'];
  const particles: EvaluatedParticleState[] = [];

  if (currentFrame < startFrame || currentFrame > endFrame) {
    return particles;
  }

  for (let i = 0; i < count; i++) {
    const seed = (i + 1) * 47.19;
    const spawnFrame = startFrame + (i * 3.7) % (endFrame - startFrame - lifetime);
    const age = currentFrame - spawnFrame;

    if (age >= 0 && age <= lifetime) {
      const lifeProg = age / lifetime;
      const angle = pseudoRandom(seed) * Math.PI * 2;
      const speed = (particleObj.speed || 1.2) * (0.8 + pseudoRandom(seed + 1) * 0.6);
      const spread = particleObj.spread || 40;

      // Particle physics
      const dist = lifeProg * spread * speed * 2;
      const posX = Math.cos(angle) * dist + (pseudoRandom(seed + 2) - 0.5) * 15;
      const posY = (particleObj.direction.y || 1) * dist * 1.5 - (particleObj.gravity || 0.2) * (age * age) * 0.05 + 10;
      const posZ = Math.sin(angle) * dist * 0.8 + (pseudoRandom(seed + 3) - 0.5) * 15;

      // Opacity envelope: quick fade-in, smooth fade-out
      let opacity = 1.0;
      if (lifeProg < 0.2) {
        opacity = lifeProg / 0.2;
      } else {
        opacity = 1 - (lifeProg - 0.2) / 0.8;
      }

      const baseSize = particleObj.size || 6;
      const sizeVar = (pseudoRandom(seed + 4) - 0.5) * (particleObj.sizeVariation || 3);
      const curScale = Math.max(0.1, (baseSize + sizeVar) * (1 - lifeProg * 0.4));
      const color = colors[i % colors.length];

      particles.push({
        index: i,
        position: { x: posX, y: posY, z: posZ },
        scale: curScale,
        rotation: (age * 0.1 + i) % (Math.PI * 2),
        color,
        opacity,
      });
    }
  }

  return particles;
}
