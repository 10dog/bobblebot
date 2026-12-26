// The five car clubs: gritty low-poly Zomboid-inspired models, cosmetic juice, wear, and thumbnails.
// Looks only; never touches the rules.
import { THREE, PAINT, toon, bake, solid, box, drum, fade, snapshot, renderThumb, refine } from './toon.js';

export const CLUBS = {
  beetle: { name: 'Beetle', club: 'Duckpond Beetles', note: 'Slow Sundays, fast corners', c: '#66b5cc', d: '#213f57' },
  hatch: { name: 'Hatch', club: 'Ringroad Hatches', note: 'Loud exhaust, quiet cul-de-sac', c: '#d64536', d: '#591c26' },
  saloon: { name: 'Saloon', club: 'Bypass Saloons', note: 'Minicab pace, league ambition', c: '#e3dfd3', d: '#39424e' },
  van: { name: 'Van', club: 'Tradesmen Utd', note: 'Back by four, love', c: '#e8a838', d: '#73451c' },
  pickup: { name: 'Pickup', club: 'Farm Track FC', note: 'Mud is a team colour', c: '#a8bf65', d: '#2f4c26' },
  fourby: { name: '4x4', club: 'Greenlane 4x4s', note: 'Never seen a motorway', c: '#4d78c9', d: '#1c2d54' },
  estate: { name: 'Estate', club: 'Boot Sale Rovers', note: 'Room for the dog and the cup', c: '#b8629e', d: '#452048' },
};

const PI = Math.PI;
const CREAM = '#e6dec9', TRIM = '#22252b', DARK = '#16181d', TYRE = '#1a1c21', RIM = '#9fa6ad', STEEL = '#565b63';
const GLASS = '#384c5c', WINDSHIELD = '#8da5b3', LAMP = '#f7df99', AMBER = '#d98a2b', RED = '#c43227', CHROME = '#bab5a6', MUD = '#54432e', WOOD = '#7d522c';
const MID = 6.5, REST = 3.0, WHEEL = 2.95, AXLE = 10.6;

// --- Part builders ---
const part = (geo, color, at, rot, scale) => ({ geo, color, at, rot, scale });
const twin = (geo, color, [x, y, z], rot, scale) => [-1, 1].map(s => part(geo, color, [x, y, s * z], rot, scale));

// Extruded side profile [x, y] to width w, tapering inward along Z by ratio k between heights y0..y1.
function side(pts, w, k = 0, y0 = 0, y1 = 1) {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), { depth: w, bevelEnabled: false }).translate(0, 0, -w / 2);
  const p = g.attributes.position;
  if (k) {
    for (let i = 0; i < p.count; i++) {
      const t = Math.min(1, Math.max(0, (p.getY(i) - y0) / (y1 - y0)));
      p.setZ(i, p.getZ(i) * (1 - k * t));
    }
    g.computeVertexNormals();
  }
  return g;
}

// Sloped window pane lying cleanly between two side-view points.
function pane([ax, ay], [bx, by], w, color) {
  const l = Math.hypot(bx - ax, by - ay);
  return part(box(l * .78, .55, w), color, [(ax + bx) / 2, (ay + by) / 2, 0], [0, 0, Math.atan2(by - ay, bx - ax)]);
}

// Tapered greenhouse cabin with windscreen, optional rear glass, and recessed side windows.
function cabin(color, [a, b, c, d], y0, y1, w, k, wins, rear = true) {
  const topW = w * (1 - k);
  const p = [
    part(side([[a, y0], [d, y0], [c, y1], [b, y1]], w, k, y0, y1), color, [0, 0, 0]),
    pane([c, y1], [d, y0], topW - .8, WINDSHIELD),
  ];
  if (rear) p.push(pane([a, y0], [b, y1], topW - 1.2, GLASS));
  for (const [e, f, g, h] of wins) {
    p.push(part(side([[e, y0 + .7], [h, y0 + .7], [g, y1 - 1.2], [f, y1 - 1.2]], w + .35, k, y0, y1), GLASS, [0, 0, 0]));
  }
  return p;
}

const lower = (color, pts, w, k = .04, y0 = 3, y1 = 9) => part(side(pts, w, k, y0, y1), color, [0, 0, 0]);

