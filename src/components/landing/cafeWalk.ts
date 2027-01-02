// World coordinates of clear aisles in ReviewFlow-Busy-Cafe-Story.glb.
// The two dining rows straddle the cross aisle at z=3.5.
export type Point = { x: number; z: number };
export const table = { x: 4.28, z: 1.79 };
const crossing = 3.5;
const aisles = [-3.66, 0, 3.72];
export function canWalk(x: number, z: number) {
  if (z > 14.5 || z < -4.24) return false;
  if (z > 7.9) return Math.abs(x) <= 0.43;
  if (Math.abs(x) <= 0.68) return true;
  if (x >= -3.84 && x <= 3.98 && Math.abs(z - crossing) <= 0.36) return true;
  if (x >= -3.84 && x <= -3.52) return true;
  if (x >= 3.5 && x <= 3.98) return true;
  return x > 3.98 && x <= 4.38 && z >= 1.55 && z <= 2.45;
}
export const distance = (a: Point, b: Point) =>
  Math.hypot(b.x - a.x, b.z - a.z);
export function routeFrom(p: Point) {
  const path: Point[] = [];
  if (p.x > 3.98) return [table];
  if (Math.abs(p.z - crossing) > 0.36) {
    const x = aisles.reduce((a, b) =>
      Math.abs(a - p.x) < Math.abs(b - p.x) ? a : b,
    );
    if (x !== 3.72) path.push({ x, z: crossing });
    else return [{ x, z: table.z }, table];
  }
  return [...path, { x: 3.72, z: crossing }, { x: 3.72, z: table.z }, table];
}
const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
export class CafeWalk {
  x = 0;
  z = 14.5;
  yaw = 0;
  pitch = 0;
  steps = 0;
  settle = 0;
  guided = true;
  keys = new Set<string>();
  path = routeFrom(this);
  get next() {
    return this.path.find((p) => distance(this, p) >= 0.015) ?? table;
  }
  get bearing() {
    return wrap(
      Math.atan2(this.next.x - this.x, this.z - this.next.z) - this.yaw,
    );
  }
  get remaining(): number {
    return this.path.reduce(
      (sum, p, i) => sum + distance(i ? this.path[i - 1] : this, p),
      0,
    );
  }
  get time() {
    return Math.min(6.2, Math.max(0, (14.5 - this.z) * 0.53));
  }
  guide(value: boolean) {
    this.keys.clear();
    this.guided = value;
    this.settle = 0;
    this.path = routeFrom(this);
  }
  look(dx: number, dy: number) {
    if (this.guided) this.guide(false);
    this.yaw = wrap(this.yaw + dx);
    this.pitch = Math.max(-0.82, Math.min(0.75, this.pitch - dy));
  }
  advance(dt: number) {
    const { keys } = this;
    const speed = 1.85 * dt;
    if (this.guided) {
      while (this.path.length && distance(this, this.path[0]) < 0.015)
        this.path.shift();
      if (!this.path.length) {
        this.settle = Math.min(1, this.settle + dt / 1.1);
        return;
      }
      const next = this.path[0];
      const gap = distance(this, next);
      const fraction = Math.min(1, speed / gap);
      const turn = this.bearing;
      this.yaw = wrap(this.yaw + turn * (1 - Math.exp(-dt * 5)));
      this.pitch += (-0.09 - this.pitch) * (1 - Math.exp(-dt * 4));
      if (Math.abs(turn) > 1.1) return;
      this.x += (next.x - this.x) * fraction;
      this.z += (next.z - this.z) * fraction;
      this.steps += gap * fraction;
      return;
    }
    const held = (...codes: string[]) => Number(codes.some((c) => keys.has(c)));
    this.yaw = wrap(
      this.yaw + (held('ArrowRight') - held('ArrowLeft')) * dt * 1.8,
    );
    const front = held('KeyW', 'ArrowUp') - held('KeyS', 'ArrowDown');
    const side = held('KeyD') - held('KeyA');
    const stride = speed / Math.max(1, Math.hypot(front, side));
    const x =
      this.x +
      stride * (Math.sin(this.yaw) * front + Math.cos(this.yaw) * side);
    const z =
      this.z +
      stride * (-Math.cos(this.yaw) * front + Math.sin(this.yaw) * side);
    const old = { x: this.x, z: this.z };
    if (canWalk(x, this.z)) this.x = x;
    if (canWalk(this.x, z)) this.z = z;
    this.steps += distance(old, this);
    this.path = routeFrom(this);
  }
}
