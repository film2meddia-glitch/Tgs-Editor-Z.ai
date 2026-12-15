import { LottieAnimation, LottieLayer, BoxTravelEffectOptions } from '../types/tgs';
import { hexToRgb } from './tgsConverter';

/**
 * Creates an animated Gift Box vector shape layer for Lottie at the specified start position.
 * The box shakes with anticipation, then pops its lid open with flying sparks right as the target emerges.
 */
export function createAnimatedBoxLayer(
  index: number,
  startPos: { x: number; y: number },
  totalFrames: number = 60,
  options: Partial<BoxTravelEffectOptions> = {}
): LottieLayer {
  const boxColor = options.boxColor || '#EA5455'; // Vibrant festive coral red
  const ribbonColor = options.ribbonColor || '#FFD700'; // Sparkling gold
  const startFrame = options.startFrame ?? Math.max(0, Math.min(Math.floor(totalFrames * 0.12), 12));
  const tOpen = startFrame;
  const fadeOut = options.fadeBoxAfterPop ?? false;

  const [br, bg, bb] = hexToRgb(boxColor);
  const [rr, rg, rb] = hexToRgb(ribbonColor);
  const [darkR, darkG, darkB] = hexToRgb('#1E293B');

  // 1. Box Base Group
  const boxBaseShapes: any[] = [
    // Main base rounded rect
    {
      ty: 'rc',
      nm: 'Box Body',
      d: 1,
      s: { a: 0, k: [76, 56] },
      p: { a: 0, k: [0, 8] },
      r: { a: 0, k: 6 },
    },
    // Base fill
    {
      ty: 'fl',
      nm: 'Body Fill',
      c: { a: 0, k: [br, bg, bb, 1] },
      o: { a: 0, k: 100 },
      r: 1,
    },
    // Vertical ribbon on base
    {
      ty: 'rc',
      nm: 'Base Ribbon V',
      d: 1,
      s: { a: 0, k: [16, 56] },
      p: { a: 0, k: [0, 8] },
      r: { a: 0, k: 0 },
    },
    // Ribbon fill
    {
      ty: 'fl',
      nm: 'Ribbon Fill',
      c: { a: 0, k: [rr, rg, rb, 1] },
      o: { a: 0, k: 100 },
      r: 1,
    },
    // Dark outline stroke for Telegram crispness
    {
      ty: 'st',
      nm: 'Body Stroke',
      c: { a: 0, k: [darkR, darkG, darkB, 1] },
      o: { a: 0, k: 95 },
      w: { a: 0, k: 4 },
      lc: 2,
      lj: 2,
    },
    // Transform with anticipation squash/wobble
    {
      ty: 'tr',
      p: { a: 0, k: [0, 0] },
      a: { a: 0, k: [0, 36] }, // Bottom anchor for organic bounce
      s: {
        a: 1,
        k: [
          { t: 0, s: [100, 100], e: [100, 100] },
          { t: Math.max(0, tOpen - 8), s: [100, 100], e: [106, 92], i: { x: [0.4, 0.4], y: [1, 1] }, o: { x: [0.6, 0.6], y: [0, 0] } },
          { t: Math.max(0, tOpen - 4), s: [106, 92], e: [94, 108], i: { x: [0.4, 0.4], y: [1, 1] }, o: { x: [0.6, 0.6], y: [0, 0] } },
          { t: tOpen, s: [94, 108], e: [114, 86], i: { x: [0.3, 0.3], y: [1, 1] }, o: { x: [0.7, 0.7], y: [0, 0] } },
          { t: tOpen + 4, s: [114, 86], e: [96, 104], i: { x: [0.3, 0.3], y: [1, 1] }, o: { x: [0.7, 0.7], y: [0, 0] } },
          { t: tOpen + 8, s: [96, 104], e: [100, 100] },
          { t: tOpen + 12, s: [100, 100] },
        ],
      },
      r: {
        a: 1,
        k: [
          { t: 0, s: [0], e: [0] },
          { t: Math.max(0, tOpen - 8), s: [0], e: [-4] },
          { t: Math.max(0, tOpen - 5), s: [-4], e: [4] },
          { t: Math.max(0, tOpen - 2), s: [4], e: [-3] },
          { t: tOpen, s: [-3], e: [0] },
          { t: tOpen + 4, s: [0] },
        ],
      },
      o: { a: 0, k: 100 },
    },
  ];

  // 2. Box Lid & Bow Group (shoots off upwards and tilts when box opens!)
  const lidOpenDuration = 14;
  const boxLidShapes: any[] = [
    // Lid horizontal bar
    {
      ty: 'rc',
      nm: 'Lid Bar',
      d: 1,
      s: { a: 0, k: [86, 18] },
      p: { a: 0, k: [0, 0] },
      r: { a: 0, k: 5 },
    },
    // Lid Fill (slightly brighter tone)
    {
      ty: 'fl',
      nm: 'Lid Fill',
      c: { a: 0, k: [Math.min(1, br * 1.15), Math.min(1, bg * 1.15), Math.min(1, bb * 1.15), 1] },
      o: { a: 0, k: 100 },
      r: 1,
    },
    // Lid vertical ribbon
    {
      ty: 'rc',
      nm: 'Lid Ribbon',
      d: 1,
      s: { a: 0, k: [18, 18] },
      p: { a: 0, k: [0, 0] },
      r: { a: 0, k: 0 },
    },
    {
      ty: 'fl',
      nm: 'Lid Ribbon Fill',
      c: { a: 0, k: [rr, rg, rb, 1] },
      o: { a: 0, k: 100 },
      r: 1,
    },
    // Ribbon Bow Top Knot
    {
      ty: 'el',
      nm: 'Bow Center',
      d: 1,
      s: { a: 0, k: [12, 10] },
      p: { a: 0, k: [0, -11] },
    },
    {
      ty: 'fl',
      nm: 'Bow Center Fill',
      c: { a: 0, k: [rr, rg, rb, 1] },
      o: { a: 0, k: 100 },
      r: 1,
    },
    // Left Bow Loop
    {
      ty: 'el',
      nm: 'Bow Left',
      d: 1,
      s: { a: 0, k: [16, 12] },
      p: { a: 0, k: [-11, -12] },
    },
    {
      ty: 'fl',
      nm: 'Bow Left Fill',
      c: { a: 0, k: [rr, rg, rb, 1] },
      o: { a: 0, k: 100 },
      r: 1,
    },
    // Right Bow Loop
    {
      ty: 'el',
      nm: 'Bow Right',
      d: 1,
      s: { a: 0, k: [16, 12] },
      p: { a: 0, k: [11, -12] },
    },
    {
      ty: 'fl',
      nm: 'Bow Right Fill',
      c: { a: 0, k: [rr, rg, rb, 1] },
      o: { a: 0, k: 100 },
      r: 1,
    },
    // Lid Stroke
    {
      ty: 'st',
      nm: 'Lid Stroke',
      c: { a: 0, k: [darkR, darkG, darkB, 1] },
      o: { a: 0, k: 95 },
      w: { a: 0, k: 4 },
      lc: 2,
      lj: 2,
    },
    // Transform with dramatic POP-OFF animation
    {
      ty: 'tr',
      p: {
        a: 1,
        k: [
          { t: 0, s: [0, -22], e: [0, -22] },
          { t: Math.max(0, tOpen - 8), s: [0, -22], e: [0, -20] },
          { t: tOpen, s: [0, -20], e: [18, -105], i: { x: [0.2, 0.2], y: [1, 1] }, o: { x: [0.7, 0.7], y: [0, 0] } },
          { t: tOpen + Math.floor(lidOpenDuration * 0.5), s: [18, -105], e: [55, -28], i: { x: [0.4, 0.4], y: [1, 1] }, o: { x: [0.6, 0.6], y: [0, 0] } },
          { t: tOpen + lidOpenDuration, s: [55, -28], e: [58, -24] },
          { t: tOpen + lidOpenDuration + 4, s: [58, -24] },
        ],
      },
      r: {
        a: 1,
        k: [
          { t: 0, s: [0], e: [0] },
          { t: Math.max(0, tOpen - 6), s: [0], e: [-4] },
          { t: tOpen, s: [-4], e: [-35], i: { x: [0.2], y: [1] }, o: { x: [0.8], y: [0] } },
          { t: tOpen + Math.floor(lidOpenDuration * 0.5), s: [-35], e: [52] },
          { t: tOpen + lidOpenDuration, s: [52], e: [45] },
          { t: tOpen + lidOpenDuration + 4, s: [45] },
        ],
      },
      s: {
        a: 1,
        k: [
          { t: 0, s: [100, 100], e: [100, 100] },
          { t: tOpen, s: [100, 100], e: [116, 116] },
          { t: tOpen + 6, s: [116, 116], e: [100, 100] },
          { t: tOpen + lidOpenDuration, s: [100, 100] },
        ],
      },
      o: { a: 0, k: 100 },
    },
  ];

  // 3. Golden Sparkles / Burst Particles emerging on box opening
  const sparkColors = [
    [1, 0.84, 0], // Gold
    [1, 0.4, 0.6], // Pink spark
    [0.3, 0.8, 1], // Cyan spark
    [1, 0.95, 0.4], // Lemon
  ];
  const sparkShapes: any[] = [];

  const sparkAngles = [-130, -100, -70, -40, -150, -30];
  sparkAngles.forEach((deg, sIdx) => {
    const rad = (deg * Math.PI) / 180;
    const dist = 55 + (sIdx % 3) * 22;
    const endX = Math.cos(rad) * dist;
    const endY = Math.sin(rad) * dist - 25;
    const col = sparkColors[sIdx % sparkColors.length];

    sparkShapes.push({
      ty: 'gr',
      nm: `Sparkle ${sIdx + 1}`,
      it: [
        {
          ty: 'el',
          nm: 'Dot',
          d: 1,
          s: { a: 0, k: [7 + (sIdx % 2) * 3, 7 + (sIdx % 2) * 3] },
          p: { a: 0, k: [0, 0] },
        },
        {
          ty: 'fl',
          nm: 'Sparkle Fill',
          c: { a: 0, k: [col[0], col[1], col[2], 1] },
          o: { a: 0, k: 100 },
          r: 1,
        },
        {
          ty: 'tr',
          p: {
            a: 1,
            k: [
              { t: 0, s: [0, -15], e: [0, -15] },
              { t: tOpen + 1, s: [0, -15], e: [endX, endY], i: { x: [0.1, 0.1], y: [1, 1] }, o: { x: [0.9, 0.9], y: [0, 0] } },
              { t: tOpen + 14, s: [endX, endY] },
            ],
          },
          s: {
            a: 1,
            k: [
              { t: 0, s: [0, 0], e: [0, 0] },
              { t: tOpen + 1, s: [0, 0], e: [130, 130] },
              { t: tOpen + 7, s: [130, 130], e: [0, 0] },
              { t: tOpen + 14, s: [0, 0] },
            ],
          },
          o: {
            a: 1,
            k: [
              { t: 0, s: [0], e: [0] },
              { t: tOpen + 1, s: [100], e: [100] },
              { t: tOpen + 10, s: [100], e: [0] },
              { t: tOpen + 14, s: [0] },
            ],
          },
        },
      ],
    });
  });

  // Root Box Shape Groups
  const boxRootShapes: any[] = [
    {
      ty: 'gr',
      nm: 'Box Base Group',
      it: boxBaseShapes,
    },
    {
      ty: 'gr',
      nm: 'Box Lid Group',
      it: boxLidShapes,
    },
    ...sparkShapes,
  ];

  // Opacity keyframes (with optional subtle fade-out after layer lands)
  let opacityProp: any = { a: 0, k: 100 };
  if (fadeOut) {
    const fadeStart = Math.min(totalFrames - 10, tOpen + 24);
    opacityProp = {
      a: 1,
      k: [
        { t: 0, s: [100], e: [100] },
        { t: fadeStart, s: [100], e: [0], i: { x: [0.4], y: [1] }, o: { x: [0.6], y: [0] } },
        { t: fadeStart + 8, s: [0] },
        { t: totalFrames, s: [0] },
      ],
    };
  }

  return {
    ind: index,
    ty: 4, // Shape layer
    nm: '🎁 جعبه کادو بازشونده (Gift Box)',
    ip: 0,
    op: totalFrames,
    st: 0,
    ks: {
      a: { a: 0, k: [0, 0, 0] },
      p: { a: 0, k: [startPos.x, startPos.y, 0] },
      s: { a: 0, k: [100, 100, 100] },
      r: { a: 0, k: 0 },
      o: opacityProp,
    },
    shapes: boxRootShapes,
  };
}