// Dark recessed wheel wells + underbody chassis + exhaust pipe + subtle road grime.
function underbody(len, halfW, axF = AXLE, axR = -AXLE) {
  const halfL = len / 2;
  return [
    part(box(len - 4, 2.0, halfW * 1.42), DARK, [0, 3.0, 0]),
    ...twin(drum(3.35, 1.9, 12), DARK, [axF, 3.2, halfW - 1.35], [PI / 2, 0, 0]),
    ...twin(drum(3.35, 1.9, 12), DARK, [axR, 3.2, halfW - 1.35], [PI / 2, 0, 0]),
    part(drum(.75, 3.4, 8), '#6b6f75', [-halfL - 1.0, 2.5, 3.6], [0, 0, PI / 2]),
    ...twin(box(6.0, .9, .3), MUD, [1.5, 3.2, halfW + .05]),
    ...twin(box(3.0, 1.4, .3), MUD, [-4.8, 3.5, halfW + .05]),
  ];
}

// Standard headlights, indicators, grille, and taillights for angular cars.
function lights(fx, rx, hy, ty, halfW) {
  return [
    ...twin(box(1.1, 2.1, 2.9), LAMP, [fx, hy, halfW - 2.3]),
    ...twin(box(1.15, 1.1, 1.2), AMBER, [fx - .05, hy - .5, halfW - .7]),
    part(box(.9, 2.0, halfW * 1.15), TRIM, [fx + .05, hy - .1, 0]),
    ...twin(box(.9, 2.1, 2.7), RED, [rx, ty, halfW - 2.1]),
    ...twin(box(.95, .9, 1.0), AMBER, [rx - .05, ty - .6, halfW - .7]),
  ];
}

