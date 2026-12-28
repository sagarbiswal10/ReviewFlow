import * as T from 'three';
import { box, mesh, solid, canvasMap, plane } from './cafeRoom';

export function phone(
  camera: T.PerspectiveCamera,
  logo: T.Texture,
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
  function label(
    str: string,
    x: number,
    y: number,
    size = 25,
    color = '#181323',
    weight = 500,
  ) {
    c.fillStyle = color;
    c.font = weight + ' ' + size + 'px Manrope,sans-serif';
    c.fillText(str, x, y);
  }
  function panel(y: number, h: number, fill: string) {
    c.fillStyle = fill;
    c.beginPath();
    c.roundRect(22, y, 436, h, 24);
    c.fill();
  }
  const lines = [
    'Loved the flat white and the',
    'warm almond croissant.',
    'Such a friendly team!',
  ];
  let previous = -1;
  function draw(stage: number) {
    preview.visible = stage === 0;
    if (stage === previous) return;
    previous = stage;
    c.clearRect(0, 0, 480, 980);
    if (stage > 0) {
      c.fillStyle = '#faf9fc';
      c.fillRect(0, 0, 480, 980);
    }
    label('9:41', 32, 43, 20, stage ? 'black' : 'white', 800);
    c.fillStyle = '#070608';
    c.beginPath();
    c.roundRect(172, 12, 136, 37, 18);
    c.fill();
    if (stage === 0) {
      c.strokeStyle = '#cf91ff';
      c.lineWidth = 7;
      for (const x of [35, 445])
        for (const y of [285, 695]) {
          c.beginPath();
          c.moveTo(x + (x === 35 ? 54 : -54), y);
          c.lineTo(x, y);
          c.lineTo(x, y + (y === 285 ? 54 : -54));
          c.stroke();
        }
      panel(800, 72, '#151123db');
      label('Scan the café code', 118, 845, 25, 'white');
    } else if (stage < 4) {
      c.drawImage(logo.image, 30, 95, 64, 59);
      label('ReviewFlow', 108, 138, 32, '#7024be', 800);
      label('Choose a review', 30, 245, 42, '#1d102b', 800);
      panel(300, 235, stage === 1 ? '#eeeaf2' : '#dfcaff');
      lines.forEach((line, i) => label(line, 43, 365 + i * 42, 26));
      if (stage > 1) label('✓ Selected', 42, 507, 22, '#6e1fbf', 700);
      panel(558, 140, '#eeeaf2');
      label('Great coffee and a lovely', 43, 616);
      label('spot for breakfast.', 43, 654);
      panel(766, 92, stage === 3 ? '#13704c' : '#701fc2');
      label(
        stage === 3 ? 'Copied ✓' : 'Copy review',
        148,
        823,
        29,
        'white',
        800,
      );
    } else {
      label(
        stage === 6 ? 'Google  ·  Business Profile' : 'Google',
        32,
        140,
        stage === 6 ? 30 : 36,
        '#265cc2',
        800,
      );
      label('ReviewFlow Café', 30, 238, 40, '#181325', 800);
      label('★★★★★', 32, 323, 45, '#e89b09');
      if (stage === 6) label('4.9  (128)', 285, 315, 25);
      label(
        stage === 6 ? 'Your review · Just now' : 'Posting publicly',
        32,
        400,
        26,
      );
      panel(444, 220, '#eeeef4');
      if (stage >= 5)
        lines.forEach((line, i) => label(line, 43, 504 + i * 43, 26));
      else label('Paste', 50, 505, 28, '#1955c3');
      panel(766, 92, stage === 6 ? '#167853' : '#185abc');
      label(
        stage === 6 ? 'Review posted ✓' : 'Post',
        stage === 6 ? 118 : 210,
        823,
        29,
        'white',
        800,
      );
      label('Demo · No public post', 108, 926, 23, '#5b5960');
    }
    map.needsUpdate = true;
  }
  return (t: number) => {
    const lift = T.MathUtils.smootherstep(t, 12.65, 14.5);
    rig.visible = lift > 0;
    if (!rig.visible) return;
    const near = T.MathUtils.smootherstep(t, 15.2, 16.5);
    const distance =
      0.085 /
      Math.tan(T.MathUtils.degToRad(camera.fov / 2)) /
      Math.min(0.72, camera.aspect * 1.5);
    rig.position.set(
      (1 - lift) * 0.16,
      -0.36 * (1 - lift),
      -distance * (1.22 - 0.22 * near),
    );
    rig.rotation.set(
      -0.48 * (1 - lift),
      -0.07 * near,
      0.18 * (1 - lift) + 0.02 * Math.sin(t * 2),
    );
    const taps = [17.7, 19.1, 21.9, 23.6];
    const tap = Math.max(
      ...taps.map((at) => Math.exp(-(((t - at) / 0.22) ** 2))),
    );
    thumb.rotation.z = 0.28 + tap * 0.7;
    thumb.position.y =
      -0.066 + tap * (t < 18.4 || (t > 21 && t < 23) ? 0.034 : -0.029);
    draw([15.8, 17.7, 19.1, 20.6, 21.9, 23.6].filter((at) => t >= at).length);
    return -rig.position.z - screen.position.z;
  };
}
