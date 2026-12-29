import * as T from 'three';
import { box, canvasMap, mesh, plane, solid } from './cafeRoom';

export const ease = (t: number, a: number, b: number) =>
  T.MathUtils.smootherstep(t, a, b);
export function dateTable(scene: T.Scene, logo: T.Texture, qr: T.Texture) {
  const table = new T.Group();
  scene.add(table);
  table.position.set(2.12, 0.796, 2.42);
  const porcelain = solid('#ede4d8', 0.19),
    brass = solid('#efbe73', 0.23, 0.84),
    linen = solid('#ead1bf', 0.97),
    leather = solid('#281834', 0.48);
  const dish = new T.LatheGeometry(
    [
      [0, 0.004],
      [0.083, 0.004],
      [0.131, 0.021],
      [0.131, 0.026],
      [0.122, 0.027],
      [0.081, 0.013],
      [0, 0.013],
    ].map(([r, y]) => new T.Vector2(r, y)),
    48,
  );
  const fork = new T.Group();
  const portions: T.Object3D[] = [];
  for (const side of [-1, 1]) {
    const z = side * 0.3;
    const plate = mesh(table, dish, porcelain, 0, 0, z);
    plate.castShadow = plate.receiveShadow = true;
    mesh(
      table,
      new T.TorusGeometry(0.122, 0.0017, 6, 48),
      brass,
      0,
      0.027,
      z,
    ).rotation.x = Math.PI / 2;
    const food = new T.Group();
    table.add(food);
    food.position.set(0, 0.014, z);
    portions.push(food);
    const pasta = new T.InstancedMesh(
      new T.TorusGeometry(0.046, 0.0037, 6, 36, 5.6),
      solid(side === 1 ? '#e88e37' : '#a5a442', 0.32),
      26,
    );
    const dummy = new T.Object3D();
    for (let i = 0; i < 26; i++) {
      dummy.position.set(
        0.017 * Math.sin(i * 3),
        i * 0.0017 + 0.006,
        0.014 * Math.cos(i * 2),
      );
      dummy.rotation.set(1.57 + 0.21 * Math.cos(i), 0.23 * i, i * 0.72);
      dummy.scale.setScalar(1.27 - i * 0.022);
      dummy.updateMatrix();
      pasta.setMatrixAt(i, dummy.matrix);
    }
    food.add(pasta);
    const tomato = solid('#cd3416', 0.22),
      basil = solid('#57813a');
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4;
      mesh(
        food,
        new T.SphereGeometry(0.015, 14, 10),
        tomato,
        0.064 * Math.cos(a),
        0.019,
        0.064 * Math.sin(a),
      );
      const leaf = mesh(
        food,
        new T.SphereGeometry(0.014, 10, 8),
        basil,
        0.039 * Math.cos(a),
        0.044,
        0.035 * Math.sin(a),
      );
      leaf.scale.set(0.9, 0.19, 1.8);
      leaf.rotation.y = a;
    }
    box(table, linen, 0.176, 0.004, z, 0.066, 0.008, 0.181, 0.003);
    const utensil = side === 1 ? fork : new T.Group();
    table.add(utensil);
    utensil.position.set(0.176, 0.012, z);
    utensil.rotation.y = side === 1 ? 0 : Math.PI;
    box(utensil, brass, 0, 0, 0.019, 0.011, 0.004, 0.131, 0.002);
    box(utensil, brass, 0, 0, -0.05, 0.025, 0.004, 0.014, 0.002);
    for (let i = 0; i < 4; i++)
      box(
        utensil,
        brass,
        (i - 1.5) * 0.007,
        0,
        -0.071,
        0.003,
        0.003,
        0.034,
        0.001,
      );
    const glass = new T.MeshPhysicalMaterial({
      color: '#fff4ef',
      roughness: 0.08,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
      clearcoat: 1,
    });
    const x = 0.293;
    mesh(
      table,
      new T.CylinderGeometry(0.04, 0.032, 0.142, 32, 1, true),
      glass,
      x,
      0.071,
      z * 0.69,
    );
    mesh(
      table,
      new T.TorusGeometry(0.04, 0.0018, 6, 36),
      porcelain,
      x,
      0.142,
      z * 0.69,
    ).rotation.x = 1.57;
    mesh(
      table,
      new T.CylinderGeometry(0.036, 0.031, 0.105, 32),
      solid(side === 1 ? '#e79221' : '#8b182f', 0.18),
      x,
      0.055,
      z * 0.69,
    );
  }
  const stand = new T.Group();
  table.add(stand);
  stand.position.set(0.015, 0, -0.091);
  const card = canvasMap(960, 1260, (c) => {
    c.fillStyle = '#170c26';
    c.fillRect(0, 0, 960, 1260);
    c.textAlign = 'center';
    c.fillStyle = '#fff';
    c.drawImage(logo.image, 275, 51, 88, 82);
    c.font = 'bold 61px Manrope,sans-serif';
    c.fillText('ReviewFlow', 543, 117);
    c.font = 'bold 60px Manrope,sans-serif';
    c.fillText('Thank you for visiting us!', 480, 233, 885);
    c.font = '38px Manrope,sans-serif';
    c.fillStyle = '#ebd5ff';
    c.fillText(
      "Loved your experience? We'd love to hear about it.",
      480,
      312,
      870,
    );
    c.drawImage(qr.image, 120, 367, 720, 720);
    c.font = 'bold 47px Manrope,sans-serif';
    c.fillText('Scan to share your experience', 480, 1183, 875);
  });
  box(stand, brass, 0, 0.009, 0, 0.216, 0.018, 0.073, 0.005);
  box(stand, leather, 0, 0.151, 0, 0.214, 0.28, 0.012, 0.005);
  plane(stand, card, 0, 0.151, 0.0062, 0.21, 0.276);
  const bill = new T.Group();
  table.add(bill);
  box(bill, leather, 0, 0.004, 0, 0.126, 0.008, 0.19, 0.004);
  const receipt = canvasMap(384, 600, (c) => {
    c.fillStyle = '#fff8e7';
    c.fillRect(0, 0, 384, 600);
    c.fillStyle = '#211728';
    c.font = 'bold 39px serif';
    c.fillText('ReviewFlow Café', 35, 80, 310);
    c.font = '24px monospace';
    [
      'BENGALURU     20:48',
      '-------------------',
      'Pasta × 2      ₹790',
      'Coolers × 2    ₹320',
      '-------------------',
      'Total        ₹1,110',
      '',
      'Thank you!',
    ].forEach((v, i) => c.fillText(v, 38, 155 + 51 * i));
  });
  plane(bill, receipt, 0, 0.009, 0, 0.116, 0.174).rotation.x = -Math.PI / 2;
  const lid = new T.Group();
  bill.add(lid);
  lid.position.set(-0.063, 0.011, 0);
  box(lid, leather, 0.063, 0, 0, 0.126, 0.006, 0.19, 0.003);
  plane(lid, logo, 0.063, 0.0032, 0, 0.052, 0.049).rotation.x = -Math.PI / 2;
  const laptop = new T.Group();
  scene.add(laptop);
  laptop.position.set(-0.04, 1.045, 0.35);
  laptop.rotation.y = Math.PI;
  box(laptop, leather, 0, 0.008, 0, 0.46, 0.016, 0.275, 0.007);
  const display = new T.Group();
  laptop.add(display);
  display.position.z = -0.13;
  display.rotation.x = -0.16;
  box(display, leather, 0, 0.142, 0, 0.46, 0.284, 0.012, 0.005);
  const graph = canvasMap(768, 440, (c) => {
    c.fillStyle = '#1c0e30';
    c.fillRect(0, 0, 768, 440);
    c.fillStyle = 'white';
    c.font = 'bold 39px Manrope,sans-serif';
    c.fillText('ReviewFlow Café', 38, 68);
    c.font = '26px Manrope,sans-serif';
    c.fillText('Profile interactions     ·     Last 6 months', 38, 126);
    c.fillStyle = '#c59aff';
    [57, 96, 85, 128, 154, 218].forEach((h, i) =>
      c.fillRect(42 + i * 118, 390 - h, 88, h),
    );
  });
  plane(display, graph, 0, 0.142, 0.0062, 0.44, 0.26);
  plane(display, logo, 0, 0.14, -0.0062, 0.065, 0.061).rotation.y = Math.PI;
  return (t: number, hands?: { fork: T.Vector3; bill: T.Vector3 }) => {
    const meal = ease(t, 5.7, 7.6);
    portions.forEach((o) => o.scale.setScalar(1 - 0.94 * meal));
    fork.position.set(0.176, 0.012, 0.3);
    if (hands)
      fork.position.lerp(
        hands.fork
          .clone()
          .sub(table.position)
          .add(new T.Vector3(0, 0.016, -0.046)),
        1 - meal,
      );
    fork.rotation.x = 0.88 * (1 - meal);
    const serve = ease(t, 7, 9);
    bill.visible = t > 5.8;
    bill.position.set(0.55 - 0.685 * serve, 0.27 * (1 - serve), 0.1);
    if (hands)
      bill.position.lerp(
        hands.bill
          .clone()
          .sub(table.position)
          .add(new T.Vector3(-0.046, 0.02, 0)),
        1 - serve,
      );
    lid.rotation.z = Math.PI * ease(t, 9.1, 10.5);
    stand.scale.setScalar(ease(t, 7.7, 9.1));
    laptop.visible = t > 16;
  };
}