// Five distinct silhouettes (longer, lower, Zomboid-proportioned; all fit comfortably on the r=17.5 circle).
const MODELS = {
  // Rounded classic fastback Beetle: curved swept dome roof, sleek flared fenders, visible side windows, bug-eye lamps.
  beetle: (c, d) => ({
    axF: 10.2, axR: -10.0, halfW: 7.0, fx: 16.0, rx: -16.0,
    lid: [[6.0, 9.4], [15.2, 6.0], 8.0],
    bumper: CHROME,
    parts: [
      // Swept curved lower + fastback body silhouette
      part(side([
        [-15.4, 3.0], [15.4, 3.0], [15.8, 5.2], [13.6, 7.4], [8.4, 9.0],
        [4.6, 12.6], [1.2, 14.0], [-3.2, 14.0], [-7.4, 12.7], [-11.6, 10.1], [-15.0, 7.4], [-15.8, 5.0],
      ], 12.2, .18, 3.0, 14.0), c, [0, 0, 0]),
      // Windscreen, rear glass, and flush protruding side windows with B-pillar
      pane([4.5, 12.4], [8.3, 9.0], 9.2, WINDSHIELD),
      pane([-11.0, 10.3], [-7.2, 12.6], 8.4, GLASS),
      part(side([[-6.8, 9.2], [-2.1, 9.2], [-2.1, 13.0], [-6.2, 11.9]], 12.7, .18, 3.0, 14.0), GLASS, [0, 0, 0]),
      part(side([[-0.9, 9.2], [4.5, 9.2], [1.4, 13.1], [-0.9, 13.1]], 12.7, .18, 3.0, 14.0), GLASS, [0, 0, 0]),
      // Sleek Beetle fenders hugging the smaller wheels
      ...twin(side([[5.6, 3.0], [15.2, 3.0], [15.4, 5.6], [13.0, 7.5], [9.2, 7.6], [6.2, 5.6]], 1.8), d, [0, 0, 6.0]),
      ...twin(side([[-15.2, 3.0], [-5.4, 3.0], [-6.0, 5.7], [-9.2, 7.7], [-13.0, 7.4], [-15.2, 5.4]], 1.8), d, [0, 0, 6.0]),
      // Running boards between fenders
      ...twin(box(11.0, .85, 1.8), TRIM, [0, 3.2, 6.1]),
      // Chrome side trim strip & rear engine vent louvers
      ...twin(box(19.6, .4, .3), CHROME, [-.2, 7.4, 6.2]),
      ...[-11.0, -12.1, -13.2].map(x => part(box(.5, .35, 5.8), TRIM, [x, 10.3 - (-11.0 - x) * .62, 0], [0, 0, .58])),
      // Classic round bug-eye headlights + teardrop taillights
      ...twin(drum(1.4, 1.5, 10), LAMP, [14.8, 7.1, 5.0], [0, 0, PI / 2]),
      ...twin(drum(1.6, 1.0, 10), CHROME, [14.3, 7.1, 5.0], [0, 0, PI / 2]),
      ...twin(box(1.1, 2.0, 1.5), RED, [-15.1, 6.5, 5.4]),
      // Twin tailpipes + underbody
      part(drum(.65, 3.0, 8), '#7a7e85', [-16.4, 2.5, -3.0], [0, 0, PI / 2]),
      ...underbody(30.5, 7.0, 10.2, -10.0),
    ],
  }),

  // Crisp 80s boxy hot-hatch: wedged front nose, flat low roof, steep rear hatch, black roof spoiler & side rub-strip.
  hatch: (c, d) => ({
    axF: 10.4, axR: -10.2, halfW: 7.2, fx: 16.4, rx: -16.4,
    lid: [[6.8, 8.9], [16.0, 7.5], 11.8, [2.2, 1.1]],
    bumper: TRIM,
    parts: [
      lower(c, [[-16.0, 3.2], [16.0, 3.2], [16.4, 7.5], [6.6, 9.0], [-16.2, 9.2]], 14.4),
      ...cabin(c, [-15.8, -12.6, 1.8, 6.8], 8.9, 14.6, 13.8, .15, [[-11.8, -10.4, -4.6, -4.6], [-3.4, -3.4, .8, 4.8]]),
      // Lower black trim skirt + racing pinstripe
      part(box(31.8, 1.5, 14.7), TRIM, [0, 4.7, 0]),
      part(box(31.8, .55, 14.8), CREAM, [0, 6.2, 0]),
      // Roof spoiler + twin subtle offset stripes
      part(box(2.8, 1.0, 12.2), TRIM, [-13.4, 14.9, 0]),
      part(box(14.2, .35, 2.2), CREAM, [-5.4, 14.65, 2.4]),
      part(box(14.2, .35, 1.1), d, [-5.4, 14.65, .3]),
      ...lights(16.1, -16.1, 6.6, 7.4, 7.2),
      ...underbody(32, 7.2, 10.4, -10.2),
    ],
  }),

  // Tall flat-nosed panel van: short stubby hood, high boxy cargo body, livery band, rear doors, metal roof rack + ladder.
  van: (c, d) => ({
    axF: 11.0, axR: -10.6, halfW: 7.4, fx: 17.2, rx: -17.2,
    lid: [[12.6, 9.4], [17.0, 8.2], 11.8],
    bumper: TRIM,
    parts: [
      // Tall cargo box
      part(side([[-17.0, 3.4], [7.2, 3.4], [7.2, 17.6], [-17.0, 17.6]], 14.8, .05, 3.4, 17.6), c, [0, 0, 0]),
      // Short front nose + upright cab
      lower(c, [[6.4, 3.2], [16.8, 3.2], [17.2, 8.2], [12.6, 9.6], [6.4, 9.6]], 14.6, .03),
      ...cabin(c, [6.2, 6.2, 9.6, 12.8], 9.4, 16.9, 14.2, .07, [[7.8, 7.8, 9.2, 11.4]], false),
      // Side livery band + dark sill
      part(box(24.4, 2.6, 15.05), d, [-4.9, 5.4, 0]),
      part(box(24.4, .55, 15.1), CREAM, [-4.9, 7.1, 0]),
      // Rear double-door seam + small high rear windows
      part(box(.3, 12.4, .4), TRIM, [-17.05, 10.2, 0]),
      ...twin(box(.5, 3.6, 4.4), GLASS, [-17.0, 13.6, 3.3]),
      // Roof rack bars + wooden ladder on one side
      ...[-13.5, -5.5, 2.5].map(x => part(box(.9, .8, 12.4), TRIM, [x, 18.1, 0])),
      ...[.8, 4.6].map(z => part(box(20.5, .8, .85), WOOD, [-5.5, 18.8, z])),
      ...[-14, -10.5, -7, -3.5, 0, 3.5].map(x => part(box(.75, .55, 3.8), WOOD, [x, 18.8, 2.7])),
      ...lights(17.0, -17.0, 6.8, 6.8, 7.4),
      ...underbody(34, 7.4, 11.0, -10.6),
    ],
  }),

  // Rugged utility pickup: long flat hood, upright short single cab, deep open flatbed with dark floor, rollbar, cargo.
  pickup: (c, d) => ({
    axF: 11.4, axR: -10.6, halfW: 7.3, fx: 17.8, rx: -17.8,
    lid: [[9.4, 9.6], [17.4, 8.6], 12.2],
    bumper: CHROME,
    parts: [
      // Lower body with cutout flatbed
      lower(c, [[-17.4, 3.6], [17.4, 3.6], [17.8, 8.6], [9.4, 9.8], [-1.8, 9.8], [-1.8, 6.4], [-17.4, 6.4]], 14.6),
      // Short upright single cab
      ...cabin(c, [-1.8, -1.4, 5.4, 9.4], 9.6, 16.4, 13.8, .12, [[-.4, -.2, 4.4, 7.4]]),
      // Deep open flatbed walls + tailgate + dark bed floor
      ...twin(box(15.6, 3.6, 1.3), c, [-9.6, 8.0, 6.65]),
      part(box(1.3, 3.6, 14.6), d, [-16.9, 8.0, 0]),
      part(box(15.2, .45, 12.2), '#33302b', [-9.4, 6.4, 0]),
      // Bed ribs + toolbox behind cab + rollbar
      ...[-13.5, -9.5, -5.5].map(x => part(box(2.2, .5, 11.8), '#262420', [x, 6.65, 0])),
      part(box(3.8, 2.8, 11.4), '#4c5157', [-4.2, 7.9, 0]),
      ...twin(box(1.1, 7.6, 1.1), TRIM, [-2.6, 13.2, 5.6]),
      part(box(1.2, 1.2, 12.4), TRIM, [-2.6, 16.8, 0]),
      // Side accent stripe
      ...twin(box(34.4, .9, .35), CREAM, [0, 7.0, 7.35]),
      ...lights(17.5, -17.5, 7.2, 7.4, 7.3),
      ...underbody(35, 7.3, 11.4, -10.6),
    ],
  }),

  // Classic 80s boxy 4-door saloon: long bonnet, crisp mid cabin, flat rear boot with lip and pinstripe.
  saloon: (c, d) => ({
    axF: 10.8, axR: -10.6, halfW: 7.2, fx: 17.2, rx: -17.2,
    lid: [[6.8, 8.8], [16.8, 7.6], 11.8],
    bumper: CHROME,
    parts: [
      lower(c, [[-16.8, 3.2], [16.8, 3.2], [17.2, 7.6], [6.6, 8.9], [-9.2, 8.9], [-17.0, 8.4]], 14.4),
      ...cabin(c, [-9.2, -6.4, 2.2, 6.8], 8.8, 14.3, 13.6, .14, [[-7.0, -5.8, -1.8, -1.8], [-.7, -.7, 1.4, 5.2]]),
      // Dark rub strip + team-dark pinstripe + subtle boot lip
      part(box(33.4, 1.0, 14.7), TRIM, [0, 5.6, 0]),
      part(box(33.4, .5, 14.75), d, [0, 6.7, 0]),
      part(box(1.5, .75, 13.2), d, [-16.1, 8.95, 0]),
      part(box(8.8, .3, 2.0), d, [-2.0, 14.35, 0]),
      ...lights(16.9, -16.9, 6.5, 6.9, 7.2),
      ...underbody(34, 7.2, 10.8, -10.6),
    ],
  }),

  // Boxy classic 4x4 off-roader: high stance, chunky wheel arches, cream roof cap, bullbar, centered rear spare tyre.
  fourby: (c, d) => ({
    axF: 10.6, axR: -9.8, halfW: 7.3, fx: 16.4, rx: -15.6,
    lid: [[5.4, 9.8], [15.6, 9.0], 11.6],
    bumper: TRIM,
    parts: [
      lower(c, [[-15.2, 4.0], [15.6, 4.0], [16.0, 9.0], [5.2, 9.9], [-15.2, 9.9]], 14.6, .03, 4.0, 9.9),
      ...cabin(c, [-14.8, -13.6, 2.2, 5.4], 9.8, 16.8, 14.0, .09, [[-13.0, -12.4, -7.2, -7.2], [-6.0, -6.0, 1.4, 4.2]]),
      // Classic cream roof cap + slim roof rack rails
      part(box(16.2, .7, 12.9), CREAM, [-5.6, 17.0, 0]),
      ...twin(box(14.8, .65, .65), TRIM, [-5.8, 17.6, 5.2]),
      // Chunky black wheel arch flares + lower sill
      ...twin(box(7.8, 2.6, 1.2), TRIM, [10.6, 5.0, 7.05]),
      ...twin(box(7.8, 2.6, 1.2), TRIM, [-9.8, 5.0, 7.05]),
      part(box(30.6, 1.3, 14.85), d, [.2, 5.2, 0]),
      // Front bullbar + round off-road lamps
      ...twin(box(1.1, 4.4, .9), TRIM, [16.7, 6.6, 4.4]),
      part(box(1.0, .9, 9.8), TRIM, [16.7, 8.2, 0]),
      ...twin(drum(1.3, 1.2, 10), LAMP, [15.8, 7.5, 5.2], [0, 0, PI / 2]),
      ...twin(box(.9, 2.2, 2.2), RED, [-15.2, 7.4, 5.3]),
      // Centered rear-mounted spare tyre with metallic hub
      part(drum(3.4, 2.2, 14), TYRE, [-16.3, 9.4, 0], [0, 0, PI / 2]),
      part(drum(1.8, 2.4, 10), RIM, [-16.3, 9.4, 0], [0, 0, PI / 2]),
      part(drum(.7, 2.5, 8), TRIM, [-16.3, 9.4, 0], [0, 0, PI / 2]),
      ...underbody(31, 7.3, 10.6, -9.8),
    ],
  }),

  // Longest, lowest sleek 80s estate wagon: long bonnet, stretched 3-window greenhouse, woodgrain side panels, roof rails.
  estate: (c, d) => ({
    axF: 11.6, axR: -11.2, halfW: 7.2, fx: 18.2, rx: -18.2,
    lid: [[8.2, 8.6], [17.8, 7.4], 12.0],
    bumper: CHROME,
    parts: [
      lower(c, [[-17.8, 3.1], [17.8, 3.1], [18.2, 7.4], [8.0, 8.8], [-18.0, 8.8]], 14.4),
      ...cabin(c, [-17.4, -15.6, 3.0, 8.2], 8.6, 14.1, 13.8, .13, [[-15.2, -14.2, -9.2, -9.2], [-8.0, -8.0, -2.6, -2.6], [-1.4, -1.4, 2.0, 6.0]]),
      // Classic woodgrain side panels + cream trim
      ...twin(box(29.0, 2.8, .35), WOOD, [-1.4, 6.0, 7.25]),
      ...twin(box(29.6, .55, .4), CREAM, [-1.4, 7.6, 7.28]),
      // Slim chrome roof rails + subtle roof stripe
      ...twin(box(17.5, .75, .75), TRIM, [-6.4, 14.6, 4.8]),
      part(box(18.0, .3, 1.6), d, [-6.4, 14.15, 0]),
      ...lights(17.9, -17.9, 6.3, 6.8, 7.2),
      ...underbody(36, 7.2, 11.6, -11.2),
    ],
  }),
};

