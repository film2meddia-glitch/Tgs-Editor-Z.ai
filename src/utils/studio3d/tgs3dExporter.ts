import { gzip } from 'pako';
import { 
  Studio3DScene, 
  Studio3DBoxObject, 
  Studio3DButterflyObject, 
  Studio3DParticleObject, 
  Studio3DLightObject,
  Vector3D 
} from '../../types/studio3d';
import { 
  evaluateBoxLidAngle, 
  evaluateButterflies, 
  evaluateParticles,
  evaluateEasing 
} from './animationEngine';
import { LottieAnimation, LottieLayer } from '../../types/tgs';

// Converts HEX color to Lottie normalized RGB [0..1, 0..1, 0..1]
function hexToLottieRgb(hex: string): [number, number, number] {
  let clean = hex.replace('#', '');
  if (clean.length === 3) {
    clean = clean.split('').map((c) => c + c).join('');
  }
  const num = parseInt(clean, 16) || 0;
  return [
    ((num >> 16) & 255) / 255,
    ((num >> 8) & 255) / 255,
    (num & 255) / 255,
  ];
}

// Slightly brighten or darken Lottie RGB for 3D face shading
function shadeRgb(rgb: [number, number, number], factor: number): [number, number, number] {
  return [
    Math.min(1, Math.max(0, rgb[0] * factor)),
    Math.min(1, Math.max(0, rgb[1] * factor)),
    Math.min(1, Math.max(0, rgb[2] * factor)),
  ];
}

/**
 * 3D Isometric / Dimetric Projection into 512x512 Canvas
 * Rotates point around Y axis (yaw) and X axis (pitch), then projects onto screen.
 */
function project3D(
  x: number, 
  y: number, 
  z: number, 
  yaw = 0.55, 
  pitch = 0.42, 
  scale = 1.65, 
  centerX = 256, 
  centerY = 280
): [number, number] {
  // Yaw rotation around Y axis
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const x1 = x * cosY - z * sinY;
  const z1 = x * sinY + z * cosY;

  // Pitch rotation around X axis
  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);
  const y2 = y * cosP - z1 * sinP;
  const z2 = y * sinP + z1 * cosP;

  // Perspective compression
  const dist = 750;
  const pers = dist / (dist + z2);

  const screenX = centerX + x1 * scale * pers;
  const screenY = centerY - y2 * scale * pers; // Y is up in 3D, down in 2D
  return [Number(screenX.toFixed(1)), Number(screenY.toFixed(1))];
}

/**
 * Creates a Lottie shape group with a polygon path and solid fill
 */
function createPolygonShape(
  name: string,
  points: [number, number][],
  rgb: [number, number, number],
  opacity = 100
) {
  return {
    ty: 'gr',
    nm: name,
    it: [
      {
        ty: 'sh',
        nm: `${name} Path`,
        ks: {
          a: 0,
          k: {
            i: points.map(() => [0, 0]),
            o: points.map(() => [0, 0]),
            v: points,
            c: true,
          },
        },
      },
      {
        ty: 'fl',
        nm: `${name} Fill`,
        c: { a: 0, k: rgb },
        o: { a: 0, k: opacity },
        r: 1,
      },
      {
        ty: 'tr',
        nm: 'Transform',
        p: { a: 0, k: [0, 0] },
        a: { a: 0, k: [0, 0] },
        s: { a: 0, k: [100, 100] },
        r: { a: 0, k: 0 },
        o: { a: 0, k: 100 },
      },
    ],
  };
}

/**
 * Creates an animated path with keyframed vertices
 */
