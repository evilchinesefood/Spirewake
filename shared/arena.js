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

export const walls = [1, -1].flatMap(sign => {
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

export function floorY(x, z, feetY) {
  const az = Math.abs(z);
  if (feetY >= perchY - 0.25 && Math.abs(x) <= 8.5 && az >= 37.7 && az <= 52.4) return perchY;
  return groundY(x, z);
}

export function laneX(z, side) {
  const az = Math.abs(z);
  if (az >= 33) return 0;
  return side * (az >= 20 ? 7 * (33 - az) / 13 : 7 + 3 * (20 - az) / 20);
}