// Realistic low-poly wheels: dark rubber tread, recessed sidewall, metallic rim, and dark hub lug ring.
const CAP = [part(drum(1.6, .6, 12), RIM, [0, 0, 0]), part(drum(.65, .7, 8), TRIM, [0, 0, 0])];
const wheel = capped => bake([
  part(drum(WHEEL, 2.5, 14), TYRE, [0, 0, 0], [PI / 2, 0, 0]),
  part(drum(WHEEL * .74, 2.68, 14), DARK, [0, 0, 0], [PI / 2, 0, 0]),
  ...(capped
    ? [
        part(drum(WHEEL * .55, 2.8, 12), RIM, [0, 0, 0], [PI / 2, 0, 0]),
        part(drum(WHEEL * .24, 2.9, 8), TRIM, [0, 0, 0], [PI / 2, 0, 0]),
        part(box(WHEEL * .88, .45, 2.86), STEEL, [0, 0, 0]),
      ]
    : [
        part(drum(WHEEL * .48, 2.76, 10), STEEL, [0, 0, 0], [PI / 2, 0, 0]),
        part(drum(WHEEL * .2, 2.86, 8), DARK, [0, 0, 0], [PI / 2, 0, 0]),
      ]),
]);

let shared = null;
const cache = {};
const common = () => shared ??= {
  wheel: wheel(true),
  bare: wheel(false),
  cap: bake(CAP),
  puff: new THREE.IcosahedronGeometry(1, 1),
  smoke: toon('#8e8c84', { transparent: true, opacity: .78 }),
};

