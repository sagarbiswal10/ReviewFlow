import { CatmullRomCurve3, MathUtils, PerspectiveCamera, Vector3 } from 'three';

// Scroll stop, Blender time (seconds), eye XYZ, subject XYZ, vertical field of view.
// The export has no camera. Coordinates are in glTF world space, Y up.
const shots = [
  [0, 0, 0, 1.74, 14.5, 0, 1.9, 9, 48],
  [2, 3.3, 0, 1.56, 10.6, 0, 1.45, 3, 54],
  [3, 4, 0, 1.56, 7, 0, 1.4, -3, 56],
  [4, 5, 0, 1.57, 3.4, 3, 1.22, 0, 54],
  [5, 6, 2.4, 1.48, 3.5, 6, 1.1, 1.6, 46],
  [5.6, 6.7, 3.72, 1.48, 3.43, 6, 1.1, 1.6, 48],
  [6.3, 7.5, 4.55, 1.3, 1.75, 6.15, 1.12, 1.6, 48],
  [7.6, 9.4, 4.36, 1.47, 2.94, 5.7, 1.23, 1.4, 52],
  [8.5, 11.55, 4.94, 1.48, 2.74, 5.52, 1.18, 1.35, 54],
  [9.4, 18, 5.73, 1.36, 2.16, 5.2, 1.49, 1.08, 41],
  [10.3, 25.5, 5.78, 1.22, 1.94, 5.49, 0.85, 1.31, 42],
  [11, 27, 5.93, 1.2, 1.96, 5.49, 0.85, 1.31, 38],
  [11.8, 28.8, 6, 1.23, 1.86, 5.89, 1.15, 1.75, 46],
  [13.6, 39.25, 6, 1.23, 1.86, 5.89, 1.15, 1.75, 46],
  [14, 39.27, 6, 1.23, 1.86, 5.89, 1.15, 1.75, 46],
  [19.3, 39.4, 6, 1.23, 1.86, 5.89, 1.15, 1.75, 46],
  [20, 40.6, 5.6, 1.38, 2.35, 5.85, 1.1, 1.6, 48],
  [21, 42, 4.25, 1.48, 2.6, 5.82, 1.14, 1.5, 49],
  [22.7, 42.8, 1, 1.55, 3, 5.65, 1.25, 1.45, 52],
  [24, 43.6, 0, 1.56, 6.7, 0, 1.45, -3, 55],
  [25, 44, 0, 1.56, 10.4, 0, 1.45, 2, 54],
  [27, 44.95833, 0, 1.8, 15, 0, 1.9, 9, 48],
];
function curve(offset: number) {
  return new CatmullRomCurve3(
    shots.map((row) => new Vector3().fromArray(row, offset)),
  );
}
const eye = curve(2),
  subject = curve(5);
export function storyShot(t: number, camera: PerspectiveCamera) {
  let i = 0;
  while (i < shots.length - 2 && shots[i + 1][0] <= t) i++;
  const a = shots[i],
    b = shots[i + 1];
  const blend = MathUtils.clamp((t - a[0]) / (b[0] - a[0]), 0, 1);
  const u = (i + blend) / (shots.length - 1);
  eye.getPoint(u, camera.position);
  const target = subject.getPoint(u);
  // Back up during the two-shot on portrait screens so both faces stay in frame.
  const narrow = MathUtils.clamp((0.98 - camera.aspect) * 2.4, 0, 1);
  const group =
    MathUtils.smoothstep(t, 5, 6.3) * (1 - MathUtils.smoothstep(t, 8.5, 9.4));
  camera.position.lerp(target, -0.49 * narrow * group);
  camera.lookAt(target);
  camera.fov =
    MathUtils.lerp(a[8], b[8], blend) +
    23 * MathUtils.clamp(1 - camera.aspect, 0, 1);
  return MathUtils.lerp(a[1], b[1], blend);
}