function createAnimatedPolygonShape(
  name: string,
  keyframes: Array<{ frame: number; points: [number, number][] }>,
  rgb: [number, number, number],
  opacity = 100
) {
  const lottieKeyframes = keyframes.map((kf) => ({
    t: kf.frame,
    s: [
      {
        i: kf.points.map(() => [0, 0]),
        o: kf.points.map(() => [0, 0]),
        v: kf.points,
        c: true,
      },
    ],
  }));

  return {
    ty: 'gr',
    nm: name,
    it: [
      {
        ty: 'sh',
        nm: `${name} Path`,
        ks: {
          a: 1,
          k: lottieKeyframes,
        },
      },
      {
        ty: 'fl',
        nm: `${name} Fill`,
        c: { a: 0, k: rgb },
        o: { a: 0, k: opacity },
        r: 1,
      },
      {
        ty: 'tr',
        nm: 'Transform',
        p: { a: 0, k: [0, 0] },
        a: { a: 0, k: [0, 0] },
        s: { a: 0, k: [100, 100] },
        r: { a: 0, k: 0 },
        o: { a: 0, k: 100 },
      },
    ],
  };
}

/**
 * Builds Butterfly Vector Shapes in Lottie
 */
function createButterflyShapeGroup(
  wingColorRgb: [number, number, number],
  secondaryColorRgb: [number, number, number]
) {
  // Graceful 2-lobe butterfly wing path
  const leftWingVertices: [number, number][] = [
    [0, 0],
    [-24, -28],
    [-34, -14],
    [-26, 4],
    [-30, 20],
    [-16, 26],
    [0, 8],
  ];
  const rightWingVertices: [number, number][] = [
    [0, 0],
    [24, -28],
    [34, -14],
    [26, 4],
    [30, 20],
    [16, 26],
    [0, 8],
  ];

  return [
    // Left Wing
    {
      ty: 'gr',
      nm: 'Left Wing',
      it: [
        {
          ty: 'sh',
          nm: 'Path',
          ks: {
            a: 0,
            k: {
              i: leftWingVertices.map(() => [0, 0]),
              o: leftWingVertices.map(() => [0, 0]),
              v: leftWingVertices,
              c: true,
            },
          },
        },
        {
          ty: 'fl',
          nm: 'Fill',
          c: { a: 0, k: wingColorRgb },
          o: { a: 0, k: 90 },
          r: 1,
        },
        {
          ty: 'tr',
          nm: 'Transform',
          p: { a: 0, k: [0, 0] },
          a: { a: 0, k: [0, 0] },
          s: { a: 0, k: [100, 100] },
          r: { a: 0, k: 0 },
          o: { a: 0, k: 100 },
        },
      ],
    },
    // Right Wing
    {
      ty: 'gr',
      nm: 'Right Wing',
      it: [
        {
          ty: 'sh',
          nm: 'Path',
          ks: {
            a: 0,
            k: {
              i: rightWingVertices.map(() => [0, 0]),
              o: rightWingVertices.map(() => [0, 0]),
              v: rightWingVertices,
              c: true,
            },
          },
        },
        {
          ty: 'fl',
          nm: 'Fill',
          c: { a: 0, k: secondaryColorRgb },
          o: { a: 0, k: 90 },
          r: 1,
        },
        {
          ty: 'tr',
          nm: 'Transform',
          p: { a: 0, k: [0, 0] },
          a: { a: 0, k: [0, 0] },
          s: { a: 0, k: [100, 100] },
          r: { a: 0, k: 0 },
          o: { a: 0, k: 100 },
        },
      ],
    },
    // Body & Head
    {
      ty: 'gr',
      nm: 'Body',
      it: [
        {
          ty: 'el',
          nm: 'Body Oval',
          p: { a: 0, k: [0, 4] },
          s: { a: 0, k: [4.5, 24] },
        },
        {
          ty: 'fl',
          nm: 'Fill',
          c: { a: 0, k: [0.15, 0.15, 0.2] },
          o: { a: 0, k: 100 },
          r: 1,
        },
        {
          ty: 'tr',
          nm: 'Transform',
          p: { a: 0, k: [0, 0] },
          a: { a: 0, k: [0, 0] },
          s: { a: 0, k: [100, 100] },
          r: { a: 0, k: 0 },
          o: { a: 0, k: 100 },
        },
      ],
    },
  ];
}

/**
 * Creates Sparkle / Star shape group
 */