const shapes = (kind, c, d) => cache[kind + c + d] ??= (() => {
  const spec = MODELS[kind](c, d);
  const { parts, lid: [[x, y], [fx, fy], w, stripes], bumper = CHROME } = spec;
  const l = Math.hypot(fx - x, fy - y);
  const lid = [
    part(box(l, .65, w), c, [l / 2, .2, 0]),
    ...(stripes ? [part(box(l, .3, stripes[0]), CREAM, [l / 2, .45, 2.4]), part(box(l, .3, stripes[1]), d, [l / 2, .45, .3])] : []),
  ];
  const bw = spec.halfW * 1.92;
  const bump = [
    part(box(1.5, 1.8, bw), bumper, [0, 0, bw / 2]),
    part(box(1.7, .7, 3.4), bumper === TRIM ? CREAM : TRIM, [0, 0, bw / 2]),
  ];
  return {
    body: bake(parts),
    lid: bake(lid),
    at: [x, y],
    slope: Math.atan2(fy - y, fx - x),
    bumper: bake(bump),
    bw,
    axF: spec.axF,
    axR: spec.axR,
    halfW: spec.halfW,
    fx: spec.fx,
    rx: spec.rx,
  };
})();

// Built facing +X, wheels on y = 0, centred on the origin, with a thin crisp silhouette edge on the main shell only.
export function makeCar(kind, color, dark) {
  const g = new THREE.Group(), pivot = new THREE.Group(), body = new THREE.Group(), G = shapes(kind, color, dark), K = common();
  pivot.position.y = MID; body.position.y = REST - MID; g.add(pivot); pivot.add(body);
  const add = (geo, t, x, y, z) => { const m = solid(geo, PAINT, t); m.position.set(x, y - REST, z); body.add(m); return m; };
  const shell = add(G.body, .42, 0, 0, 0);
  const front = add(G.bumper, 0, G.fx, 4.1, -G.bw / 2);
  const rear = add(G.bumper, 0, G.rx, 4.1, -G.bw / 2);
  const lid = add(G.lid, 0, ...G.at, 0); lid.rotation.z = G.slope;
  const wz = G.halfW - .45;
  const wheels = [G.axR, G.axF].flatMap(x => [-wz, wz].map(z => {
    const m = solid(K.wheel, PAINT, 0);
    m.rotation.order = 'YXZ';
    m.position.set(x, WHEEL - MID, z);
    pivot.add(m);
    return m;
  }));
  pivot.scale.setScalar(1.07);
  g.userData = { shapes: G, shell, sq: 0, sv: 0, sx: 0, sz: 0, steer: 0, kind, pivot, body, front, rear, lid, wheels, slope: G.slope, bumper: G.bumper, wear: 0, t: Math.random() * 20, rpm: .82 + Math.random() * .36, tum: 0, phase: '', burst: 0, since: 9, next: 1.2 + Math.random() * 3.5, wasPow: 0, puffs: [], drops: [] };
  return g;
}

