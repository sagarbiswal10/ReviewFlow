import * as T from 'three';
import { box, solid, canvasMap, mesh } from './cafeRoom';

export function phone(
  camera: T.PerspectiveCamera,

  view: T.Texture,
  grip: T.Group,
) {
  const rig = new T.Group();
  camera.add(rig);
  const scale = 0.82;
  rig.scale.setScalar(scale);
  const rim = solid('#272335', 0.24, 0.72);
  // Continuous corners on the chassis and cover glass. UVs on the
  // rounded screen follow the phone, including the live rear camera feed.
  function outline(w: number, h: number, r: number) {
    const shape = new T.Shape();
    shape.moveTo(-w + r, -h);
    shape.lineTo(w - r, -h);
    shape.absarc(w - r, -h + r, r, -Math.PI / 2, 0, false);
    shape.lineTo(w, h - r);
    shape.absarc(w - r, h - r, r, 0, Math.PI / 2, false);
    shape.lineTo(-w + r, h);
    shape.absarc(-w + r, h - r, r, Math.PI / 2, Math.PI, false);
    shape.lineTo(-w, -h + r);
    shape.absarc(-w + r, -h + r, r, Math.PI, 1.5 * Math.PI, false);
    return shape;
  }
  mesh(
    rig,
    new T.ExtrudeGeometry(outline(0.0398, 0.0815, 0.0105), {
      depth: 0.007,
      bevelThickness: 0.001,
      bevelSize: 0.001,
      bevelSegments: 4,
    }),
    rim,
    0,
    0,
    -0.005,
  );
  const glass = new T.MeshPhysicalMaterial({
    color: '#070709',
    roughness: 0.14,
    clearcoat: 1,
  });
  mesh(
    rig,
    new T.ShapeGeometry(outline(0.0397, 0.0816, 0.0105)),
    glass,
    0,
    0,
    0.0032,
  );
  const display = new T.ShapeGeometry(outline(0.038, 0.08, 0.009));
  const xy = display.attributes.position;
  for (let i = 0; i < xy.count; i++)
    display.attributes.uv.setXY(
      i,
      xy.getX(i) / 0.076 + 0.5,
      xy.getY(i) / 0.16 + 0.5,
    );
  mesh(
    rig,
    display,
    new T.MeshBasicMaterial({ map: view, toneMapped: false }),
    0,
    0,
    0.004,
  );
  box(rig, rim, 0.0409, 0.017, -0.001, 0.001, 0.019, 0.003, 0.0004);
  box(rig, rim, -0.0409, 0.031, -0.001, 0.001, 0.023, 0.003, 0.0004);
  mesh(
    rig,
    new T.ShapeGeometry(outline(0.011, 0.003, 0.0029)),
    glass,
    0,
    0.074,
    0.0048,
  );
  mesh(
    rig,
    new T.CircleGeometry(0.0017, 18),
    solid('#1b2452', 0.1, 0.66),
    0.007,
    0.074,
    0.0049,
  );
  const map = canvasMap(480, 980, () => {});
  const c = (map.image as HTMLCanvasElement).getContext('2d')!;
  const screen = mesh(
    rig,
    display,
    new T.MeshBasicMaterial({ map }),
    0,
    0,
    0.0046,
  );
  screen.material.transparent = true;
  rig.add(grip);
  grip.position.set(0, 0, -0.003);
  return (t: number) => {
    const lift =
      T.MathUtils.smootherstep(t, 11.8, 13.25) *
      (1 - T.MathUtils.smootherstep(t, 14.2, 15.6));
    rig.visible = lift > 0;
    if (!rig.visible) return;
    const distance =
      (scale * 0.085) /
      Math.tan(T.MathUtils.degToRad(camera.fov / 2)) /
      Math.min(0.78, camera.aspect * 1.55);
    rig.position.set((1 - lift) * 0.14, -0.38 * (1 - lift), -distance);
    rig.rotation.set(-0.32 * (1 - lift), 0, 0.24 * (1 - lift));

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
    return distance - scale * 0.0046;
  };
}
