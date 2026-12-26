export type Point = { x: number; y: number };
export type Target = Point & { w: number; h: number };
export type Challenge = { task: string; target: Target | null };
export type ResponsePoint = Point & { hit: number; note: string; english: string };

export function isPoint(p: unknown): p is Point {
  if (!p || typeof p !== "object" || !("x" in p) || !("y" in p)) return false;
  return [p.x, p.y].every((v) => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1);
}

export function isTarget(t: unknown): t is Target {
  if (!isPoint(t) || !("w" in t) || !("h" in t)) return false;
  return (
    typeof t.w === "number" &&
    typeof t.h === "number" &&
    t.w >= 0.02 &&
    t.h >= 0.02 &&
    t.x + t.w <= 1.000001 &&
    t.y + t.h <= 1.000001 &&
    t.w * t.h <= 0.6
  );
}
export function validChallenge(c: unknown): c is { task: string; target: Target } {
  return (
    !!c &&
    typeof c === "object" &&
    "task" in c &&
    typeof c.task === "string" &&
    c.task.trim().length >= 5 &&
    c.task.length <= 140 &&
    "target" in c &&
    isTarget(c.target)
  );
}
export function contains(t: Target, p: Point) {
  return p.x >= t.x && p.y >= t.y && p.x <= t.x + t.w && p.y <= t.y + t.h;
}
export function box(a: Point, b: Point) {
  const w = Math.abs(a.x - b.x),
    h = Math.abs(a.y - b.y);
  if (w < 0.02 || h < 0.02)
    return {
      x: Math.max(0, Math.min(0.8, b.x - 0.1)),
      y: Math.max(0, Math.min(0.84, b.y - 0.08)),
      w: 0.2,
      h: 0.16,
    };
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w, h };
}
export function stats(points: ResponsePoint[]) {
  const total = points.length,
    hits = points.reduce((s, p) => s + p.hit, 0);
  return { total, hits, misses: total - hits, percent: total ? Math.round((hits * 100) / total) : null };
}
export function resultLine({ total, misses }: ReturnType<typeof stats>) {
  return total + " first " + (total === 1 ? "click" : "clicks") + " · " + misses + " missed the target.";
}