const M = new THREE.Matrix4(), MAX_PUFFS = 5;
function puff(g, yaw, size, kick) {
  const u = g.userData; let p = u.puffs.find(p => p.t >= p.life); if (!g.parent || !g.visible) return;
  if (!p) { if (u.puffs.length >= MAX_PUFFS) return; const K = common(); p = { m: solid(K.puff, K.smoke, 0) }; p.m.castShadow = false; u.puffs.push(p); }
  g.updateMatrix(); p.m.position.set(u.shapes.rx - 1.5, 3.0, 3.8).applyMatrix4(g.matrix);
  const a = yaw + (Math.random() - .5) * .6;
  Object.assign(p, { t: 0, life: .6 + Math.random() * .3, size: size * g.scale.x, x: -Math.cos(a) * kick, z: -Math.sin(a) * kick });
  p.m.scale.setScalar(.01); p.m.visible = true; if (p.m.parent !== g.parent) g.parent.add(p.m);
}
function drift(u, dt) {
  for (const p of u.puffs) {
    if (p.t >= p.life) continue;
    p.t += dt; const k = p.t / p.life;
    if (k >= 1) { p.m.visible = false; p.m.removeFromParent(); continue; }
    p.m.position.x += p.x * dt; p.m.position.z += p.z * dt; p.m.position.y += 10 * dt;
    p.m.scale.setScalar(p.size * (k < .3 ? .35 + k / .3 * .65 : Math.max(.05, 1 - (k - .3) * 1.2)));
  }
}

function shed(g, from, geo, way) {
  const p = g.parent; if (!p || !g.visible) return;
  const m = solid(geo, PAINT.clone(), 0), yaw = g.rotation.y, v = 22 + Math.random() * 14; m.material.transparent = true;
  from.updateWorldMatrix(true, false); m.position.setFromMatrixPosition(M.copy(p.matrixWorld).invert().multiply(from.matrixWorld)); m.scale.copy(g.scale); m.rotation.set(0, yaw, 0, 'YXZ'); p.add(m);
  g.userData.drops.push({ m, t: 0, x: Math.cos(yaw) * way * v, z: -Math.sin(yaw) * way * v, up: 55, spin: Math.random() < .5 ? -5 : 5 });
}
function settle(u, dt) {
  for (let i = u.drops.length; i--;) {
    const d = u.drops[i], m = d.m, floor = 1.2 * m.scale.y; d.t += dt; d.up -= 260 * dt; m.position.y += d.up * dt;
    if (m.position.y > floor) { m.position.x += d.x * dt; m.position.z += d.z * dt; m.rotation.y += d.spin * dt; m.rotation.x = Math.sin(d.t * 12) * .5; }
    else { m.position.y = floor; m.rotation.x = 0; d.up = d.up < -45 ? -d.up * .3 : 0; }
    if (d.t > 1.2) { m.material.opacity = Math.max(0, 1 - (d.t - 1.2) / .9); m.castShadow = false; if (m.children[0]) m.children[0].visible = false; }
    if (d.t > 2.1) { m.removeFromParent(); m.material.dispose(); u.drops.splice(i, 1); }
  }
}

