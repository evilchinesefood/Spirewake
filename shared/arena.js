import {reactorLayout} from './reactor.js';

// Each row describes one slice of the asteroid: Z, outer edge, central gap, height.
const profile = [
  [0, 14.7, 5.4, 3.8],
  [5, 14.5, 5.3, 3.4],
  [13, 13.2, 3.2, 1.65],
  [20, 13.8, 0, 0.6],
  [26, 16, 0, 0],
  [34, 17.8, 0, 0],
  [42, 17, 0, 0],
  [51, 14.8, 0, 0],
  [55, 11.5, 0, 0],
  [58, 5.5, 0, 0],
];

const sections = [
  ...profile.slice(1).reverse().map(([z, outer, gap, y]) => [-z, outer, gap, y]),
  ...profile,
];
export const terrainStrips = [-1, 1].map(side => sections.map(([z, outer, gap, y]) => ({
  z, y, left: side < 0 ? -outer : gap, right: side < 0 ? -gap : outer,
})));

export const stands = [{x: 0, y: 0, z: 48}, {x: 0, y: 0, z: -48}];
export const pads = [{x: -5, y: 0, z: 46}, {x: 5, y: 0, z: -46}];
export const perchY = 9;

export const baseWalls = [1, -1].flatMap(sign => {
  const block = (x0, x1, y0, y1, near, far) => ({
    x0, x1, y0, y1, z0: Math.min(sign * near, sign * far), z1: Math.max(sign * near, sign * far),
  });
  return [
    block(-8, -7.2, 0, 8.3, 38, 52),
    block(7.2, 8, 0, 8.3, 38, 52),
    block(-7.2, 7.2, 0, 8.3, 51.2, 52),
    block(-7.2, -4, 0, 8.3, 38, 39),
    block(4, 7.2, 0, 8.3, 38, 39),
    block(-4, 4, 5.5, 8.3, 38, 39),
    block(-8.5, 8.5, 8.3, perchY, 37.7, 52.4),
  ];
});

// Each platform owns its collider, grapple beacon and landing surface.
export const platforms = [];
export const supplies = [];
function deck(x, y, z, width, depth, kind, pillar = false) {
  platforms.push({x, y, z, x0:x-width/2, x1:x+width/2, y0:pillar ? -4 : y-.62, y1:y,
    z0:z-depth/2, z1:z+depth/2, pillar});
  if (kind) supplies.push({x,y,z,kind});
}
for (const side of [-1, 1]) {
  for (const end of [-1, 1]) {
    deck(side*14, 4.6, end*25, 5.4, 7, 'health', true);
    deck(side*12, 8.2, end*15, 5.6, 5, 'sniper');
    supplies.push({x:side*8.7, y:0, z:end*28, kind:'rocket'});
    supplies.push({x:side*8.7, y:profileAt(8).height, z:end*8, kind:'health'});
  }
  deck(side*17, 7, 0, 6, 10, 'rocket', true);
  deck(0, 6.1, side*14, 5, 6, 'health');
  supplies.push({x:0,y:perchY,z:side*41,kind:'sniper'});
}
deck(0,10,0,9,8,'sniper');
export const walls = [...baseWalls,...platforms];
export const anchors = [...platforms, ...stands.map(s=>({...s,y:perchY,z:s.z*.85}))].map(
  ({x,y,z})=>({x,y:y+3.1,z}));

export function rayBox(origin, dir, limit, box) {
  let near = 0;
  let far = limit;
  for (const axis of ['x', 'y', 'z']) {
    const low = box[axis + '0'];
    const high = box[axis + '1'];
    if (Math.abs(dir[axis]) < 0.00001) {
      if (origin[axis] < low || origin[axis] > high) return Infinity;
      continue;
    }
    const a = (low - origin[axis]) / dir[axis];
    const b = (high - origin[axis]) / dir[axis];
    near = Math.max(near, Math.min(a, b));
    far = Math.min(far, Math.max(a, b));
    if (near > far) return Infinity;
  }
  return near;
}