function createSparkleShape(colorRgb: [number, number, number], size: number) {
  const s = size;
  const starVertices: [number, number][] = [
    [0, -s],
    [s * 0.25, -s * 0.25],
    [s, 0],
    [s * 0.25, s * 0.25],
    [0, s],
    [-s * 0.25, s * 0.25],
    [-s, 0],
    [-s * 0.25, -s * 0.25],
  ];

  return {
    ty: 'gr',
    nm: 'Sparkle Star',
    it: [
      {
        ty: 'sh',
        nm: 'Star Path',
        ks: {
          a: 0,
          k: {
            i: starVertices.map(() => [0, 0]),
            o: starVertices.map(() => [0, 0]),
            v: starVertices,
            c: true,
          },
        },
      },
      {
        ty: 'fl',
        nm: 'Fill',
        c: { a: 0, k: colorRgb },
        o: { a: 0, k: 95 },
        r: 1,
      },
      {
        ty: 'tr',
        nm: 'Transform',
        p: { a: 0, k: [0, 0] },
        a: { a: 0, k: [0, 0] },
        s: { a: 0, k: [100, 100] },
        r: { a: 0, k: 0 },
        o: { a: 0, k: 100 },
      },
    ],
  };
}

/**
 * EXPORT PIPELINE: Converts 3D Scene to Telegram-Compatible Lottie JSON
 */