export function updateCar(g, s, dt) {
  const u = g.userData, { pivot, body } = u, k = s.big ? .7 : 1, go = Math.min(1, s.speed / 250), parked = s.speed < 15 && !s.air; u.t += dt;
  const lf = s.lean * Math.cos(s.prec - s.yaw), lr = s.lean * Math.sin(s.prec - s.yaw), tf = s.tilt * Math.cos(s.way - s.yaw), tr = s.tilt * Math.sin(s.way - s.yaw);
  if (s.tum) u.tum = s.tum; else if (u.tum) { u.tum = Math.atan2(Math.sin(u.tum), Math.cos(u.tum)) * Math.exp(-dt * 16); if (Math.abs(u.tum) < .01) u.tum = 0; }
  const rx = lr * .7, rz = -lf * .7 - u.tum, sit = s.tum ? 0 : Math.abs(Math.sin(rz)) * 10 + (1 - Math.cos(rz)) * 6 + Math.abs(Math.sin(rx)) * 7;
  pivot.rotation.set(rx, 0, rz); pivot.position.y = MID + sit;
  for (let n = 3, h = Math.min(dt, .05) / 3; n--;) { u.sv += (-560 * u.sq - 13 * u.sv) * h; u.sq += u.sv * h; }
  pivot.scale.set(1.07 * (1 - u.sq * u.sx), 1.07 * (1 + u.sq * .55), 1.07 * (1 - u.sq * u.sz));

  // Engine idle rumble (varied per car) and stronger rev + wheelspin during launch countdown.
  const pow = s.power || 0, revving = s.phase === 'show' && pow > .04;
  const rev = s.calm || s.air ? 0 : (revving ? .32 + pow * .48 : parked ? .14 + pow * .24 : .26 * go) * k;
  const beat = u.t * (30 * u.rpm + (revving ? 24 : 14) * pow);
  const hum = (Math.sin(beat) * .65 + Math.sin(beat * 1.63) * .35) * rev;
  u.steer += ((s.steer || 0) - u.steer) * Math.min(1, dt * 14);
  body.position.set(s.arm * 2.2, REST - MID + hum, 0);
  body.rotation.set(lr * .3 + tr + (s.roll || 0) * .22 + Math.sin(beat * .77) * rev * .045, 0, -(lf * .3 + tf));
  const spin = revving && !s.calm ? pow * 20 * dt : Math.min(s.speed / WHEEL, 26) * dt * (s.fwd ?? 1);
  u.wheels.forEach((w, i) => { w.rotation.z = (w.rotation.z - spin) % (2 * PI); if (i >= 2) w.rotation.y = -u.steer; });

  const w = u.wear, rattle = s.calm ? 0 : Math.sin(u.t * 33 * u.rpm) * .05 * go, f = w < .15 ? 0 : w < .4 ? .55 : 1, b = w < .4 ? 0 : w < .7 ? .4 : 1;
  u.front.rotation.set(f * (.18 + rattle), f * .16, 0); u.rear.rotation.set(b * (.2 + rattle), -b * .16, 0); u.lid.rotation.z = u.slope + (w < .4 ? 0 : (w < .7 ? .16 : .36) + rattle);

  // Exhaust: launch burst, rev puff on countdown or pulling an aim, and occasional idle cough while parked.
  if (s.phase !== u.phase) { if (s.phase === 'play') { u.burst = 3; u.since = 0; } if (s.phase === 'show' && pow > .04 && !s.calm) puff(g, s.yaw, 2.8 + pow * .8, 22); u.phase = s.phase; }
  u.since += dt; if (u.since > .4) u.burst = 0;
  if (!s.calm) {
    if (u.burst && s.speed > 200 && u.since > (3 - u.burst) * .06) { u.burst--; puff(g, s.yaw, 3.6, 36); }
    if (parked && pow > .15 && u.wasPow <= .15) puff(g, s.yaw, 2.6, 15);
    if (parked && (u.next -= dt * (1 + pow * 1.2 + (revving ? 2.5 : 0))) < 0) { u.next = 2.8 + Math.random() * 4.4; puff(g, s.yaw, 2.1 + pow * .9, 9 + pow * 10); }
  }
  u.wasPow = pow;
  drift(u, dt); settle(u, dt);

  const o = s.ghost ? .45 : 1; if ((u.fade ?? 1) !== o) { fade(g, o); g.traverse(m => { if (m.userData.ink) m.visible = o === 1; }); }
}

