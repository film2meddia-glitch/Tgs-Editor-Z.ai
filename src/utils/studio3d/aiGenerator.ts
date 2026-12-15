import { Studio3DScene, Studio3DBoxObject, Studio3DButterflyObject, Studio3DParticleObject, Studio3DLightObject } from '../../types/studio3d';

/**
 * Procedural Natural Language to 3D Scene Generator
 * Analyzes natural language prompts (Persian or English) and returns a valid Studio3DScene.
 */
export function generateSceneFromPrompt(prompt: string, baseSceneName?: string): Studio3DScene {
  const text = prompt.toLowerCase();

  // Color recognition
  let boxColor = '#F59E0B'; // default gold
  let innerColor = '#78350F';
  let ribbonColor = '#DC2626';
  let wingColor = '#38BDF8';
  let wingSecondary = '#818CF8';
  let material = 'gold' as any;

  if (text.includes('طلا') || text.includes('gold') || text.includes('زرد') || text.includes('yellow')) {
    boxColor = '#EAB308';
    innerColor = '#713F12';
    material = 'gold';
    ribbonColor = '#DC2626';
  } else if (text.includes('نقره') || text.includes('silver') || text.includes('سفید') || text.includes('white')) {
    boxColor = '#E2E8F0';
    innerColor = '#475569';
    material = 'silver';
    ribbonColor = '#3B82F6';
  } else if (text.includes('صورتی') || text.includes('pink') || text.includes('قلب') || text.includes('heart')) {
    boxColor = '#F43F5E';
    innerColor = '#881337';
    material = 'matte';
    ribbonColor = '#FDA4AF';
  } else if (text.includes('آبی') || text.includes('blue') || text.includes('فیروزه') || text.includes('cyan')) {
    boxColor = '#0EA5E9';
    innerColor = '#0369A1';
    material = 'glossy';
    ribbonColor = '#FDE047';
  } else if (text.includes('مشکی') || text.includes('black') || text.includes('تیره') || text.includes('dark')) {
    boxColor = '#1E293B';
    innerColor = '#0F172A';
    material = 'metal';
    ribbonColor = '#06B6D4';
  } else if (text.includes('سبز') || text.includes('green') || text.includes('زمرد') || text.includes('emerald')) {
    boxColor = '#10B981';
    innerColor = '#064E3B';
    material = 'metal';
    ribbonColor = '#F59E0B';
  } else if (text.includes('بنفش') || text.includes('purple') || text.includes('یاسی')) {
    boxColor = '#8B5CF6';
    innerColor = '#4C1D95';
    material = 'glossy';
    ribbonColor = '#F43F5E';
  }

  // Butterfly wing color
  if (text.includes('پروانه آبی') || text.includes('blue butterfly')) {
    wingColor = '#0284C7';
    wingSecondary = '#38BDF8';
  } else if (text.includes('پروانه طلایی') || text.includes('gold butterfly')) {
    wingColor = '#F59E0B';
    wingSecondary = '#FDE047';
  } else if (text.includes('پروانه بنفش') || text.includes('purple butterfly')) {
    wingColor = '#A855F7';
    wingSecondary = '#E879F9';
  } else if (text.includes('پروانه صورتی') || text.includes('pink butterfly')) {
    wingColor = '#F43F5E';
    wingSecondary = '#FDA4AF';
  }

  // Butterfly count parsing
  let butterflyCount = 12;
  const numMatch = text.match(/(\d+)\s*(پروانه|butterfly|butterflies)/);
  if (numMatch) {
    butterflyCount = Math.min(24, Math.max(3, parseInt(numMatch[1], 10)));
  } else if (text.includes('زیاد') || text.includes('many')) {
    butterflyCount = 18;
  } else if (text.includes('کم') || text.includes('few')) {
    butterflyCount = 6;
  }

  // Particle preset determination
  let particlePreset = 'sparkles' as any;
  let particleColors = ['#FDE047', '#38BDF8', '#FFFFFF'];
  if (text.includes('کاغذ رنگی') || text.includes('confetti') || text.includes('جشن') || text.includes('party')) {
    particlePreset = 'confetti';
    particleColors = ['#EF4444', '#3B82F6', '#10B981', '#F59E0B'];
  } else if (text.includes('قلب') || text.includes('heart') || text.includes('عاشقانه') || text.includes('love')) {
    particlePreset = 'hearts';
    particleColors = ['#F43F5E', '#FB7185', '#FFFFFF'];
  } else if (text.includes('برف') || text.includes('snow') || text.includes('زمستان') || text.includes('winter')) {
    particlePreset = 'snow';
    particleColors = ['#FFFFFF', '#BAE6FD', '#E0F2FE'];
  } else if (text.includes('صاعقه') || text.includes('lightning') || text.includes('انرژی') || text.includes('energy')) {
    particlePreset = 'sparkles';
    particleColors = ['#06B6D4', '#38BDF8', '#FFFFFF'];
  }

  const objects: any[] = [];

  // 1. Box Object
  const box: Studio3DBoxObject = {
    id: `box-${Date.now()}`,
    name: '3D Box',
    type: 'box',
    visible: true,
    locked: false,
    position: { x: 0, y: -20, z: 0 },
    rotation: { x: 0, y: 0.35, z: 0 },
    scale: { x: 1, y: 1, z: 1 },
    opacity: 1,
    color: boxColor,
    innerColor,
    material,
    metallic: material === 'gold' || material === 'metal' ? 0.85 : 0.3,
    roughness: material === 'gold' || material === 'metal' ? 0.2 : 0.6,
    width: 76,
    height: 64,
    depth: 76,
    lidAngle: 105,
    lidHinge: 'back',
    ribbonEnabled: true,
    ribbonColor,
    wallThickness: 3,
    openStartFrame: 30,
    openEndFrame: 65,
    keyframes: [
      { id: 'k1', frame: 0, property: 'lidAngle', value: 0, easing: 'easeInOut' },
      { id: 'k2', frame: 30, property: 'lidAngle', value: 0, easing: 'easeInOut' },
      { id: 'k3', frame: 65, property: 'lidAngle', value: 105, easing: 'easeOut' },
    ],
  };
  objects.push(box);

  // 2. Butterfly Object (if not explicitly disabled)
  const hasButterflies = !text.includes('بدون پروانه') && !text.includes('no butterfly');
  if (hasButterflies) {
    const butterflies: Studio3DButterflyObject = {
      id: `butterfly-${Date.now()}`,
      name: 'Emerging Butterflies',
      type: 'butterfly',
      visible: true,
      locked: false,
      position: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0 },
      scale: { x: 1, y: 1, z: 1 },
      opacity: 1,
      color: wingColor,
      material: 'neon',
      metallic: 0.4,
      roughness: 0.2,
      butterflyCount,
      wingFlapSpeed: 16,
      flightSpeed: 1.2,
      flightDirection: { x: 0, y: 1, z: 0 },
      randomness: 0.45,
      startFrame: 65,
      endFrame: 165,
      startPosition: { x: 0, y: -15, z: 0 },
      endPosition: { x: 0, y: 180, z: 0 },
      lifetime: 95,
      wingColor,
      wingSecondaryColor: wingSecondary,
      wingSpan: 28,
      keyframes: [],
    };
    objects.push(butterflies);
  }

  // 3. Particles
  const particles: Studio3DParticleObject = {
    id: `particles-${Date.now()}`,
    name: 'Atmospheric Particles',
    type: 'particles',
    visible: true,
    locked: false,
    position: { x: 0, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0 },
    scale: { x: 1, y: 1, z: 1 },
    opacity: 1,
    color: particleColors[0],
    material: 'neon',
    metallic: 0.8,
    roughness: 0.1,
    preset: particlePreset,
    particleCount: 24,
    lifetime: 50,
    speed: 1.3,
    direction: { x: 0, y: 1, z: 0 },
    gravity: particlePreset === 'hearts' ? -0.05 : 0.12,
    spread: 55,
    size: 7,
    sizeVariation: 3,
    emissionRate: 16,
    colors: particleColors,
    startFrame: 40,
    endFrame: 170,
    keyframes: [],
  };
  objects.push(particles);

  // 4. Light
  const light: Studio3DLightObject = {
    id: `light-${Date.now()}`,
    name: 'Inner Glow Light',
    type: 'light',
    visible: true,
    locked: false,
    position: { x: 0, y: 10, z: 0 },
    rotation: { x: 0, y: 0, z: 0 },
    scale: { x: 1, y: 1, z: 1 },
    opacity: 1,
    color: '#FDE047',
    material: 'neon',
    metallic: 0,
    roughness: 0,
    lightType: 'point',
    intensity: 1.6,
    glow: true,
    keyframes: [
      { id: 'lk1', frame: 0, property: 'intensity', value: 0, easing: 'easeInOut' },
      { id: 'lk2', frame: 35, property: 'intensity', value: 0.2, easing: 'easeInOut' },
      { id: 'lk3', frame: 70, property: 'intensity', value: 2.2, easing: 'easeInOut' },
      { id: 'lk4', frame: 165, property: 'intensity', value: 0.1, easing: 'easeInOut' },
    ],
  };
  objects.push(light);

  return {
    name: baseSceneName || (prompt.slice(0, 30) + '...'),
    duration: 180,
    fps: 60,
    background: 'transparent',
    backgroundColor: '#0F172A',
    camera: {
      fov: 45,
      position: { x: 0, y: 35, z: 160 },
      target: { x: 0, y: 0, z: 0 },
    },
    objects,
  };
}
