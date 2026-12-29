import * as T from 'three';
import { box, mesh, solid, canvasMap, plane } from './cafeRoom';

export function phone(
  camera: T.PerspectiveCamera,

  view: T.Texture,
) {
  const rig = new T.Group();
  camera.add(rig);
  const rim = solid('#272335', 0.24, 0.72);
  // Live view from a second lens behind the phone.
  box(rig, rim, 0, 0, -0.002, 0.083, 0.168, 0.01, 0.004);
  const preview = plane(rig, view, 0, 0, 0.004, 0.076, 0.16);
  preview.material.toneMapped = false;
  for (const side of [-1, 1]) {
    box(rig, rim, side * 0.04, 0, 0, 0.005, 0.169, 0.009, 0.002);
    box(rig, rim, 0, side * 0.082, 0, 0.081, 0.006, 0.009, 0.002);
  }
  const map = canvasMap(480, 980, () => {});
  const c = (map.image as HTMLCanvasElement).getContext('2d')!;
  const screen = plane(rig, map, 0, 0, 0.0046, 0.076, 0.16);
  screen.material.transparent = true;
  const skin = solid('#a1654e', 0.58),
    nail = solid('#e6a990'),
    coat = solid('#241831');
  function oval(
    parent: T.Group,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    const o = mesh(parent, new T.SphereGeometry(1, 22, 16), m, x, y, z);
    o.scale.set(w, h, d);
    return o;
  }
  const grip = new T.Group();
  rig.add(grip);
  oval(grip, skin, 0.052, -0.055, -0.018, 0.037, 0.057, 0.021).rotation.z = 0.2;
  oval(grip, skin, 0.074, -0.108, -0.014, 0.032, 0.059, 0.022).rotation.z =
    0.38;
  oval(grip, coat, 0.108, -0.178, -0.01, 0.049, 0.09, 0.04).rotation.z = 0.47;
  for (let i = 0; i < 4; i++) {
    const y = 0.005 - i * 0.022;
    oval(grip, skin, 0.004, y, -0.021, 0.052, 0.011, 0.009);
    oval(grip, skin, -0.043, y, -0.006, 0.009, 0.0105, 0.013);
    oval(grip, nail, -0.044, y, 0.006, 0.005, 0.006, 0.0015);
  }
  const thumb = new T.Group();
  grip.add(thumb);
  thumb.position.set(0.063, -0.065, 0.009);
  oval(thumb, skin, 0, 0.033, 0, 0.012, 0.044, 0.011);
  oval(thumb, nail, 0, 0.064, 0.01, 0.008, 0.011, 0.002);
  return (t: number) => {
    const lift =
      T.MathUtils.smootherstep(t, 11.8, 13.25) *
      (1 - T.MathUtils.smootherstep(t, 14.2, 15.6));
    rig.visible = lift > 0;
    if (!rig.visible) return;
    const distance =
      0.085 /
      Math.tan(T.MathUtils.degToRad(camera.fov / 2)) /
      Math.min(0.78, camera.aspect * 1.55);
    rig.position.set((1 - lift) * 0.14, -0.38 * (1 - lift), -distance);
    rig.rotation.set(-0.32 * (1 - lift), 0, 0.24 * (1 - lift));
    thumb.rotation.z = 0.28;
    c.clearRect(0, 0, 480, 980);
    c.strokeStyle = '#fff';
    c.lineWidth = 4;
    c.strokeRect(38, 288, 404, 404);
    c.fillStyle = '#ad72ff';
    c.fillRect(39, 292 + 390 * T.MathUtils.smoothstep(t, 12.95, 13.73), 402, 6);
    c.fillStyle = 'white';
    c.font = 'bold 26px Manrope,sans-serif';
    c.textAlign = 'center';
    c.fillText(t < 13.65 ? 'Scan the code' : 'ReviewFlow  ✓', 240, 909);
    map.needsUpdate = true;
    return distance - 0.0046;
  };
}