export function damageCar(g, level) {
  const u = g?.userData, was = u?.wear; if (!u?.body || !(level > was)) return; u.wear = level; const past = v => was < v && level >= v;
  if (past(.55)) { shed(g, u.front, u.bumper, 1); u.front.visible = false; }
  if (past(.85)) { shed(g, u.rear, u.bumper, -1); u.rear.visible = false; const w = u.wheels[3]; shed(g, w, common().cap, 1); w.geometry = common().bare; }
}

const ROUGH = new THREE.Color('#5b574f'), DENT = 9, DEEPEST = 4.6;
export function dentCar(g, x, z, hit) {
  const u = g?.userData, l = Math.hypot(x, z); if (!u?.shell || !l) return; const nx = x / l, nz = z / l; u.sx = Math.abs(nx); u.sz = Math.abs(nz); u.sv = Math.min(7, u.sv + hit / 110);
  const deep = Math.min(3.6, (hit - 170) / 130); if (deep < .3) return;
  if (!u.own) { u.own = (u.shapes.fine ??= refine(u.shapes.body, 4.5)).clone(); u.base = u.own.attributes.position.array.slice(); u.shell.geometry = u.own; if (u.shell.children[0]) u.shell.children[0].geometry = u.own; }
  const P = u.own.attributes.position.array, N = u.own.attributes.normal.array, C = u.own.attributes.color.array, B = u.base, far = Math.min(16 / Math.max(.01, Math.abs(nx)), 7.4 / Math.max(.01, Math.abs(nz))), cx = nx * far, cz = nz * far;
  for (let i = 0; i < P.length; i += 9) { let hurt = false;
    for (let j = i; j < i + 9; j += 3) { const d = Math.hypot(B[j] - cx, (B[j + 1] - 7.5) * .75, B[j + 2] - cz); if (d >= DENT) continue; const q = Math.sin(B[j] * 1.9 + B[j + 1] * 2.7 + B[j + 2] * 1.3) * .5 + .5, k = (1 - d / DENT) * deep * (.55 + q * .9); if (k < .1) continue; hurt = true;
      let mx = P[j] - nx * k - B[j], my = P[j + 1] - k * .3 - B[j + 1], mz = P[j + 2] - nz * k - B[j + 2]; const m = Math.max(1, Math.hypot(mx, my, mz) / DEEPEST); P[j] = B[j] + mx / m; P[j + 1] = Math.max(1.5, B[j + 1] + my / m); P[j + 2] = B[j + 2] + mz / m;
      const f = Math.min(.55, k * .16 * (q > .45 ? 1 : .3)); C[j] += (ROUGH.r - C[j]) * f; C[j + 1] += (ROUGH.g - C[j + 1]) * f; C[j + 2] += (ROUGH.b - C[j + 2]) * f; }
    if (hurt) { const ax = P[i + 3] - P[i], ay = P[i + 4] - P[i + 1], az = P[i + 5] - P[i + 2], bx = P[i + 6] - P[i], by = P[i + 7] - P[i + 1], bz = P[i + 8] - P[i + 2], n = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx], k = Math.hypot(...n); if (k > .001) for (let j = 0; j < 9; j++) N[i + j] = n[j % 3] / k; } }
  for (const k of ['position', 'normal', 'color']) u.own.attributes[k].needsUpdate = true;
}

const thumbs = {};
export const carThumb = (kind, color, dark) => thumbs[kind + color + dark] ??= snapshot(makeCar(kind, color, dark), 160, 110, 42);
export function makeIdlePreview(kind, color, dark) {
  const root = new THREE.Group(), car = makeCar(kind, color, dark);
  root.add(car);
  return {
    tick(canvas, dt, calm) {
      updateCar(car, { speed: 0, power: .15, lean: 0, prec: 0, tilt: 0, way: 0, arm: 0, yaw: 0, air: false, big: false, ghost: false, phase: 'lobby', calm }, dt);
      renderThumb(root, canvas, 160, 110, 42);
    },
  };
}