export function convertSceneToLottie(scene: Studio3DScene): LottieAnimation {
  const duration = Math.min(180, Math.max(30, scene.duration || 180));
  const fps = scene.fps || 60;
  const layers: LottieLayer[] = [];
  let nextInd = 1;

  // Find 3D objects
  const boxObj = scene.objects.find((o) => o.type === 'box') as Studio3DBoxObject | undefined;
  const butterflyObj = scene.objects.find((o) => o.type === 'butterfly') as Studio3DButterflyObject | undefined;
  const particleObj = scene.objects.find((o) => o.type === 'particles') as Studio3DParticleObject | undefined;
  const lightObj = scene.objects.find((o) => o.type === 'light') as Studio3DLightObject | undefined;

  const baseBoxColor = hexToLottieRgb(boxObj?.color || '#F59E0B');
  const innerBoxColor = hexToLottieRgb(boxObj?.innerColor || '#78350F');
  const ribbonColor = hexToLottieRgb(boxObj?.ribbonColor || '#DC2626');

  // Box Dimensions
  const bw = (boxObj?.width || 75) * 0.9;
  const bh = (boxObj?.height || 65) * 0.9;
  const bd = (boxObj?.depth || 75) * 0.9;

  // 1. LAYER: Drop Shadow beneath the box
  const shadowPoints = [
    project3D(-bw * 1.2, -bh, -bd * 1.2),
    project3D(bw * 1.2, -bh, -bd * 1.2),
    project3D(bw * 1.3, -bh, bd * 1.3),
    project3D(-bw * 1.3, -bh, bd * 1.3),
  ];
  layers.push({
    ddd: 0,
    ind: nextInd++,
    ty: 4,
    nm: '3D Floor Shadow',
    sr: 1,
    ks: {
      o: { a: 0, k: 25 },
      r: { a: 0, k: 0 },
      p: { a: 0, k: [0, 0, 0] },
      a: { a: 0, k: [0, 0, 0] },
      s: { a: 0, k: [100, 100, 100] },
    },
    ao: 0,
    shapes: [createPolygonShape('Shadow', shadowPoints, [0, 0, 0], 25)],
    ip: 0,
    op: duration,
    st: 0,
    bm: 0,
  });

  // 2. LAYER: Box Back Wall & Inside Bottom (Behind butterflies)
  if (boxObj) {
    const insideBottomPoints = [
      project3D(-bw, -bh + 2, -bd),
      project3D(bw, -bh + 2, -bd),
      project3D(bw, -bh + 2, bd),
      project3D(-bw, -bh + 2, bd),
    ];
    const backWallPoints = [
      project3D(-bw, -bh, -bd),
      project3D(bw, -bh, -bd),
      project3D(bw, 0, -bd),
      project3D(-bw, 0, -bd),
    ];

    layers.push({
      ddd: 0,
      ind: nextInd++,
      ty: 4,
      nm: '3D Box Interior & Back Wall',
      sr: 1,
      ks: {
        o: { a: 0, k: 100 },
        r: { a: 0, k: 0 },
        p: { a: 0, k: [0, 0, 0] },
        a: { a: 0, k: [0, 0, 0] },
        s: { a: 0, k: [100, 100, 100] },
      },
      ao: 0,
      shapes: [
        createPolygonShape('Interior Floor', insideBottomPoints, shadeRgb(innerBoxColor, 0.7)),
        createPolygonShape('Back Wall', backWallPoints, shadeRgb(innerBoxColor, 0.85)),
      ],
      ip: 0,
      op: duration,
      st: 0,
      bm: 0,
    });
  }

  // 3. LAYER: Inner Glow Light (pulses as box opens)
  const openFrame = boxObj?.openStartFrame ?? 30;
  const fullOpenFrame = boxObj?.openEndFrame ?? 60;
  layers.push({
    ddd: 0,
    ind: nextInd++,
    ty: 4,
    nm: '3D Inner Magic Glow',
    sr: 1,
    ks: {
      o: {
        a: 1,
        k: [
          { t: 0, s: [0] },
          { t: openFrame, s: [0] },
          { t: openFrame + 15, s: [90] },
          { t: fullOpenFrame + 25, s: [100] },
          { t: duration - 15, s: [10] },
          { t: duration, s: [0] },
        ],
      },
      r: { a: 0, k: 0 },
      p: { a: 0, k: [256, 260, 0] },
      a: { a: 0, k: [0, 0, 0] },
      s: {
        a: 1,
        k: [
          { t: openFrame, s: [20, 20] },
          { t: fullOpenFrame, s: [110, 110] },
          { t: fullOpenFrame + 40, s: [135, 135] },
        ],
      },
    },
    ao: 0,
    shapes: [
      {
        ty: 'gr',
        nm: 'Glow Radial',
        it: [
          {
            ty: 'el',
            nm: 'Glow Circle',
            p: { a: 0, k: [0, 0] },
            s: { a: 0, k: [160, 160] },
          },
          {
            ty: 'fl',
            nm: 'Fill',
            c: { a: 0, k: [1, 0.9, 0.4] },
            o: { a: 0, k: 50 },
            r: 1,
          },
          {
            ty: 'tr',
            nm: 'Transform',
            p: { a: 0, k: [0, 0] },
            a: { a: 0, k: [0, 0] },
            s: { a: 0, k: [100, 100] },
            r: { a: 0, k: 0 },
            o: { a: 0, k: 100 },
          },
        ],
      },
    ],
    ip: 0,
    op: duration,
    st: 0,
    bm: 0,
  });

  // 4. LAYERS: Emerging Animated Butterflies
  if (butterflyObj) {
    const butterflyCount = Math.min(18, butterflyObj.butterflyCount || 10);
    const wingColor = hexToLottieRgb(butterflyObj.wingColor || '#38BDF8');
    const wingSecondary = hexToLottieRgb(butterflyObj.wingSecondaryColor || '#818CF8');

    // Sample keyframes across duration (every 5 frames for smooth path)
    const sampleStep = 4;
    const sampleFrames: number[] = [];
    for (let f = 0; f <= duration; f += sampleStep) {
      sampleFrames.push(f);
    }
    if (sampleFrames[sampleFrames.length - 1] !== duration) {
      sampleFrames.push(duration);
    }

    for (let b = 0; b < butterflyCount; b++) {
      const posKeyframes: Array<{ t: number; s: [number, number] }> = [];
      const scaleKeyframes: Array<{ t: number; s: [number, number] }> = [];
      const rotKeyframes: Array<{ t: number; s: [number] }> = [];
      const opacityKeyframes: Array<{ t: number; s: [number] }> = [];

      sampleFrames.forEach((frame) => {
        const states = evaluateButterflies(butterflyObj, frame);
        const st = states[b];
        if (st) {
          const proj = project3D(st.position.x, st.position.y - bh * 0.5, st.position.z);
          posKeyframes.push({ t: frame, s: [proj[0], proj[1]] });
          // Wing flap animation reflected on horizontal scale
          const wingFlapFactor = Math.cos(st.wingFlapAngle);
          const scX = st.scale * 100 * (0.2 + 0.8 * Math.abs(wingFlapFactor));
          const scY = st.scale * 100;
          scaleKeyframes.push({ t: frame, s: [scX, scY] });
          rotKeyframes.push({ t: frame, s: [st.rotation.y * (180 / Math.PI)] });
          opacityKeyframes.push({ t: frame, s: [st.opacity * 100] });
        }
      });

      layers.push({
        ddd: 0,
        ind: nextInd++,
        ty: 4,
        nm: `Butterfly #${b + 1}`,
        sr: 1,
        ks: {
          o: { a: 1, k: opacityKeyframes },
          r: { a: 1, k: rotKeyframes },
          p: { a: 1, k: posKeyframes },
          a: { a: 0, k: [0, 0, 0] },
          s: { a: 1, k: scaleKeyframes },
        },
        ao: 0,
        shapes: createButterflyShapeGroup(wingColor, wingSecondary),
        ip: 0,
        op: duration,
        st: 0,
        bm: 0,
      });
    }
  }

  // 5. LAYER: Box Front, Left and Right Walls (in front of inner butterflies)
  if (boxObj) {
    const leftWallPoints = [
      project3D(-bw, -bh, -bd),
      project3D(-bw, -bh, bd),
      project3D(-bw, 0, bd),
      project3D(-bw, 0, -bd),
    ];
    const rightWallPoints = [
      project3D(bw, -bh, -bd),
      project3D(bw, -bh, bd),
      project3D(bw, 0, bd),
      project3D(bw, 0, -bd),
    ];
    const frontWallPoints = [
      project3D(-bw, -bh, bd),
      project3D(bw, -bh, bd),
      project3D(bw, 0, bd),
      project3D(-bw, 0, bd),
    ];

    const wallShapes = [
      createPolygonShape('Left Wall', leftWallPoints, shadeRgb(baseBoxColor, 0.75)),
      createPolygonShape('Right Wall', rightWallPoints, shadeRgb(baseBoxColor, 0.9)),
      createPolygonShape('Front Wall', frontWallPoints, baseBoxColor),
    ];

    // Optional Ribbon cross on front
    if (boxObj.ribbonEnabled !== false) {
      const rw = bw * 0.18;
      const ribbonVertical = [
        project3D(-rw, -bh, bd + 0.5),
        project3D(rw, -bh, bd + 0.5),
        project3D(rw, 0, bd + 0.5),
        project3D(-rw, 0, bd + 0.5),
      ];
      const ribbonHorizontal = [
        project3D(-bw, -bh * 0.6, bd + 0.5),
        project3D(bw, -bh * 0.6, bd + 0.5),
        project3D(bw, -bh * 0.4, bd + 0.5),
        project3D(-bw, -bh * 0.4, bd + 0.5),
      ];
      wallShapes.push(
        createPolygonShape('Ribbon V', ribbonVertical, ribbonColor),
        createPolygonShape('Ribbon H', ribbonHorizontal, ribbonColor)
      );
    }

    layers.push({
      ddd: 0,
      ind: nextInd++,
      ty: 4,
      nm: '3D Box Front & Outer Walls',
      sr: 1,
      ks: {
        o: { a: 0, k: 100 },
        r: { a: 0, k: 0 },
        p: { a: 0, k: [0, 0, 0] },
        a: { a: 0, k: [0, 0, 0] },
        s: { a: 0, k: [100, 100, 100] },
      },
      ao: 0,
      shapes: wallShapes,
      ip: 0,
      op: duration,
      st: 0,
      bm: 0,
    });
  }

  // 6. LAYER: 3D Box Animated Lid (Opening with 3D rotation)
  if (boxObj) {
    const lidKeyframes: Array<{ frame: number; points: [number, number][] }> = [];
    const sampleStep = 5;

    for (let f = 0; f <= duration; f += sampleStep) {
      const angleDeg = evaluateBoxLidAngle(boxObj, f);
      const angleRad = (angleDeg * Math.PI) / 180;

      // Hinge is along top-back edge (Y=0, Z=-bd)
      // When closed (angle=0):
      // p1: (-bw, 0, -bd)
      // p2: (bw, 0, -bd)
      // p3: (bw, 0, bd)
      // p4: (-bw, 0, bd)
      // When opening, points rotate about hinge axis X:
      const cosA = Math.cos(angleRad);
      const sinA = Math.sin(angleRad);

      const lidDepth = bd * 2;
      const frontY = sinA * lidDepth;
      const frontZ = -bd + cosA * lidDepth;

      const p1 = project3D(-bw, 0, -bd);
      const p2 = project3D(bw, 0, -bd);
      const p3 = project3D(bw, frontY, frontZ);
      const p4 = project3D(-bw, frontY, frontZ);

      lidKeyframes.push({ frame: f, points: [p1, p2, p3, p4] });
    }

    layers.push({
      ddd: 0,
      ind: nextInd++,
      ty: 4,
      nm: '3D Box Animated Lid',
      sr: 1,
      ks: {
        o: { a: 0, k: 100 },
        r: { a: 0, k: 0 },
        p: { a: 0, k: [0, 0, 0] },
        a: { a: 0, k: [0, 0, 0] },
        s: { a: 0, k: [100, 100, 100] },
      },
      ao: 0,
      shapes: [createAnimatedPolygonShape('Lid Top', lidKeyframes, shadeRgb(baseBoxColor, 1.15))],
      ip: 0,
      op: duration,
      st: 0,
      bm: 0,
    });
  }

  // 7. LAYER: Atmospheric Sparkles & Light Particles (Forefront)
  if (particleObj) {
    const particleCount = Math.min(25, particleObj.particleCount || 20);
    const primaryColor = hexToLottieRgb(particleObj.colors?.[0] || '#FDE047');
    const sampleStep = 5;

    for (let p = 0; p < particleCount; p++) {
      const posKeyframes: Array<{ t: number; s: [number, number] }> = [];
      const scaleKeyframes: Array<{ t: number; s: [number, number] }> = [];
      const opacityKeyframes: Array<{ t: number; s: [number] }> = [];

      for (let f = 0; f <= duration; f += sampleStep) {
        const particles = evaluateParticles(particleObj, f);
        const part = particles.find((item) => item.index === p);
        if (part) {
          const proj = project3D(part.position.x, part.position.y, part.position.z);
          posKeyframes.push({ t: f, s: [proj[0], proj[1]] });
          scaleKeyframes.push({ t: f, s: [part.scale * 15, part.scale * 15] });
          opacityKeyframes.push({ t: f, s: [part.opacity * 100] });
        } else {
          posKeyframes.push({ t: f, s: [256, 256] });
          scaleKeyframes.push({ t: f, s: [0, 0] });
          opacityKeyframes.push({ t: f, s: [0] });
        }
      }

      layers.push({
        ddd: 0,
        ind: nextInd++,
        ty: 4,
        nm: `Particle Sparkle #${p + 1}`,
        sr: 1,
        ks: {
          o: { a: 1, k: opacityKeyframes },
          r: { a: 0, k: 0 },
          p: { a: 1, k: posKeyframes },
          a: { a: 0, k: [0, 0, 0] },
          s: { a: 1, k: scaleKeyframes },
        },
        ao: 0,
        shapes: [createSparkleShape(primaryColor, 10)],
        ip: 0,
        op: duration,
        st: 0,
        bm: 0,
      });
    }
  }

  // Construct standard Telegram-compatible Lottie JSON
  const lottieData: LottieAnimation = {
    v: '5.5.2',
    fr: fps,
    ip: 0,
    op: duration,
    w: 512,
    h: 512,
    nm: scene.name || '3D Animation Sticker',
    ddd: 0,
    assets: [],
    layers,
    markers: [],
  };

  return lottieData;
}

/**
 * Packs Lottie JSON into GZIP compressed .TGS binary Uint8Array
 */
export function exportToTGS(lottieData: LottieAnimation): Uint8Array {
  const jsonString = JSON.stringify(lottieData);
  return gzip(jsonString, { level: 9 });
}