/**
 * Applies the "Box Pop-Out and Travel to Location 2" effect to a target layer.
 * 
 * Animation stages:
 * 1. Hidden / tucked at Location 1 (inside the box)
 * 2. Box opens: Target pops out with anticipation squash & burst (Scale 0 -> 125%)
 * 3. Airborne travel: Arcs gracefully along parabolic trajectory towards Location 2 with dynamic tilt/rotation
 * 4. Landing at Location 2: Organic squishy impact rebound & settle
 */
export function applyBoxTravelEffectToLayer(
  layer: LottieLayer,
  options: BoxTravelEffectOptions,
  totalFrames: number = 60
): LottieLayer {
  const updated = JSON.parse(JSON.stringify(layer)) as LottieLayer;
  const {
    startPos,
    endPos,
    arcHeight = 110,
    flightDuration = Math.max(14, Math.floor(totalFrames * 0.4)),
    startFrame = Math.max(0, Math.min(Math.floor(totalFrames * 0.12), 12)),
    spinDegrees = 360,
    reboundBounce = true,
  } = options;

  // Extract base transform values so we respect the layer's original scale and rotation
  let baseScaleX = 100;
  let baseScaleY = 100;
  if (updated.ks && updated.ks.s && Array.isArray(updated.ks.s.k) && typeof updated.ks.s.k[0] === 'number') {
    baseScaleX = updated.ks.s.k[0];
    baseScaleY = updated.ks.s.k[1];
  }

  let baseRotation = 0;
  if (updated.ks && updated.ks.r && typeof updated.ks.r.k === 'number') {
    baseRotation = updated.ks.r.k;
  }

  // Keyframe Timing Markers
  const tOpen = startFrame; // Box lid pops off
  const tPop = tOpen + 4; // Object emerges vigorously from mouth
  const tApex = tPop + Math.floor(flightDuration * 0.5); // Peak of the arc
  const tLand = tPop + flightDuration; // Reaches destination Location 2
  const tBounce1 = Math.min(totalFrames - 2, tLand + 4); // Rebound squash
  const tSettle = Math.min(totalFrames, tLand + 8); // Settles at resting state

  // Calculate Parabolic Arc Trajectory
  // Control midpoint is between start and end, with Y offset upwards by arcHeight
  const midX = (startPos.x + endPos.x) / 2;
  const apexY = Math.min(startPos.y, endPos.y) - Math.abs(arcHeight);

  // 1. POSITION KEYFRAMES (مکان)
  updated.ks.p = {
    a: 1,
    k: [
      // Held at Location 1 (inside box)
      { t: 0, s: [startPos.x, startPos.y, 0], e: [startPos.x, startPos.y, 0] },
      { t: tOpen, s: [startPos.x, startPos.y, 0], e: [startPos.x, startPos.y - 35, 0], i: { x: [0.2, 0.2], y: [1, 1] }, o: { x: [0.8, 0.8], y: [0, 0] } },
      // Bursts upwards from box
      { t: tPop, s: [startPos.x, startPos.y - 35, 0], e: [midX, apexY, 0], i: { x: [0.25, 0.25], y: [1, 1] }, o: { x: [0.75, 0.75], y: [0, 0] } },
      // Arc down towards destination Location 2
      { t: tApex, s: [midX, apexY, 0], e: [endPos.x, endPos.y, 0], i: { x: [0.35, 0.35], y: [1, 1] }, o: { x: [0.65, 0.65], y: [0, 0] } },
      // Landing point
      {
        t: tLand,
        s: [endPos.x, endPos.y, 0],
        e: reboundBounce ? [endPos.x, endPos.y + 7, 0] : [endPos.x, endPos.y, 0],
        i: { x: [0.4, 0.4], y: [1, 1] },
        o: { x: [0.6, 0.6], y: [0, 0] },
      },
      // Minor landing rebound settle
      ...(reboundBounce
        ? [
            { t: tBounce1, s: [endPos.x, endPos.y + 7, 0], e: [endPos.x, endPos.y, 0], i: { x: [0.4, 0.4], y: [1, 1] }, o: { x: [0.6, 0.6], y: [0, 0] } },
            { t: tSettle, s: [endPos.x, endPos.y, 0] },
          ]
        : [{ t: tSettle, s: [endPos.x, endPos.y, 0] }]),
    ],
  };

  // 2. SCALE KEYFRAMES (مقیاس / اسکیل - شروع از صفر داخل جعبه و پاپ‌آپ فنری)
  updated.ks.s = {
    a: 1,
    k: [
      // 0% scale while hidden in box
      { t: 0, s: [0, 0, 100], e: [0, 0, 100] },
      { t: tOpen, s: [0, 0, 100], e: [baseScaleX * 0.35, baseScaleY * 0.35, 100], i: { x: [0.1, 0.1, 0.1], y: [1, 1, 1] }, o: { x: [0.9, 0.9, 0.9], y: [0, 0, 0] } },
      // High energy explosion POP as it clears the box rim
      { t: tPop, s: [baseScaleX * 0.35, baseScaleY * 0.35, 100], e: [baseScaleX * 1.28, baseScaleY * 1.28, 100], i: { x: [0.2, 0.2, 0.2], y: [1, 1, 1] }, o: { x: [0.8, 0.8, 0.8], y: [0, 0, 0] } },
      // Motion stretch during high-velocity flight
      { t: tApex, s: [baseScaleX * 1.28, baseScaleY * 1.28, 100], e: [baseScaleX * 0.94, baseScaleY * 1.08, 100], i: { x: [0.3, 0.3, 0.3], y: [1, 1, 1] }, o: { x: [0.7, 0.7, 0.7], y: [0, 0, 0] } },
      // Impact squash on arrival at Location 2
      { t: tLand, s: [baseScaleX * 0.94, baseScaleY * 1.08, 100], e: [baseScaleX * 1.22, baseScaleY * 0.82, 100], i: { x: [0.2, 0.2, 0.2], y: [1, 1, 1] }, o: { x: [0.8, 0.8, 0.8], y: [0, 0, 0] } },
      // Rebound stretch
      { t: tBounce1, s: [baseScaleX * 1.22, baseScaleY * 0.82, 100], e: [baseScaleX * 0.92, baseScaleY * 1.06, 100], i: { x: [0.4, 0.4, 0.4], y: [1, 1, 1] }, o: { x: [0.6, 0.6, 0.6], y: [0, 0, 0] } },
      // Settles cleanly at original 100% scale
      { t: tSettle, s: [baseScaleX * 0.92, baseScaleY * 1.06, 100], e: [baseScaleX, baseScaleY, 100] },
      { t: totalFrames, s: [baseScaleX, baseScaleY, 100] },
    ],
  };

  // 3. ROTATION KEYFRAMES (چرخش حین پرواز و تثبیت در مقصد)
  const targetEndRot = baseRotation + spinDegrees;
  updated.ks.r = {
    a: 1,
    k: [
      { t: 0, s: [baseRotation], e: [baseRotation] },
      { t: tOpen, s: [baseRotation], e: [baseRotation - 18], i: { x: [0.2], y: [1] }, o: { x: [0.8], y: [0] } },
      { t: tPop, s: [baseRotation - 18], e: [baseRotation + spinDegrees * 0.45], i: { x: [0.3], y: [1] }, o: { x: [0.7], y: [0] } },
      { t: tApex, s: [baseRotation + spinDegrees * 0.45], e: [targetEndRot], i: { x: [0.35], y: [1] }, o: { x: [0.65], y: [0] } },
      { t: tLand, s: [targetEndRot], e: [targetEndRot + 8], i: { x: [0.4], y: [1] }, o: { x: [0.6], y: [0] } },
      { t: tBounce1, s: [targetEndRot + 8], e: [targetEndRot - 4], i: { x: [0.4], y: [1] }, o: { x: [0.6], y: [0] } },
      { t: tSettle, s: [targetEndRot - 4], e: [targetEndRot] },
      { t: totalFrames, s: [targetEndRot] },
    ],
  };

  // 4. OPACITY KEYFRAMES (شفافیت - پنهان تا زمان باز شدن جعبه)
  updated.ks.o = {
    a: 1,
    k: [
      { t: 0, s: [0], e: [0] },
      { t: Math.max(0, tOpen - 1), s: [0], e: [100] },
      { t: tOpen, s: [100], e: [100] },
      { t: totalFrames, s: [100] },
    ],
  };

  return updated;
}

