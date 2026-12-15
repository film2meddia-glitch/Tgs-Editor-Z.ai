import { StickerTemplate } from '../types/tgs';
import { buildAnimatedFlagSticker } from '../utils/flagGenerator';
import { generateRosettePoints } from '../utils/badgeGenerator';

const templateRosettePoints = generateRosettePoints(8, 160, 130, 0.48);

export const STICKER_TEMPLATES: StickerTemplate[] = [
  {
    id: 'telegram-verified-badge',
    titleFa: 'تیک آبی رسمی تلگرام (Verified Badge)',
    titleEn: 'Telegram Verified Blue Badge',
    category: 'telegram',
    descriptionFa: 'نشان تیک آبی معتبر تلگرام با انیمیشن پالس، درخشش نوری و ورود جذاب',
    descriptionEn: 'Official Telegram Blue Verified badge with pulse and shine animation',
    thumbnailEmoji: '✅',
    data: {
      v: '5.7.4',
      fr: 60,
      ip: 0,
      op: 60,
      w: 512,
      h: 512,
      nm: 'Telegram Verified Badge',
      ddd: 0,
      assets: [],
      layers: [
        // Shine Glint Particle Layer
        {
          ind: 1,
          ty: 4,
          nm: 'Sparkle Glint',
          ip: 0,
          op: 60,
          st: 0,
          ks: {
            a: { a: 0, k: [0, 0, 0] },
            p: { a: 0, k: [330, 180, 0] },
            s: {
              a: 1,
              k: [
                { t: 0, s: [0, 0, 100], e: [120, 120, 100], i: { x: [0.2, 0.2, 0.2], y: [1, 1, 1] }, o: { x: [0.4, 0.4, 0.4], y: [0, 0, 0] } },
                { t: 25, s: [120, 120, 100], e: [0, 0, 100], i: { x: [0.6, 0.6, 0.6], y: [1, 1, 1] }, o: { x: [0.4, 0.4, 0.4], y: [0, 0, 0] } },
                { t: 45, s: [0, 0, 100] },
                { t: 60, s: [0, 0, 100] },
              ],
            },
            r: {
              a: 1,
              k: [
                { t: 0, s: [0], e: [90], i: { x: [0.5], y: [1] }, o: { x: [0.5], y: [0] } },
                { t: 45, s: [90] },
                { t: 60, s: [90] },
              ],
            },
            o: {
              a: 1,
              k: [
                { t: 0, s: [0], e: [100], i: { x: [0.5], y: [1] }, o: { x: [0.5], y: [0] } },
                { t: 20, s: [100], e: [0], i: { x: [0.5], y: [1] }, o: { x: [0.5], y: [0] } },
                { t: 45, s: [0] },
                { t: 60, s: [0] },
              ],
            },
          },
          shapes: [
            {
              ty: 'gr',
              nm: 'Sparkle Star',
              it: [
                {
                  ty: 'sr',
                  nm: 'Star',
                  sy: 1,
                  pt: { a: 0, k: 4 },
                  p: { a: 0, k: [0, 0] },
                  r: { a: 0, k: 0 },
                  or: { a: 0, k: 28 },
                  os: { a: 0, k: 0 },
                  ir: { a: 0, k: 7 },
                  is: { a: 0, k: 0 },
                },
                {
                  ty: 'fl',
                  nm: 'White Glow Fill',
                  c: { a: 0, k: [1, 1, 1, 1] },
                  o: { a: 0, k: 100 },
                  r: 1,
                },
                {
                  ty: 'tr',
                  p: { a: 0, k: [0, 0] },
                  a: { a: 0, k: [0, 0] },
                  s: { a: 0, k: [100, 100] },
                  r: { a: 0, k: 0 },
                  o: { a: 0, k: 100 },
                },
              ],
            },
          ],
        },
        // White Checkmark Icon Layer
        {
          ind: 2,
          ty: 4,
          nm: 'White Checkmark (✓)',
          ip: 0,
          op: 60,
          st: 0,
          ks: {
            a: { a: 0, k: [0, 0, 0] },
            p: { a: 0, k: [256, 256, 0] },
            s: {
              a: 1,
              k: [
                { t: 0, s: [90, 90, 100], e: [105, 105, 100], i: { x: [0.4, 0.4, 0.4], y: [1, 1, 1] }, o: { x: [0.6, 0.6, 0.6], y: [0, 0, 0] } },
                { t: 30, s: [105, 105, 100], e: [90, 90, 100], i: { x: [0.4, 0.4, 0.4], y: [1, 1, 1] }, o: { x: [0.6, 0.6, 0.6], y: [0, 0, 0] } },
                { t: 60, s: [90, 90, 100] },
              ],
            },
            r: { a: 0, k: 0 },
            o: { a: 0, k: 100 },
          },
          shapes: [
            {
              ty: 'gr',
              nm: 'Checkmark Group',
              it: [
                {
                  ty: 'sh',
                  nm: 'Check Vector Path',
                  ks: {
                    a: 0,
                    k: {
                      i: [[0, 0], [0, 0], [0, 0]],
                      o: [[0, 0], [0, 0], [0, 0]],
                      v: [[-55, 6], [-16, 46], [58, -36]],
                      c: false,
                    },
                  },
                },
                {
                  ty: 'st',
                  nm: 'White Stroke',
                  c: { a: 0, k: [1, 1, 1, 1] },
                  o: { a: 0, k: 100 },
                  w: { a: 0, k: 28 },
                  lc: 2, // Round cap
                  lj: 2, // Round join
                },
                {
                  ty: 'tr',
                  p: { a: 0, k: [0, 0] },
                  a: { a: 0, k: [0, 0] },
                  s: { a: 0, k: [100, 100] },
                  r: { a: 0, k: 0 },
                  o: { a: 0, k: 100 },
                },
              ],
            },
          ],
        },
        // Blue Scalloped Rosette Star Badge
        {
          ind: 3,
          ty: 4,
          nm: 'Blue Rosette Badge (تیک آبی)',
          ip: 0,
          op: 60,
          st: 0,
          ks: {
            a: { a: 0, k: [0, 0, 0] },
            p: { a: 0, k: [256, 256, 0] },
            s: {
              a: 1,
              k: [
                { t: 0, s: [100, 100, 100], e: [106, 106, 100], i: { x: [0.4, 0.4, 0.4], y: [1, 1, 1] }, o: { x: [0.6, 0.6, 0.6], y: [0, 0, 0] } },
                { t: 30, s: [106, 106, 100], e: [100, 100, 100], i: { x: [0.4, 0.4, 0.4], y: [1, 1, 1] }, o: { x: [0.6, 0.6, 0.6], y: [0, 0, 0] } },
                { t: 60, s: [100, 100, 100] },
              ],
            },
            r: { a: 0, k: 0 },
            o: { a: 0, k: 100 },
          },
          shapes: [
            {
              ty: 'gr',
              nm: 'Scalloped Badge',
              it: [
                {
                  ty: 'sh',
                  nm: '8-Petal Telegram Rosette Path',
                  ks: {
                    a: 0,
                    k: {
                      i: templateRosettePoints.map(p => p.in),
                      o: templateRosettePoints.map(p => p.out),
                      v: templateRosettePoints.map(p => [p.x, p.y]),
                      c: true,
                    },
                  },
                },
                {
                  ty: 'fl',
                  nm: 'Telegram Blue Fill',
                  c: { a: 0, k: [0.14, 0.63, 0.87, 1] }, // #24A1DE
                  o: { a: 0, k: 100 },
                  r: 1,
                },
                {
                  ty: 'tr',
                  p: { a: 0, k: [0, 0] },
                  a: { a: 0, k: [0, 0] },
                  s: { a: 0, k: [100, 100] },
                  r: { a: 0, k: 0 },
                  o: { a: 0, k: 100 },
                },
              ],
            },
          ],
        },
      ],
    },
  },
  {
    id: 'telegram-plane',
    titleFa: 'موشک کاغذی تلگرام (لوگو)',
    titleEn: 'Telegram Paper Plane',
    category: 'telegram',
    descriptionFa: 'پرواز ملایم و شناور هواپیمای کاغذی نمادین تلگرام به همراه خطوط باد',
    descriptionEn: 'Gentle floating animation of the iconic Telegram paper plane',
    thumbnailEmoji: '✈️',
    data: {
      v: '5.7.4',
      fr: 60,
      ip: 0,
      op: 90,
      w: 512,
      h: 512,
      nm: 'Telegram Plane',
      ddd: 0,
      assets: [],
      layers: [
        // Paper Plane Outer Circle Background
        {
          ind: 1,
          ty: 4,
          nm: 'Circle Background',
          ip: 0,
          op: 90,
          st: 0,
          ks: {
            a: { a: 0, k: [0, 0, 0] },
            p: { a: 0, k: [256, 256, 0] },
            s: {
              a: 1,
              k: [
                { t: 0, s: [100, 100, 100], e: [103, 103, 100], i: { x: [0.4, 0.4, 0.4], y: [1, 1, 1] }, o: { x: [0.6, 0.6, 0.6], y: [0, 0, 0] } },
                { t: 45, s: [103, 103, 100], e: [100, 100, 100], i: { x: [0.4, 0.4, 0.4], y: [1, 1, 1] }, o: { x: [0.6, 0.6, 0.6], y: [0, 0, 0] } },
                { t: 90, s: [100, 100, 100] },
              ],
            },
            r: { a: 0, k: 0 },
            o: { a: 0, k: 100 },
          },
          shapes: [
            {
              ty: 'gr',
              nm: 'Base',
              it: [
                {
                  ty: 'el',
                  nm: 'Circle',
                  p: { a: 0, k: [0, 0] },
                  s: { a: 0, k: [380, 380] },
                },
                {
                  ty: 'fl',
                  nm: 'Gradient/Fill',
                  c: { a: 0, k: [0.15, 0.67, 0.89, 1] }, // #26abed Telegram blue
                  o: { a: 0, k: 100 },
                  r: 1,
                },
                {
                  ty: 'tr',
                  p: { a: 0, k: [0, 0] },
                  a: { a: 0, k: [0, 0] },
                  s: { a: 0, k: [100, 100] },
                  r: { a: 0, k: 0 },
                  o: { a: 0, k: 100 },
                },
              ],
            },
          ],
        },
        // Flying White Telegram Plane
        {
          ind: 2,
          ty: 4,
          nm: 'Paper Plane',
          ip: 0,
          op: 90,
          st: 0,
          ks: {
            a: { a: 0, k: [0, 0, 0] },
            p: {
              a: 1,
              k: [
                { t: 0, s: [250, 260, 0], e: [265, 240, 0], i: { x: [0.4, 0.4, 0.4], y: [1, 1, 1] }, o: { x: [0.6, 0.6, 0.6], y: [0, 0, 0] } },
                { t: 45, s: [265, 240, 0], e: [250, 260, 0], i: { x: [0.4, 0.4, 0.4], y: [1, 1, 1] }, o: { x: [0.6, 0.6, 0.6], y: [0, 0, 0] } },
                { t: 90, s: [250, 260, 0] },
              ],
            },
            s: { a: 0, k: [100, 100, 100] },
            r: {
              a: 1,
              k: [
                { t: 0, s: [-3], e: [4], i: { x: [0.4], y: [1] }, o: { x: [0.6], y: [0] } },
                { t: 45, s: [4], e: [-3], i: { x: [0.4], y: [1] }, o: { x: [0.6], y: [0] } },
                { t: 90, s: [-3] },
              ],
            },
            o: { a: 0, k: 100 },
          },
          shapes: [
            {
              ty: 'gr',
              nm: 'Plane Wings',
              it: [
                {
                  ty: 'sh',
                  nm: 'Main Body',
                  ks: {
                    a: 0,
                    k: {
                      i: [[0, 0], [0, 0], [0, 0], [0, 0]],
                      o: [[0, 0], [0, 0], [0, 0], [0, 0]],
                      v: [[-85, 20], [90, -75], [-45, 65], [-85, 20]],
                      c: true,
                    },
                  },
                },
                {
                  ty: 'fl',
                  nm: 'White Fill',
                  c: { a: 0, k: [1, 1, 1, 1] },
                  o: { a: 0, k: 100 },
                  r: 1,
                },
                {
                  ty: 'tr',
                  p: { a: 0, k: [0, 0] },
                  a: { a: 0, k: [0, 0] },
                  s: { a: 0, k: [100, 100] },
                  r: { a: 0, k: 0 },
                  o: { a: 0, k: 100 },
                },
              ],
            },
            {
              ty: 'gr',
              nm: 'Fold Shade',
              it: [
                {
                  ty: 'sh',
                  nm: 'Bottom Fold',
                  ks: {
                    a: 0,
                    k: {
                      i: [[0, 0], [0, 0], [0, 0]],
                      o: [[0, 0], [0, 0], [0, 0]],
                      v: [[-45, 65], [10, -5], [-20, 20]],
                      c: true,
                    },
                  },
                },
                {
                  ty: 'fl',
                  nm: 'Shade Fill',
                  c: { a: 0, k: [0.82, 0.9, 0.96, 1] },
                  o: { a: 0, k: 100 },
                  r: 1,
                },
                {
                  ty: 'tr',
                  p: { a: 0, k: [0, 0] },
                  a: { a: 0, k: [0, 0] },
                  s: { a: 0, k: [100, 100] },
                  r: { a: 0, k: 0 },
                  o: { a: 0, k: 100 },
                },
              ],
            },
          ],
        },
      ],
    },
  },
  {
    id: 'cool-sunglasses-emoji',
    titleFa: 'اموجی عینک دودی (Cool)',
    titleEn: 'Cool Sunglasses Emoji',
    category: 'emoji',
    descriptionFa: 'اموجی خندان زرد با عینک دودی براق و پرش هیجانی',
    descriptionEn: 'Classic sunglasses emoji with bouncy squash & stretch animation',
    thumbnailEmoji: '😎',
    data: {
      v: '5.7.4',
      fr: 60,
      ip: 0,
      op: 60,
      w: 512,
      h: 512,
      nm: 'Cool Sunglasses',
      ddd: 0,
      assets: [],
      layers: [
        // Face
        {
          ind: 1,
          ty: 4,
          nm: 'Face Yellow Base',
          ip: 0,
          op: 60,
          st: 0,
          ks: {
            a: { a: 0, k: [0, 0, 0] },
            p: {
              a: 1,
              k: [
                { t: 0, s: [256, 256, 0], e: [256, 220, 0], i: { x: [0.3, 0.3, 0.3], y: [1, 1, 1] }, o: { x: [0.7, 0.7, 0.7], y: [0, 0, 0] } },
                { t: 30, s: [256, 220, 0], e: [256, 256, 0], i: { x: [0.3, 0.3, 0.3], y: [1, 1, 1] }, o: { x: [0.7, 0.7, 0.7], y: [0, 0, 0] } },
                { t: 60, s: [256, 256, 0] },
              ],
            },
            s: {
              a: 1,
              k: [
                { t: 0, s: [100, 100, 100], e: [92, 108, 100], i: { x: [0.4, 0.4, 0.4], y: [1, 1, 1] }, o: { x: [0.6, 0.6, 0.6], y: [0, 0, 0] } },
                { t: 30, s: [92, 108, 100], e: [108, 92, 100], i: { x: [0.4, 0.4, 0.4], y: [1, 1, 1] }, o: { x: [0.6, 0.6, 0.6], y: [0, 0, 0] } },
                { t: 60, s: [100, 100, 100] },
              ],
            },
            r: { a: 0, k: 0 },
            o: { a: 0, k: 100 },
          },
          shapes: [
            {
              ty: 'gr',
              nm: 'Face Group',
              it: [
                {
                  ty: 'el',
                  nm: 'Face Ellipse',
                  p: { a: 0, k: [0, 0] },
                  s: { a: 0, k: [320, 320] },
                },
                {
                  ty: 'fl',
                  nm: 'Yellow Fill',
                  c: { a: 0, k: [1, 0.82, 0.14, 1] }, // #FFD124
                  o: { a: 0, k: 100 },
                  r: 1,
                },
                {
                  ty: 'st',
                  nm: 'Face Outline',
                  c: { a: 0, k: [0.89, 0.64, 0.05, 1] },
                  o: { a: 0, k: 100 },
                  w: { a: 0, k: 8 },
                  lc: 2,
                  lj: 2,
                },
                {
                  ty: 'tr',
                  p: { a: 0, k: [0, 0] },
                  a: { a: 0, k: [0, 0] },
                  s: { a: 0, k: [100, 100] },
                  r: { a: 0, k: 0 },
                  o: { a: 0, k: 100 },
                },
              ],
            },
          ],
        },
        // Big Smile
        {
          ind: 2,
          ty: 4,
          nm: 'Big Smile',
          ip: 0,
          op: 60,
          st: 0,
          ks: {
            a: { a: 0, k: [0, 0, 0] },
            p: {
              a: 1,
              k: [
                { t: 0, s: [256, 310, 0], e: [256, 274, 0] },
                { t: 30, s: [256, 274, 0], e: [256, 310, 0] },
                { t: 60, s: [256, 310, 0] },
              ],
            },
            s: { a: 0, k: [100, 100, 100] },
            r: { a: 0, k: 0 },
            o: { a: 0, k: 100 },
          },
          shapes: [
            {
              ty: 'gr',
              nm: 'Smile Mouth',
              it: [
                {
                  ty: 'sh',
                  nm: 'Smile Path',
                  ks: {
                    a: 0,
                    k: {
                      i: [[0, 0], [0, -35], [0, 0]],
                      o: [[0, 0], [0, 35], [0, 0]],
                      v: [[-65, 0], [0, 50], [65, 0]],
                      c: false,
                    },
                  },
                },
                {
                  ty: 'st',
                  nm: 'Stroke',
                  c: { a: 0, k: [0.35, 0.2, 0.05, 1] },
                  o: { a: 0, k: 100 },
                  w: { a: 0, k: 12 },
                  lc: 2,
                  lj: 2,
                },
                {
                  ty: 'tr',
                  p: { a: 0, k: [0, 0] },
                  a: { a: 0, k: [0, 0] },
                  s: { a: 0, k: [100, 100] },
                  r: { a: 0, k: 0 },
                  o: { a: 0, k: 100 },
                },
              ],
            },
          ],
        },
        // Sunglasses
        {
          ind: 3,
          ty: 4,
          nm: 'Cool Sunglasses',
          ip: 0,
          op: 60,
          st: 0,
          ks: {
            a: { a: 0, k: [0, 0, 0] },
            p: {
              a: 1,
              k: [
                { t: 0, s: [256, 230, 0], e: [256, 194, 0] },
                { t: 30, s: [256, 194, 0], e: [256, 230, 0] },
                { t: 60, s: [256, 230, 0] },
              ],
            },
            s: { a: 0, k: [100, 100, 100] },
            r: {
              a: 1,
              k: [
                { t: 0, s: [-2], e: [2] },
                { t: 30, s: [2], e: [-2] },
                { t: 60, s: [-2] },
              ],
            },
            o: { a: 0, k: 100 },
          },
          shapes: [
            {
              ty: 'gr',
              nm: 'Glasses Frame',
              it: [
                {
                  ty: 'rc',
                  nm: 'Left Lens',
                  p: { a: 0, k: [-70, 0] },
                  s: { a: 0, k: [110, 70] },
                  r: { a: 0, k: 16 },
                },
                {
                  ty: 'rc',
                  nm: 'Right Lens',
                  p: { a: 0, k: [70, 0] },
                  s: { a: 0, k: [110, 70] },
                  r: { a: 0, k: 16 },
                },
                {
                  ty: 'rc',
                  nm: 'Bridge',
                  p: { a: 0, k: [0, -10] },
                  s: { a: 0, k: [40, 14] },
                  r: { a: 0, k: 4 },
                },
                {
                  ty: 'fl',
                  nm: 'Dark Glass Fill',
                  c: { a: 0, k: [0.12, 0.12, 0.16, 1] }, // Dark frame
                  o: { a: 0, k: 100 },
                  r: 1,
                },
                {
                  ty: 'tr',
                  p: { a: 0, k: [0, 0] },
                  a: { a: 0, k: [0, 0] },
                  s: { a: 0, k: [100, 100] },
                  r: { a: 0, k: 0 },
                  o: { a: 0, k: 100 },
                },
              ],
            },
          ],
        },
      ],
    },
  },
  {
    id: 'pulsing-fire',
    titleFa: 'شعله آتش پرانرژی (Fire / Hot)',
    titleEn: 'Pulsing Fire Flame',
    category: 'reaction',
    descriptionFa: 'شعله متحرک آتش با لایه داخلی زرد درخشان مناسب ترندها و استیکرهای داغ',
    descriptionEn: 'Vibrant animated fire with pulsing yellow core and orange flare',
    thumbnailEmoji: '🔥',
    data: {
      v: '5.7.4',
      fr: 60,
      ip: 0,
      op: 60,
      w: 512,
      h: 512,
      nm: 'Fire Flame',
      ddd: 0,
      assets: [],
      layers: [
        // Outer Flame (Red/Orange)
        {
          ind: 1,
          ty: 4,
          nm: 'Outer Flame',
          ip: 0,
          op: 60,
          st: 0,
          ks: {
            a: { a: 0, k: [0, 0, 0] },
            p: { a: 0, k: [256, 270, 0] },
            s: {
              a: 1,
              k: [
                { t: 0, s: [100, 100, 100], e: [95, 110, 100], i: { x: [0.4, 0.4, 0.4], y: [1, 1, 1] }, o: { x: [0.6, 0.6, 0.6], y: [0, 0, 0] } },
                { t: 30, s: [95, 110, 100], e: [105, 95, 100], i: { x: [0.4, 0.4, 0.4], y: [1, 1, 1] }, o: { x: [0.6, 0.6, 0.6], y: [0, 0, 0] } },
                { t: 60, s: [100, 100, 100] },
              ],
            },
            r: {
              a: 1,
              k: [
                { t: 0, s: [-2], e: [2] },
                { t: 30, s: [2], e: [-2] },
                { t: 60, s: [-2] },
              ],
            },
            o: { a: 0, k: 100 },
          },
          shapes: [
            {
              ty: 'gr',
              nm: 'Flame Path Outer',
              it: [
                {
                  ty: 'sh',
                  nm: 'Path',
                  ks: {
                    a: 0,
                    k: {
                      i: [[0, 0], [-60, 40], [-20, -50], [50, 0], [40, -40], [0, 60]],
                      o: [[-40, -60], [40, -30], [20, 50], [-40, 0], [-30, 40], [0, 0]],
                      v: [[0, -180], [120, 50], [70, 140], [-60, 140], [-130, 40], [-40, -60]],
                      c: true,
                    },
                  },
                },
                {
                  ty: 'fl',
                  nm: 'Flame Orange',
                  c: { a: 0, k: [1, 0.32, 0.08, 1] }, // #FF5215
                  o: { a: 0, k: 100 },
                  r: 1,
                },
                {
                  ty: 'tr',
                  p: { a: 0, k: [0, 0] },
                  a: { a: 0, k: [0, 0] },
                  s: { a: 0, k: [100, 100] },
                  r: { a: 0, k: 0 },
                  o: { a: 0, k: 100 },
                },
              ],
            },
          ],
        },
        // Inner Flame (Yellow Glow)
        {
          ind: 2,
          ty: 4,
          nm: 'Inner Flame Yellow',
          ip: 0,
          op: 60,
          st: 0,
          ks: {
            a: { a: 0, k: [0, 0, 0] },
            p: { a: 0, k: [256, 295, 0] },
            s: {
              a: 1,
              k: [
                { t: 0, s: [90, 90, 100], e: [110, 115, 100] },
                { t: 30, s: [110, 115, 100], e: [90, 90, 100] },
                { t: 60, s: [90, 90, 100] },
              ],
            },
            r: { a: 0, k: 0 },
            o: { a: 0, k: 100 },
          },
          shapes: [
            {
              ty: 'gr',
              nm: 'Inner Path',
              it: [
                {
                  ty: 'sh',
                  nm: 'Path',
                  ks: {
                    a: 0,
                    k: {
                      i: [[0, 0], [-30, 20], [25, 0], [0, 30]],
                      o: [[-20, -30], [20, -15], [-25, 0], [0, 0]],
                      v: [[0, -90], [60, 40], [-40, 50], [-30, -20]],
                      c: true,
                    },
                  },
                },
                {
                  ty: 'fl',
                  nm: 'Yellow Core Fill',
                  c: { a: 0, k: [1, 0.88, 0.16, 1] }, // #FFE029
                  o: { a: 0, k: 100 },
                  r: 1,
                },
                {
                  ty: 'tr',
                  p: { a: 0, k: [0, 0] },
                  a: { a: 0, k: [0, 0] },
                  s: { a: 0, k: [100, 100] },
                  r: { a: 0, k: 0 },
                  o: { a: 0, k: 100 },
                },
              ],
            },
          ],
        },
      ],
    },
  },
  {
    id: 'heart-pop',
    titleFa: 'قلب پرانرژی و لایک (Heart Pop)',
    titleEn: 'Heart Pop & Sparks',
    category: 'reaction',
    descriptionFa: 'ضربان پرشور قلب قرمز به همراه افکت پاپ و ستاره‌های درخشان',
    descriptionEn: 'Vibrant heartbeat pop with sparkle particle bursts',
    thumbnailEmoji: '❤️',
    data: {
      v: '5.7.4',
      fr: 60,
      ip: 0,
      op: 60,
      w: 512,
      h: 512,
      nm: 'Heart Pop',
      ddd: 0,
      assets: [],
      layers: [
        // Heart
        {
          ind: 1,
          ty: 4,
          nm: 'Main Red Heart',
          ip: 0,
          op: 60,
          st: 0,
          ks: {
            a: { a: 0, k: [0, 0, 0] },
            p: { a: 0, k: [256, 256, 0] },
            s: {
              a: 1,
              k: [
                { t: 0, s: [100, 100, 100], e: [130, 130, 100], i: { x: [0.15, 0.15, 0.15], y: [1, 1, 1] }, o: { x: [0.85, 0.85, 0.85], y: [0, 0, 0] } },
                { t: 18, s: [130, 130, 100], e: [95, 95, 100], i: { x: [0.3, 0.3, 0.3], y: [1, 1, 1] }, o: { x: [0.7, 0.7, 0.7], y: [0, 0, 0] } },
                { t: 34, s: [95, 95, 100], e: [115, 115, 100] },
                { t: 46, s: [115, 115, 100], e: [100, 100, 100] },
                { t: 60, s: [100, 100, 100] },
              ],
            },
            r: { a: 0, k: 0 },
            o: { a: 0, k: 100 },
          },
          shapes: [
            {
              ty: 'gr',
              nm: 'Heart Shape',
              it: [
                {
                  ty: 'sh',
                  nm: 'Heart Curves',
                  ks: {
                    a: 0,
                    k: {
                      i: [[0, 0], [-45, -45], [0, 60], [45, -45]],
                      o: [[0, 0], [45, -45], [0, -60], [-45, -45]],
                      v: [[0, 110], [-130, -30], [0, -110], [130, -30]],
                      c: true,
                    },
                  },
                },
                {
                  ty: 'fl',
                  nm: 'Red Pink Gradient/Color',
                  c: { a: 0, k: [0.96, 0.18, 0.38, 1] }, // #F43061
                  o: { a: 0, k: 100 },
                  r: 1,
                },
                {
                  ty: 'tr',
                  p: { a: 0, k: [0, 0] },
                  a: { a: 0, k: [0, 0] },
                  s: { a: 0, k: [100, 100] },
                  r: { a: 0, k: 0 },
                  o: { a: 0, k: 100 },
                },
              ],
            },
          ],
        },
      ],
    },
  },
  {
    id: 'verified-badge',
    titleFa: 'تیک تایید و پیروزی (Verified Check)',
    titleEn: 'Verified Badge & Checkmark',
    category: 'badge',
    descriptionFa: 'نشان تایید آبی با انیمیشن چرخش ستاره و رسم نرم خط تیک',
    descriptionEn: 'Blue badge with smooth checkmark stroke reveal',
    thumbnailEmoji: '✅',
    data: {
      v: '5.7.4',
      fr: 60,
      ip: 0,
      op: 75,
      w: 512,
      h: 512,
      nm: 'Verified Badge',
      ddd: 0,
      assets: [],
      layers: [
        // Star Badge
        {
          ind: 1,
          ty: 4,
          nm: 'Badge Base',
          ip: 0,
          op: 75,
          st: 0,
          ks: {
            a: { a: 0, k: [0, 0, 0] },
            p: { a: 0, k: [256, 256, 0] },
            s: {
              a: 1,
              k: [
                { t: 0, s: [0, 0, 100], e: [115, 115, 100], i: { x: [0.2, 0.2, 0.2], y: [1, 1, 1] }, o: { x: [0.8, 0.8, 0.8], y: [0, 0, 0] } },
                { t: 25, s: [115, 115, 100], e: [100, 100, 100] },
                { t: 40, s: [100, 100, 100] },
                { t: 75, s: [100, 100, 100] },
              ],
            },
            r: {
              a: 1,
              k: [
                { t: 0, s: [-60], e: [0], i: { x: [0.2], y: [1] }, o: { x: [0.8], y: [0] } },
                { t: 30, s: [0] },
                { t: 75, s: [0] },
              ],
            },
            o: { a: 0, k: 100 },
          },
          shapes: [
            {
              ty: 'gr',
              nm: 'Star 12',
              it: [
                {
                  ty: 'sr',
                  nm: 'Star Shape',
                  sy: 1,
                  pt: { a: 0, k: 8 },
                  p: { a: 0, k: [0, 0] },
                  r: { a: 0, k: 0 },
                  or: { a: 0, k: 170 },
                  os: { a: 0, k: 15 },
                  ir: { a: 0, k: 140 },
                  is: { a: 0, k: 15 },
                },
                {
                  ty: 'fl',
                  nm: 'Telegram Blue',
                  c: { a: 0, k: [0.18, 0.62, 0.95, 1] },
                  o: { a: 0, k: 100 },
                  r: 1,
                },
                {
                  ty: 'tr',
                  p: { a: 0, k: [0, 0] },
                  a: { a: 0, k: [0, 0] },
                  s: { a: 0, k: [100, 100] },
                  r: { a: 0, k: 0 },
                  o: { a: 0, k: 100 },
                },
              ],
            },
          ],
        },
        // White Checkmark
        {
          ind: 2,
          ty: 4,
          nm: 'Checkmark',
          ip: 0,
          op: 75,
          st: 0,
          ks: {
            a: { a: 0, k: [0, 0, 0] },
            p: { a: 0, k: [256, 256, 0] },
            s: {
              a: 1,
              k: [
                { t: 0, s: [0, 0, 100] },
                { t: 20, s: [0, 0, 100], e: [120, 120, 100] },
                { t: 35, s: [120, 120, 100], e: [100, 100, 100] },
                { t: 75, s: [100, 100, 100] },
              ],
            },
            r: { a: 0, k: 0 },
            o: { a: 0, k: 100 },
          },
          shapes: [
            {
              ty: 'gr',
              nm: 'Check',
              it: [
                {
                  ty: 'sh',
                  nm: 'Check Path',
                  ks: {
                    a: 0,
                    k: {
                      i: [[0, 0], [0, 0], [0, 0]],
                      o: [[0, 0], [0, 0], [0, 0]],
                      v: [[-65, 0], [-15, 55], [75, -55]],
                      c: false,
                    },
                  },
                },
                {
                  ty: 'st',
                  nm: 'White Stroke',
                  c: { a: 0, k: [1, 1, 1, 1] },
                  o: { a: 0, k: 100 },
                  w: { a: 0, k: 28 },
                  lc: 2, // round cap
                  lj: 2, // round join
                },
                {
                  ty: 'tr',
                  p: { a: 0, k: [0, 0] },
                  a: { a: 0, k: [0, 0] },
                  s: { a: 0, k: [100, 100] },
                  r: { a: 0, k: 0 },
                  o: { a: 0, k: 100 },
                },
              ],
            },
          ],
        },
      ],
    },
  },
  {
    id: 'crypto-rocket',
    titleFa: 'راکت پرتاب به ماه (To The Moon)',
    titleEn: 'Crypto Rocket Launch',
    category: 'dynamic',
    descriptionFa: 'راکت فضایی در حال شتاب و صعود به همراه شعله رانشگر',
    descriptionEn: 'Space rocket accelerating with glowing exhaust fire',
    thumbnailEmoji: '🚀',
    data: {
      v: '5.7.4',
      fr: 60,
      ip: 0,
      op: 60,
      w: 512,
      h: 512,
      nm: 'Rocket Launch',
      ddd: 0,
      assets: [],
      layers: [
        // Rocket Body
        {
          ind: 1,
          ty: 4,
          nm: 'Rocket Body',
          ip: 0,
          op: 60,
          st: 0,
          ks: {
            a: { a: 0, k: [0, 0, 0] },
            p: {
              a: 1,
              k: [
                { t: 0, s: [256, 265, 0], e: [256, 235, 0] },
                { t: 30, s: [256, 235, 0], e: [256, 265, 0] },
                { t: 60, s: [256, 265, 0] },
              ],
            },
            s: { a: 0, k: [100, 100, 100] },
            r: {
              a: 1,
              k: [
                { t: 0, s: [45], e: [48] },
                { t: 30, s: [48], e: [42] },
                { t: 60, s: [45] },
              ],
            },
            o: { a: 0, k: 100 },
          },
          shapes: [
            {
              ty: 'gr',
              nm: 'Fuselage',
              it: [
                {
                  ty: 'rc',
                  nm: 'Main Cylinder',
                  p: { a: 0, k: [0, 0] },
                  s: { a: 0, k: [90, 170] },
                  r: { a: 0, k: 45 },
                },
                {
                  ty: 'fl',
                  nm: 'White Hull',
                  c: { a: 0, k: [0.94, 0.96, 0.98, 1] },
                  o: { a: 0, k: 100 },
                  r: 1,
                },
                {
                  ty: 'tr',
                  p: { a: 0, k: [0, 0] },
                  a: { a: 0, k: [0, 0] },
                  s: { a: 0, k: [100, 100] },
                  r: { a: 0, k: 0 },
                  o: { a: 0, k: 100 },
                },
              ],
            },
            {
              ty: 'gr',
              nm: 'Window',
              it: [
                {
                  ty: 'el',
                  nm: 'Window Port',
                  p: { a: 0, k: [0, -20] },
                  s: { a: 0, k: [46, 46] },
                },
                {
                  ty: 'fl',
                  nm: 'Glass Cyan',
                  c: { a: 0, k: [0.12, 0.72, 0.96, 1] },
                  o: { a: 0, k: 100 },
                  r: 1,
                },
                {
                  ty: 'st',
                  nm: 'Ring',
                  c: { a: 0, k: [0.4, 0.5, 0.6, 1] },
                  o: { a: 0, k: 100 },
                  w: { a: 0, k: 6 },
                },
                {
                  ty: 'tr',
                  p: { a: 0, k: [0, 0] },
                  a: { a: 0, k: [0, 0] },
                  s: { a: 0, k: [100, 100] },
                  r: { a: 0, k: 0 },
                  o: { a: 0, k: 100 },
                },
              ],
            },
          ],
        },
        // Thruster Fire
        {
          ind: 2,
          ty: 4,
          nm: 'Exhaust Fire',
          ip: 0,
          op: 60,
          st: 0,
          ks: {
            a: { a: 0, k: [0, 0, 0] },
            p: {
              a: 1,
              k: [
                { t: 0, s: [185, 335, 0], e: [165, 355, 0] },
                { t: 30, s: [165, 355, 0], e: [185, 335, 0] },
                { t: 60, s: [185, 335, 0] },
              ],
            },
            s: {
              a: 1,
              k: [
                { t: 0, s: [100, 100, 100], e: [130, 140, 100] },
                { t: 30, s: [130, 140, 100], e: [100, 100, 100] },
                { t: 60, s: [100, 100, 100] },
              ],
            },
            r: { a: 0, k: 45 },
            o: { a: 0, k: 100 },
          },
          shapes: [
            {
              ty: 'gr',
              nm: 'Jet Flame',
              it: [
                {
                  ty: 'el',
                  nm: 'Flame Core',
                  p: { a: 0, k: [0, 0] },
                  s: { a: 0, k: [50, 90] },
                },
                {
                  ty: 'fl',
                  nm: 'Orange Fire',
                  c: { a: 0, k: [1, 0.45, 0.1, 1] },
                  o: { a: 0, k: 100 },
                  r: 1,
                },
                {
                  ty: 'tr',
                  p: { a: 0, k: [0, 0] },
                  a: { a: 0, k: [0, 0] },
                  s: { a: 0, k: [100, 100] },
                  r: { a: 0, k: 0 },
                  o: { a: 0, k: 100 },
                },
              ],
            },
          ],
        },
      ],
    },
  },
  // FLAG TEMPLATES
  {
    id: 'flag-shahbaz-imperial',
    titleFa: 'درفش شاهباز زرین هخامنشی (مطابق تصویر)',
    titleEn: 'Achaemenid Shahbaz Imperial Banner',
    category: 'flags',
    descriptionFa: 'درفش سپری ۵ لبه حماسی با نشان پرنده زرین شاهباز هخامنشی، حاشیه ضخیم و تیرک چوبی با موج باد',
    descriptionEn: 'Majestic 5-tooth gonfalon banner featuring golden Shahbaz falcon emblem and gentle sway',
    thumbnailEmoji: '🦅',
    data: buildAnimatedFlagSticker({
      bannerStyle: 'gonfalon-imperial',
      flagType: 'single',
      colors: ['#B91C1C'],
      borderColor: '#500707',
      emblemSvgOrType: 'shahbaz',
      emblemColor: '#F59E0B',
      hasPole: true,
      poleColor: '#451A03',
      poleFinialColor: '#F59E0B',
    }),
  },
  {
    id: 'flag-faravahar-imperial',
    titleFa: 'درفش باستانی فروهر',
    titleEn: 'Imperial Faravahar Banner',
    category: 'flags',
    descriptionFa: 'درفش سپری سلطنتی زرین با نشان فروهر و موج باد لایه‌باز',
    descriptionEn: 'Royal banner with Faravahar winged emblem and open editable layers',
    thumbnailEmoji: '👑',
    data: buildAnimatedFlagSticker({
      bannerStyle: 'gonfalon-imperial',
      flagType: 'single',
      colors: ['#7F1D1D'],
      borderColor: '#450A0A',
      emblemSvgOrType: 'faravahar',
      emblemColor: '#F59E0B',
      hasPole: true,
      poleColor: '#451A03',
      poleFinialColor: '#F59E0B',
    }),
  },
  {
    id: 'flag-iran-wavy',
    titleFa: 'پرچم متحرک سه رنگ با موج انیمیشنی',
    titleEn: 'Wavy Tricolor Flag (Iran / Italy)',
    category: 'flags',
    descriptionFa: 'پرچم لایه‌باز مواج سه رنگ (سبز، سفید، سرخ) با میله فلزی و کلاهک طلایی قابل شخصی‌سازی',
    descriptionEn: 'Open-layer waving tricolor flag with flagpole and customizable stripes',
    thumbnailEmoji: '🇮🇷',
    data: {
      v: '5.7.4',
      fr: 60,
      ip: 0,
      op: 60,
      w: 512,
      h: 512,
      nm: 'Wavy Flag Sticker',
      ddd: 0,
      assets: [],
      layers: [
        // Pole
        {
          ind: 1,
          ty: 4,
          nm: 'میله پرچم (Flagpole)',
          ip: 0,
          op: 60,
          st: 0,
          ks: {
            a: { a: 0, k: [0, 0, 0] },
            p: { a: 0, k: [134, 260, 0] },
            s: { a: 0, k: [100, 100, 100] },
            r: { a: 0, k: 0 },
            o: { a: 0, k: 100 },
          },
          shapes: [
            {
              ty: 'gr',
              nm: 'Pole Shaft',
              it: [
                {
                  ty: 'rc',
                  nm: 'Pole Base',
                  p: { a: 0, k: [0, 0] },
                  s: { a: 0, k: [12, 340] },
                  r: { a: 0, k: 6 },
                },
                {
                  ty: 'fl',
                  nm: 'Pole Fill',
                  c: { a: 0, k: [0.79, 0.83, 0.88, 1] },
                  o: { a: 0, k: 100 },
                  r: 1,
                },
                {
                  ty: 'tr',
                  p: { a: 0, k: [0, 0] },
                  a: { a: 0, k: [0, 0] },
                  s: { a: 0, k: [100, 100] },
                  r: { a: 0, k: 0 },
                  o: { a: 0, k: 100 },
                },
              ],
            },
          ],
        },
        // Finial
        {
          ind: 2,
          ty: 4,
          nm: 'کلاهک طلایی میله (Finial)',
          ip: 0,
          op: 60,
          st: 0,
          ks: {
            a: { a: 0, k: [0, 0, 0] },
            p: { a: 0, k: [134, 90, 0] },
            s: { a: 0, k: [100, 100, 100] },
            r: { a: 0, k: 0 },
            o: { a: 0, k: 100 },
          },
          shapes: [
            {
              ty: 'gr',
              nm: 'Finial',
              it: [
                {
                  ty: 'el',
                  nm: 'Ball',
                  p: { a: 0, k: [0, 0] },
                  s: { a: 0, k: [26, 26] },
                },
                {
                  ty: 'fl',
                  nm: 'Gold Fill',
                  c: { a: 0, k: [0.96, 0.62, 0.04, 1] },
                  o: { a: 0, k: 100 },
                  r: 1,
                },
                {
                  ty: 'tr',
                  p: { a: 0, k: [0, 0] },
                  a: { a: 0, k: [0, 0] },
                  s: { a: 0, k: [100, 100] },
                  r: { a: 0, k: 0 },
                  o: { a: 0, k: 100 },
                },
              ],
            },
          ],
        },
        // Top Stripe Green
        {
          ind: 3,
          ty: 4,
          nm: 'نوار بالایی (سبز)',
          ip: 0,
          op: 60,
          st: 0,
          ks: {
            a: { a: 0, k: [0, 0, 0] },
            p: { a: 0, k: [0, 0, 0] },
            s: { a: 0, k: [100, 100, 100] },
            r: { a: 0, k: 0 },
            o: { a: 0, k: 100 },
          },
          shapes: [
            {
              ty: 'gr',
              nm: 'Flag Stripe Group',
              it: [
                {
                  ty: 'sh',
                  nm: 'Wave Stripe Path',
                  ks: {
                    a: 1,
                    k: [
                      {
                        t: 0,
                        s: [{ i: [[0, 0], [0, -15], [0, 0], [0, 15]], o: [[0, 15], [0, 0], [0, -15], [0, 0]], v: [[140, 140], [275, 126], [410, 152], [410, 212], [275, 186], [140, 200]], c: true }],
                        e: [{ i: [[0, 0], [0, 15], [0, 0], [0, -15]], o: [[0, -15], [0, 0], [0, 15], [0, 0]], v: [[140, 140], [275, 154], [410, 128], [410, 188], [275, 214], [140, 200]], c: true }],
                        i: { x: [0.4], y: [1] },
                        o: { x: [0.6], y: [0] },
                      },
                      {
                        t: 30,
                        s: [{ i: [[0, 0], [0, 15], [0, 0], [0, -15]], o: [[0, -15], [0, 0], [0, 15], [0, 0]], v: [[140, 140], [275, 154], [410, 128], [410, 188], [275, 214], [140, 200]], c: true }],
                        e: [{ i: [[0, 0], [0, -15], [0, 0], [0, 15]], o: [[0, 15], [0, 0], [0, -15], [0, 0]], v: [[140, 140], [275, 126], [410, 152], [410, 212], [275, 186], [140, 200]], c: true }],
                        i: { x: [0.4], y: [1] },
                        o: { x: [0.6], y: [0] },
                      },
                      {
                        t: 60,
                        s: [{ i: [[0, 0], [0, -15], [0, 0], [0, 15]], o: [[0, 15], [0, 0], [0, -15], [0, 0]], v: [[140, 140], [275, 126], [410, 152], [410, 212], [275, 186], [140, 200]], c: true }],
                      },
                    ],
                  },
                },
                {
                  ty: 'fl',
                  nm: 'Stripe Fill',
                  c: { a: 0, k: [0.13, 0.77, 0.37, 1] }, // #22C55E
                  o: { a: 0, k: 100 },
                  r: 1,
                },
                {
                  ty: 'tr',
                  p: { a: 0, k: [0, 0] },
                  a: { a: 0, k: [0, 0] },
                  s: { a: 0, k: [100, 100] },
                  r: { a: 0, k: 0 },
                  o: { a: 0, k: 100 },
                },
              ],
            },
          ],
        },
        // Mid Stripe White
        {
          ind: 4,
          ty: 4,
          nm: 'نوار میانی (سفید)',
          ip: 0,
          op: 60,
          st: 0,
          ks: {
            a: { a: 0, k: [0, 0, 0] },
            p: { a: 0, k: [0, 0, 0] },
            s: { a: 0, k: [100, 100, 100] },
            r: { a: 0, k: 0 },
            o: { a: 0, k: 100 },
          },
          shapes: [
            {
              ty: 'gr',
              nm: 'Flag Stripe Group',
              it: [
                {
                  ty: 'sh',
                  nm: 'Wave Stripe Path',
                  ks: {
                    a: 1,
                    k: [
                      {
                        t: 0,
                        s: [{ i: [[0, 0], [0, -15], [0, 0], [0, 15]], o: [[0, 15], [0, 0], [0, -15], [0, 0]], v: [[140, 200], [275, 186], [410, 212], [410, 272], [275, 246], [140, 260]], c: true }],
                        e: [{ i: [[0, 0], [0, 15], [0, 0], [0, -15]], o: [[0, -15], [0, 0], [0, 15], [0, 0]], v: [[140, 200], [275, 214], [410, 188], [410, 248], [275, 274], [140, 260]], c: true }],
                        i: { x: [0.4], y: [1] },
                        o: { x: [0.6], y: [0] },
                      },
                      {
                        t: 30,
                        s: [{ i: [[0, 0], [0, 15], [0, 0], [0, -15]], o: [[0, -15], [0, 0], [0, 15], [0, 0]], v: [[140, 200], [275, 214], [410, 188], [410, 248], [275, 274], [140, 260]], c: true }],
                        e: [{ i: [[0, 0], [0, -15], [0, 0], [0, 15]], o: [[0, 15], [0, 0], [0, -15], [0, 0]], v: [[140, 200], [275, 186], [410, 212], [410, 272], [275, 246], [140, 260]], c: true }],
                        i: { x: [0.4], y: [1] },
                        o: { x: [0.6], y: [0] },
                      },
                      {
                        t: 60,
                        s: [{ i: [[0, 0], [0, -15], [0, 0], [0, 15]], o: [[0, 15], [0, 0], [0, -15], [0, 0]], v: [[140, 200], [275, 186], [410, 212], [410, 272], [275, 246], [140, 260]], c: true }],
                      },
                    ],
                  },
                },
                {
                  ty: 'fl',
                  nm: 'Stripe Fill',
                  c: { a: 0, k: [0.98, 0.98, 0.98, 1] }, // #FAFAFA
                  o: { a: 0, k: 100 },
                  r: 1,
                },
                {
                  ty: 'tr',
                  p: { a: 0, k: [0, 0] },
                  a: { a: 0, k: [0, 0] },
                  s: { a: 0, k: [100, 100] },
                  r: { a: 0, k: 0 },
                  o: { a: 0, k: 100 },
                },
              ],
            },
          ],
        },
        // Bot Stripe Red
        {
          ind: 5,
          ty: 4,
          nm: 'نوار پایینی (سرخ)',
          ip: 0,
          op: 60,
          st: 0,
          ks: {
            a: { a: 0, k: [0, 0, 0] },
            p: { a: 0, k: [0, 0, 0] },
            s: { a: 0, k: [100, 100, 100] },
            r: { a: 0, k: 0 },
            o: { a: 0, k: 100 },
          },
          shapes: [
            {
              ty: 'gr',
              nm: 'Flag Stripe Group',
              it: [
                {
                  ty: 'sh',
                  nm: 'Wave Stripe Path',
                  ks: {
                    a: 1,
                    k: [
                      {
                        t: 0,
                        s: [{ i: [[0, 0], [0, -15], [0, 0], [0, 15]], o: [[0, 15], [0, 0], [0, -15], [0, 0]], v: [[140, 260], [275, 246], [410, 272], [410, 332], [275, 306], [140, 320]], c: true }],
                        e: [{ i: [[0, 0], [0, 15], [0, 0], [0, -15]], o: [[0, -15], [0, 0], [0, 15], [0, 0]], v: [[140, 260], [275, 274], [410, 248], [410, 308], [275, 334], [140, 320]], c: true }],
                        i: { x: [0.4], y: [1] },
                        o: { x: [0.6], y: [0] },
                      },
                      {
                        t: 30,
                        s: [{ i: [[0, 0], [0, 15], [0, 0], [0, -15]], o: [[0, -15], [0, 0], [0, 15], [0, 0]], v: [[140, 260], [275, 274], [410, 248], [410, 308], [275, 334], [140, 320]], c: true }],
                        e: [{ i: [[0, 0], [0, -15], [0, 0], [0, 15]], o: [[0, 15], [0, 0], [0, -15], [0, 0]], v: [[140, 260], [275, 246], [410, 272], [410, 332], [275, 306], [140, 320]], c: true }],
                        i: { x: [0.4], y: [1] },
                        o: { x: [0.6], y: [0] },
                      },
                      {
                        t: 60,
                        s: [{ i: [[0, 0], [0, -15], [0, 0], [0, 15]], o: [[0, 15], [0, 0], [0, -15], [0, 0]], v: [[140, 260], [275, 246], [410, 272], [410, 332], [275, 306], [140, 320]], c: true }],
                      },
                    ],
                  },
                },
                {
                  ty: 'fl',
                  nm: 'Stripe Fill',
                  c: { a: 0, k: [0.93, 0.27, 0.27, 1] }, // #EF4444
                  o: { a: 0, k: 100 },
                  r: 1,
                },
                {
                  ty: 'tr',
                  p: { a: 0, k: [0, 0] },
                  a: { a: 0, k: [0, 0] },
                  s: { a: 0, k: [100, 100] },
                  r: { a: 0, k: 0 },
                  o: { a: 0, k: 100 },
                },
              ],
            },
          ],
        },
        // Emblem Sun Center
        {
          ind: 6,
          ty: 4,
          nm: 'نشان طلایی مرکز پرچم',
          ip: 0,
          op: 60,
          st: 0,
          ks: {
            a: { a: 0, k: [0, 0, 0] },
            p: {
              a: 1,
              k: [
                { t: 0, s: [275, 226, 0], e: [275, 234, 0] },
                { t: 30, s: [275, 234, 0], e: [275, 226, 0] },
                { t: 60, s: [275, 226, 0] },
              ],
            },
            s: {
              a: 1,
              k: [
                { t: 0, s: [100, 100, 100], e: [106, 106, 100] },
                { t: 30, s: [106, 106, 100], e: [100, 100, 100] },
                { t: 60, s: [100, 100, 100] },
              ],
            },
            r: {
              a: 1,
              k: [
                { t: 0, s: [-3], e: [3] },
                { t: 30, s: [3], e: [-3] },
                { t: 60, s: [-3] },
              ],
            },
            o: { a: 0, k: 100 },
          },
          shapes: [
            {
              ty: 'gr',
              nm: 'Sun Shape',
              it: [
                {
                  ty: 'sr',
                  nm: 'Star/Sun Rays',
                  sy: 1,
                  pt: { a: 0, k: 12 },
                  p: { a: 0, k: [0, 0] },
                  r: { a: 0, k: 0 },
                  or: { a: 0, k: 22 },
                  os: { a: 0, k: 0 },
                  ir: { a: 0, k: 13 },
                  is: { a: 0, k: 0 },
                },
                {
                  ty: 'fl',
                  nm: 'Sun Fill',
                  c: { a: 0, k: [0.96, 0.62, 0.04, 1] },
                  o: { a: 0, k: 100 },
                  r: 1,
                },
                {
                  ty: 'tr',
                  p: { a: 0, k: [0, 0] },
                  a: { a: 0, k: [0, 0] },
                  s: { a: 0, k: [100, 100] },
                  r: { a: 0, k: 0 },
                  o: { a: 0, k: 100 },
                },
              ],
            },
          ],
        },
      ],
    },
  },
  {
    id: 'flag-single-brand',
    titleFa: 'پرچم سازمانی / برند (تک رنگ با لوگو یا متن)',
    titleEn: 'Brand / Corporate Waving Flag',
    category: 'flags',
    descriptionFa: 'پرچم متحرک تلگرامی ویژه برندها با امکان درج لوگو، وکتور و متن دلخواه',
    descriptionEn: 'Custom brand waving flag with text and logo placement',
    thumbnailEmoji: '🚩',
    data: {
      v: '5.7.4',
      fr: 60,
      ip: 0,
      op: 60,
      w: 512,
      h: 512,
      nm: 'Brand Flag Sticker',
      ddd: 0,
      assets: [],
      layers: [
        // Pole
        {
          ind: 1,
          ty: 4,
          nm: 'میله پرچم (Flagpole)',
          ip: 0,
          op: 60,
          st: 0,
          ks: {
            a: { a: 0, k: [0, 0, 0] },
            p: { a: 0, k: [134, 260, 0] },
            s: { a: 0, k: [100, 100, 100] },
            r: { a: 0, k: 0 },
            o: { a: 0, k: 100 },
          },
          shapes: [
            {
              ty: 'gr',
              nm: 'Pole Shaft',
              it: [
                {
                  ty: 'rc',
                  nm: 'Pole Base',
                  p: { a: 0, k: [0, 0] },
                  s: { a: 0, k: [12, 340] },
                  r: { a: 0, k: 6 },
                },
                {
                  ty: 'fl',
                  nm: 'Pole Fill',
                  c: { a: 0, k: [0.79, 0.83, 0.88, 1] },
                  o: { a: 0, k: 100 },
                  r: 1,
                },
                {
                  ty: 'tr',
                  p: { a: 0, k: [0, 0] },
                  a: { a: 0, k: [0, 0] },
                  s: { a: 0, k: [100, 100] },
                  r: { a: 0, k: 0 },
                  o: { a: 0, k: 100 },
                },
              ],
            },
          ],
        },
        // Finial
        {
          ind: 2,
          ty: 4,
          nm: 'کلاهک طلایی (Finial)',
          ip: 0,
          op: 60,
          st: 0,
          ks: {
            a: { a: 0, k: [0, 0, 0] },
            p: { a: 0, k: [134, 90, 0] },
            s: { a: 0, k: [100, 100, 100] },
            r: { a: 0, k: 0 },
            o: { a: 0, k: 100 },
          },
          shapes: [
            {
              ty: 'gr',
              nm: 'Finial',
              it: [
                {
                  ty: 'el',
                  nm: 'Ball',
                  p: { a: 0, k: [0, 0] },
                  s: { a: 0, k: [26, 26] },
                },
                {
                  ty: 'fl',
                  nm: 'Gold Fill',
                  c: { a: 0, k: [0.96, 0.62, 0.04, 1] },
                  o: { a: 0, k: 100 },
                  r: 1,
                },
                {
                  ty: 'tr',
                  p: { a: 0, k: [0, 0] },
                  a: { a: 0, k: [0, 0] },
                  s: { a: 0, k: [100, 100] },
                  r: { a: 0, k: 0 },
                  o: { a: 0, k: 100 },
                },
              ],
            },
          ],
        },
        // Solid Cloth
        {
          ind: 3,
          ty: 4,
          nm: 'پارچه آبی تلگرام (Flag Cloth)',
          ip: 0,
          op: 60,
          st: 0,
          ks: {
            a: { a: 0, k: [0, 0, 0] },
            p: { a: 0, k: [0, 0, 0] },
            s: { a: 0, k: [100, 100, 100] },
            r: { a: 0, k: 0 },
            o: { a: 0, k: 100 },
          },
          shapes: [
            {
              ty: 'gr',
              nm: 'Flag Stripe Group',
              it: [
                {
                  ty: 'sh',
                  nm: 'Wave Stripe Path',
                  ks: {
                    a: 1,
                    k: [
                      {
                        t: 0,
                        s: [{ i: [[0, 0], [0, -15], [0, 0], [0, 15]], o: [[0, 15], [0, 0], [0, -15], [0, 0]], v: [[140, 140], [275, 126], [410, 152], [410, 332], [275, 306], [140, 320]], c: true }],
                        e: [{ i: [[0, 0], [0, 15], [0, 0], [0, -15]], o: [[0, -15], [0, 0], [0, 15], [0, 0]], v: [[140, 140], [275, 154], [410, 128], [410, 308], [275, 334], [140, 320]], c: true }],
                        i: { x: [0.4], y: [1] },
                        o: { x: [0.6], y: [0] },
                      },
                      {
                        t: 30,
                        s: [{ i: [[0, 0], [0, 15], [0, 0], [0, -15]], o: [[0, -15], [0, 0], [0, 15], [0, 0]], v: [[140, 140], [275, 154], [410, 128], [410, 308], [275, 334], [140, 320]], c: true }],
                        e: [{ i: [[0, 0], [0, -15], [0, 0], [0, 15]], o: [[0, 15], [0, 0], [0, -15], [0, 0]], v: [[140, 140], [275, 126], [410, 152], [410, 332], [275, 306], [140, 320]], c: true }],
                        i: { x: [0.4], y: [1] },
                        o: { x: [0.6], y: [0] },
                      },
                      {
                        t: 60,
                        s: [{ i: [[0, 0], [0, -15], [0, 0], [0, 15]], o: [[0, 15], [0, 0], [0, -15], [0, 0]], v: [[140, 140], [275, 126], [410, 152], [410, 332], [275, 306], [140, 320]], c: true }],
                      },
                    ],
                  },
                },
                {
                  ty: 'fl',
                  nm: 'Cloth Fill',
                  c: { a: 0, k: [0.14, 0.63, 0.87, 1] }, // #24A1DE
                  o: { a: 0, k: 100 },
                  r: 1,
                },
                {
                  ty: 'tr',
                  p: { a: 0, k: [0, 0] },
                  a: { a: 0, k: [0, 0] },
                  s: { a: 0, k: [100, 100] },
                  r: { a: 0, k: 0 },
                  o: { a: 0, k: 100 },
                },
              ],
            },
          ],
        },
        // Text on Flag
        {
          ind: 4,
          ty: 5,
          nm: 'متن روی پرچم: TELEGRAM',
          ip: 0,
          op: 60,
          st: 0,
          ks: {
            a: { a: 0, k: [0, 0, 0] },
            p: {
              a: 1,
              k: [
                { t: 0, s: [275, 238, 0], e: [275, 244, 0] },
                { t: 30, s: [275, 244, 0], e: [275, 238, 0] },
                { t: 60, s: [275, 238, 0] },
              ],
            },
            s: { a: 0, k: [100, 100, 100] },
            r: {
              a: 1,
              k: [
                { t: 0, s: [-3], e: [3] },
                { t: 30, s: [3], e: [-3] },
                { t: 60, s: [-3] },
              ],
            },
            o: { a: 0, k: 100 },
          },
          t: {
            d: {
              k: [
                {
                  s: {
                    s: 30,
                    f: 'Impact, Arial, sans-serif',
                    t: 'TELEGRAM',
                    ca: 0,
                    j: 2,
                    tr: 20,
                    lh: 36,
                    ls: 0,
                    fc: [1, 1, 1],
                    sc: [0.05, 0.35, 0.55],
                    sw: 2,
                    of: true,
                  },
                  t: 0,
                },
              ],
            },
            p: {},
            m: { g: 1, a: { a: 0, k: [0, 0] } },
            a: [],
          },
        },
      ],
    },
  },
  // ADDITIONAL OPEN-LAYER TEMPLATES
  {
    id: 'cyber-badge-coin',
    titleFa: 'مدال / سکه متحرک طلایی ۳ بعدی',
    titleEn: '3D Gold Coin Badge',
    category: 'badge',
    descriptionFa: 'سکه و مدال طلایی با چرخش سه بعدی، ستاره براق و بازتاب نور لایه‌باز',
    descriptionEn: '3D spinning gold coin with sparkling star reflection',
    thumbnailEmoji: '🪙',
    data: {
      v: '5.7.4',
      fr: 60,
      ip: 0,
      op: 60,
      w: 512,
      h: 512,
      nm: 'Gold Coin Badge',
      ddd: 0,
      assets: [],
      layers: [
        // Outer Glow
        {
          ind: 1,
          ty: 4,
          nm: 'هاله نور پشت سکه',
          ip: 0,
          op: 60,
          st: 0,
          ks: {
            a: { a: 0, k: [0, 0, 0] },
            p: { a: 0, k: [256, 256, 0] },
            s: {
              a: 1,
              k: [
                { t: 0, s: [100, 100, 100], e: [120, 120, 100] },
                { t: 30, s: [120, 120, 100], e: [100, 100, 100] },
                { t: 60, s: [100, 100, 100] },
              ],
            },
            r: { a: 0, k: 0 },
            o: { a: 0, k: 60 },
          },
          shapes: [
            {
              ty: 'gr',
              nm: 'Glow',
              it: [
                {
                  ty: 'el',
                  nm: 'Circle',
                  p: { a: 0, k: [0, 0] },
                  s: { a: 0, k: [320, 320] },
                },
                {
                  ty: 'fl',
                  nm: 'Fill',
                  c: { a: 0, k: [0.96, 0.62, 0.04, 0.3] },
                  o: { a: 0, k: 100 },
                  r: 1,
                },
                {
                  ty: 'tr',
                  p: { a: 0, k: [0, 0] },
                  a: { a: 0, k: [0, 0] },
                  s: { a: 0, k: [100, 100] },
                  r: { a: 0, k: 0 },
                  o: { a: 0, k: 100 },
                },
              ],
            },
          ],
        },
        // Coin Base (ScaleX simulates 3D flip)
        {
          ind: 2,
          ty: 4,
          nm: 'بدنه طلایی سکه',
          ip: 0,
          op: 60,
          st: 0,
          ks: {
            a: { a: 0, k: [0, 0, 0] },
            p: { a: 0, k: [256, 256, 0] },
            s: {
              a: 1,
              k: [
                { t: 0, s: [100, 100, 100], e: [5, 100, 100] },
                { t: 15, s: [5, 100, 100], e: [100, 100, 100] },
                { t: 30, s: [100, 100, 100], e: [5, 100, 100] },
                { t: 45, s: [5, 100, 100], e: [100, 100, 100] },
                { t: 60, s: [100, 100, 100] },
              ],
            },
            r: { a: 0, k: 0 },
            o: { a: 0, k: 100 },
          },
          shapes: [
            {
              ty: 'gr',
              nm: 'Coin Rim',
              it: [
                {
                  ty: 'el',
                  nm: 'Outer Rim',
                  p: { a: 0, k: [0, 0] },
                  s: { a: 0, k: [260, 260] },
                },
                {
                  ty: 'fl',
                  nm: 'Gold Base',
                  c: { a: 0, k: [0.96, 0.72, 0.15, 1] }, // Gold #F5B826
                  o: { a: 0, k: 100 },
                  r: 1,
                },
                {
                  ty: 'st',
                  nm: 'Rim Border',
                  c: { a: 0, k: [0.78, 0.52, 0.04, 1] },
                  o: { a: 0, k: 100 },
                  w: { a: 0, k: 12 },
                },
                {
                  ty: 'tr',
                  p: { a: 0, k: [0, 0] },
                  a: { a: 0, k: [0, 0] },
                  s: { a: 0, k: [100, 100] },
                  r: { a: 0, k: 0 },
                  o: { a: 0, k: 100 },
                },
              ],
            },
            {
              ty: 'gr',
              nm: 'Coin Inner Star',
              it: [
                {
                  ty: 'sr',
                  nm: 'Center Star',
                  sy: 1,
                  pt: { a: 0, k: 5 },
                  p: { a: 0, k: [0, 0] },
                  r: { a: 0, k: 0 },
                  or: { a: 0, k: 70 },
                  os: { a: 0, k: 0 },
                  ir: { a: 0, k: 30 },
                  is: { a: 0, k: 0 },
                },
                {
                  ty: 'fl',
                  nm: 'Inner Gold Fill',
                  c: { a: 0, k: [1, 0.9, 0.4, 1] },
                  o: { a: 0, k: 100 },
                  r: 1,
                },
                {
                  ty: 'tr',
                  p: { a: 0, k: [0, 0] },
                  a: { a: 0, k: [0, 0] },
                  s: { a: 0, k: [100, 100] },
                  r: { a: 0, k: 0 },
                  o: { a: 0, k: 100 },
                },
              ],
            },
          ],
        },
      ],
    },
  },
  {
    id: 'comic-chat-bubble',
    titleFa: 'حباب گفتگوی کمیک متحرک (WOW!)',
    titleEn: 'Comic Speech Bubble (WOW!)',
    category: 'reaction',
    descriptionFa: 'حباب پاپ‌آپ کمیک با انیمیشن جهش جذاب و متن لایه‌باز قابل تایپ',
    descriptionEn: 'Comic pop-up speech bubble with customizable bold text',
    thumbnailEmoji: '💬',
    data: {
      v: '5.7.4',
      fr: 60,
      ip: 0,
      op: 60,
      w: 512,
      h: 512,
      nm: 'Comic Bubble Sticker',
      ddd: 0,
      assets: [],
      layers: [
        // Bubble Shadow
        {
          ind: 1,
          ty: 4,
          nm: 'سایه حباب گفتگو',
          ip: 0,
          op: 60,
          st: 0,
          ks: {
            a: { a: 0, k: [0, 0, 0] },
            p: { a: 0, k: [264, 252, 0] },
            s: {
              a: 1,
              k: [
                { t: 0, s: [100, 100, 100], e: [108, 108, 100] },
                { t: 30, s: [108, 108, 100], e: [100, 100, 100] },
                { t: 60, s: [100, 100, 100] },
              ],
            },
            r: { a: 0, k: 0 },
            o: { a: 0, k: 100 },
          },
          shapes: [
            {
              ty: 'gr',
              nm: 'Shadow Base',
              it: [
                {
                  ty: 'rc',
                  nm: 'Box',
                  p: { a: 0, k: [0, 0] },
                  s: { a: 0, k: [360, 240] },
                  r: { a: 0, k: 40 },
                },
                {
                  ty: 'fl',
                  nm: 'Black Shadow',
                  c: { a: 0, k: [0.05, 0.08, 0.12, 1] },
                  o: { a: 0, k: 100 },
                  r: 1,
                },
                {
                  ty: 'tr',
                  p: { a: 0, k: [0, 0] },
                  a: { a: 0, k: [0, 0] },
                  s: { a: 0, k: [100, 100] },
                  r: { a: 0, k: 0 },
                  o: { a: 0, k: 100 },
                },
              ],
            },
          ],
        },
        // Main Pop Bubble
        {
          ind: 2,
          ty: 4,
          nm: 'حباب اصلی (Bubble Base)',
          ip: 0,
          op: 60,
          st: 0,
          ks: {
            a: { a: 0, k: [0, 0, 0] },
            p: { a: 0, k: [256, 244, 0] },
            s: {
              a: 1,
              k: [
                { t: 0, s: [100, 100, 100], e: [108, 108, 100] },
                { t: 30, s: [108, 108, 100], e: [100, 100, 100] },
                { t: 60, s: [100, 100, 100] },
              ],
            },
            r: {
              a: 1,
              k: [
                { t: 0, s: [-2], e: [2] },
                { t: 30, s: [2], e: [-2] },
                { t: 60, s: [-2] },
              ],
            },
            o: { a: 0, k: 100 },
          },
          shapes: [
            {
              ty: 'gr',
              nm: 'Bubble Body',
              it: [
                {
                  ty: 'rc',
                  nm: 'Rounded Rect',
                  p: { a: 0, k: [0, 0] },
                  s: { a: 0, k: [360, 240] },
                  r: { a: 0, k: 40 },
                },
                {
                  ty: 'fl',
                  nm: 'Yellow / Orange Fill',
                  c: { a: 0, k: [1, 0.85, 0.1, 1] }, // #FFD91A
                  o: { a: 0, k: 100 },
                  r: 1,
                },
                {
                  ty: 'st',
                  nm: 'Comic Stroke',
                  c: { a: 0, k: [0, 0, 0, 1] },
                  o: { a: 0, k: 100 },
                  w: { a: 0, k: 10 },
                  lc: 2,
                  lj: 2,
                },
                {
                  ty: 'tr',
                  p: { a: 0, k: [0, 0] },
                  a: { a: 0, k: [0, 0] },
                  s: { a: 0, k: [100, 100] },
                  r: { a: 0, k: 0 },
                  o: { a: 0, k: 100 },
                },
              ],
            },
          ],
        },
        // Bold Text
        {
          ind: 3,
          ty: 5,
          nm: 'متن کمیک: WOW! 🔥',
          ip: 0,
          op: 60,
          st: 0,
          ks: {
            a: { a: 0, k: [0, 0, 0] },
            p: {
              a: 1,
              k: [
                { t: 0, s: [256, 260, 0], e: [256, 260, 0] },
                { t: 30, s: [256, 260, 0], e: [256, 260, 0] },
                { t: 60, s: [256, 260, 0] },
              ],
            },
            s: {
              a: 1,
              k: [
                { t: 0, s: [100, 100, 100], e: [112, 112, 100] },
                { t: 30, s: [112, 112, 100], e: [100, 100, 100] },
                { t: 60, s: [100, 100, 100] },
              ],
            },
            r: {
              a: 1,
              k: [
                { t: 0, s: [-3], e: [3] },
                { t: 30, s: [3], e: [-3] },
                { t: 60, s: [-3] },
              ],
            },
            o: { a: 0, k: 100 },
          },
          t: {
            d: {
              k: [
                {
                  s: {
                    s: 58,
                    f: 'Impact, sans-serif',
                    t: 'WOW! 🔥',
                    ca: 0,
                    j: 2,
                    tr: 0,
                    lh: 68,
                    ls: 0,
                    fc: [0.93, 0.2, 0.2], // Red text
                    sc: [0, 0, 0], // Black outline
                    sw: 4,
                    of: true,
                  },
                  t: 0,
                },
              ],
            },
            p: {},
            m: { g: 1, a: { a: 0, k: [0, 0] } },
            a: [],
          },
        },
      ],
    },
  },
];
