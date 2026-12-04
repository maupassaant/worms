/**
 * Courbe lissée passant par tous les points, sans dépassement (interpolation cubique monotone,
 * Fritsch-Carlson). Une série qui monte ne redescend jamais entre deux mesures : la courbe est
 * fluide sans inventer de creux ni de bosse que les données ne contiennent pas.
 */
export type Pt = { x: number; y: number };

/** Pentes de Fritsch-Carlson aux points : la courbe passe par chaque point sans dépasser. */
function tangents(pts: Pt[]): { dx: number[]; m: number[] } {
  const n = pts.length;
  const dx: number[] = [];
  const slope: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    dx.push(pts[i + 1].x - pts[i].x);
    slope.push((pts[i + 1].y - pts[i].y) / (dx[i] || 1));
  }
  const m: number[] = [slope[0]];
  for (let i = 1; i < n - 1; i++) m.push(slope[i - 1] * slope[i] <= 0 ? 0 : (slope[i - 1] + slope[i]) / 2);
  m.push(slope[n - 2]);
  for (let i = 0; i < n - 1; i++) {
    if (slope[i] === 0) {
      m[i] = 0;
      m[i + 1] = 0;
      continue;
    }
    const a = m[i] / slope[i];
    const b = m[i + 1] / slope[i];
    const h = Math.hypot(a, b);
    if (h > 3) {
      m[i] = (3 * a * slope[i]) / h;
      m[i + 1] = (3 * b * slope[i]) / h;
    }
  }
  return { dx, m };
}

export function smoothPath(pts: Pt[]): string {
  if (pts.length === 0) return "";
  if (pts.length === 1) return `M${pts[0].x} ${pts[0].y}`;
  const n = pts.length;
  const { dx, m } = tangents(pts);
  let d = `M${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
  for (let i = 0; i < n - 1; i++) {
    const c1x = pts[i].x + dx[i] / 3;
    const c1y = pts[i].y + (m[i] * dx[i]) / 3;
    const c2x = pts[i + 1].x - dx[i] / 3;
    const c2y = pts[i + 1].y - (m[i + 1] * dx[i]) / 3;
    d += ` C${c1x.toFixed(2)} ${c1y.toFixed(2)} ${c2x.toFixed(2)} ${c2y.toFixed(2)} ${pts[i + 1].x.toFixed(2)} ${pts[i + 1].y.toFixed(2)}`;
  }
  return d;
}

/**
 * Points pris le long de la même courbe que `smoothPath`, `per` par intervalle : de quoi dessiner
 * ce qui suit la courbe (un contour, des anneaux) sans la redessiner autrement.
 */
export function sampleSmooth(pts: Pt[], per = 24): Pt[] {
  if (pts.length < 2) return [...pts];
  const { dx, m } = tangents(pts);
  const out: Pt[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i], p1 = pts[i + 1], h = dx[i];
    for (let k = 0; k < per; k++) {
      const t = k / per, t2 = t * t, t3 = t2 * t;
      const y = (2 * t3 - 3 * t2 + 1) * p0.y + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * p1.y + (t3 - t2) * h * m[i + 1];
      out.push({ x: p0.x + t * h, y });
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}