/**
 * Full engine function to apply the Box Pop-Out & Travel effect to the Lottie Animation.
 * Modifies the target layer, and optionally inserts an animated Gift Box layer at startPos.
 */
export function applyBoxTravelEffectToAnimation(
  lottie: LottieAnimation,
  targetLayerInd: number,
  options: BoxTravelEffectOptions
): LottieAnimation {
  const clone: LottieAnimation = JSON.parse(JSON.stringify(lottie));
  const totalFrames = Math.max(30, (clone.op || 60) - (clone.ip || 0));

  const targetIdx = clone.layers.findIndex((l) => l.ind === targetLayerInd);
  if (targetIdx === -1) return clone;

  // 1. Animate target layer
  const animatedLayer = applyBoxTravelEffectToLayer(clone.layers[targetIdx], options, totalFrames);
  clone.layers[targetIdx] = animatedLayer;

  // 2. Optionally insert companion animated vector Box layer
  if (options.includeBoxLayer && options.boxStyle !== 'minimal-pop') {
    const maxInd = clone.layers.reduce((max, l) => Math.max(max, l.ind || 0), 0);
    const boxLayer = createAnimatedBoxLayer(maxInd + 1, options.startPos, totalFrames, options);
    // Insert behind target layer so the object bursts forward out of the box
    clone.layers.splice(targetIdx + 1, 0, boxLayer);
  }

  return clone;
}