export const at = (origin, dir, t) => ({
  x: origin.x + dir.x * t, y: origin.y + dir.y * t, z: origin.z + dir.z * t,
});

function intersect({walls,groundY},origin,dir,limit){
  let distance = Infinity;
  for (const wall of walls) distance = Math.min(distance, rayBox(origin, dir, limit, wall));
  // Terrain is piecewise linear. Sample short flight segments too, including their endpoints.
  const end = Math.min(limit, distance);
  let previous = 0;
  for (let t = Math.min(0.65, end); t <= end; t = Math.min(t + 0.65, end)) {
    const p = at(origin, dir, t);
    if (p.y <= groundY(p.x, p.z)) {
      // Find the surface so a downhill splash originates above the rock.
      let lo = previous, hi = t;
      for (let i = 0; i < 6; i++) {
        const mid = (lo + hi) / 2, q = at(origin, dir, mid);
        if (q.y <= groundY(q.x, q.z)) hi = mid;
        else lo = mid;
      }
      return hi;
    }
    if (t === end) break;
    previous = t;
  }
  return distance;
}

function lineOfSight(arena,a,b){
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
  const distance = Math.hypot(dx, dy, dz);
  if (distance < 0.15) return true;
  return intersect(arena,a, {x: dx / distance, y: dy / distance, z: dz / distance}, distance - 0.12) === Infinity;
}

function profileAt(z) {
  const az = Math.abs(z);
  for (let i = 1; i < profile.length; i++) {
    const [end, outer, gap, y] = profile[i];
    if (az > end) continue;
    const [start, oldOuter, oldGap, oldY] = profile[i - 1];
    const t = (az - start) / (end - start);
    return {
      outer: oldOuter + (outer - oldOuter) * t,
      gap: oldGap + (gap - oldGap) * t,
      height: oldY + (y - oldY) * t,
    };
  }
  return null;
}

export function groundY(x, z) {
  const slice = profileAt(z);
  const ax = Math.abs(x);
  return slice && ax >= slice.gap && ax <= slice.outer ? slice.height : -Infinity;
}

export function floorY(x, z, feetY, support = 0) {
  const az = Math.abs(z);
  if (feetY >= perchY - 0.25 && Math.abs(x) <= 8.5 + support && az >= 37.7 - support && az <= 52.4 + support) return perchY;
  let y = groundY(x, z);
  for (const w of platforms) {
    if (feetY >= w.y1 - .02 && x >= w.x0 - support && x <= w.x1 + support && z >= w.z0 - support && z <= w.z1 + support)
      y = Math.max(y, w.y1);
  }
  return y;
}

export function laneX(z, side) {
  const az = Math.abs(z);
  if (az >= 33) return 0;
  return side * (az >= 20 ? 7 * (33 - az) / 13 : 7 + 3 * (20 - az) / 20);
}

// No global current map. Multiple rooms may be simulating on different
// arenas in a single server tick, and old snapshots default to Twin Spire.
function configure(layout){
  layout.worldHit=(origin,dir,limit)=>intersect(layout,origin,dir,limit);
  layout.visible=(a,b)=>lineOfSight(layout,a,b);
  return layout;
}
const teamSpawns=[1,-1].flatMap(sign=>[-8.9,8.9,-2.6,3.2].map((x,i)=>({
  x:sign*x,y:0,z:sign*[34.8,35.5,33.7,34][i],yaw:sign===1?0:Math.PI,
})));
const dmSpawns=[1,-1].flatMap(sign=>[[-9,35],[6,28],[0,46,9],[-9,15],[10,5],[14,25,4.6]].map(
  ([x,z,y])=>({x:sign*x,y:y??groundY(x,z),z:sign*z,yaw:sign===1?0:Math.PI})));
const spire=configure({id:'spire',groundY,floorY,terrainStrips,walls,baseWalls,platforms,anchors,
  stands,pads,perchY,supplies,killY:-11,teamSpawns,dmSpawns});
const reactor=configure(reactorLayout);
export const arenaFor=key=>key==='reactor'?reactor:spire;
export const {worldHit,visible}=spire;
