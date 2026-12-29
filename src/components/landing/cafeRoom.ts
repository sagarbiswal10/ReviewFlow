import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { walnut, timberSlats, foliage } from './cafeSurfaces';
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export function canvasMap(
  width: number,
  height: number,
  paint: (ctx: CanvasRenderingContext2D) => void,
) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  paint(c.getContext('2d')!);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

export function mesh(
  parent: T.Object3D,
  geo: T.BufferGeometry,
  mat: T.Material,
  x: number,
  y: number,
  z: number,
) {
  const obj = new T.Mesh(geo, mat);
  obj.position.set(x, y, z);
  parent.add(obj);
  return obj;
}
export const solid = (color: string, roughness = 0.56, metalness = 0.05) =>
  new T.MeshStandardMaterial({ color, roughness, metalness });
export const lit = (color: string) =>
  new T.MeshStandardMaterial({
    color: '#08050c',
    emissive: color,
    emissiveIntensity: 1.65,
    roughness: 0.32,
  });
export const box = (
  p: T.Object3D,
  m: T.Material,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  r = 0,
) =>
  mesh(
    p,
    r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d),
    m,
    x,
    y,
    z,
  );
export const plane = (
  p: T.Object3D,
  map: T.Texture,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
) =>
  mesh(p, new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map }), x, y, z);
export function room(scene: T.Scene, logo: T.Texture, lamps: T.Vector3[]) {
  const pastry = solid('#d5883a'),
    crust = solid('#ffca73');
  const plant = foliage(scene);
  const set = new T.Group();
  scene.add(set);
  const black = solid('#16121e'),
    trim = solid('#483247'),
    gold = solid('#db9655', 0.27, 0.86),
    steel = solid('#aaa6b0', 0.31, 0.88),
    ceramic = new T.MeshPhysicalMaterial({
      color: '#fff0d8',
      roughness: 0.28,
      clearcoat: 0.65,
      clearcoatRoughness: 0.18,
    }),
    violet = lit('#cf74ff'),
    warm = lit('#ffe0ac');
  const block = (
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) => {
    const edge = Math.min(w, h, d);
    const radius =
      m instanceof T.MeshStandardMaterial && edge >= 0.02
        ? Math.min(0.009, edge * 0.16)
        : 0;
    return box(set, m, x, y, z, w, h, d, radius);
  };
  const cyl = (
    m: T.Material,
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    base = r,
  ) => mesh(set, new T.CylinderGeometry(r, base, h, 24), m, x, y, z);
  const ring = (
    m: T.Material,
    x: number,
    y: number,
    z: number,
    r: number,
    t: number,
  ) => mesh(set, new T.TorusGeometry(r, t, 8, 28), m, x, y, z);
  const wood = walnut();
  timberSlats(scene, wood);
  const floor = solid('#ffffff', 0.23);
  floor.map = canvasMap(512, 512, (c) => {
    c.fillStyle = '#393343';
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 30000; i++) {
      c.fillStyle = i % 2 ? '#c6abff0e' : '#09020d16';
      c.fillRect(Math.random() * 512, Math.random() * 512, 4, 2);
    }
    c.strokeStyle = '#19151c';
    c.lineWidth = 4;
    c.strokeRect(0, 0, 512, 512);
  });
  floor.map.wrapS = floor.map.wrapT = T.RepeatWrapping;
  floor.map.repeat.set(12, 18);
  const glow = canvasMap(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'white');
    g.addColorStop(0.26, '#ffffff63');
    g.addColorStop(0.6, '#ffffff12');
    g.addColorStop(0.82, '#ffffff03');
    g.addColorStop(1, '#ffffff00');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
  function pool(
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    color: string,
    opacity: number,
  ) {
    const o = mesh(
      set,
      new T.PlaneGeometry(w, d),
      new T.MeshBasicMaterial({
        map: glow,
        color,
        transparent: true,
        opacity,
        depthWrite: false,
        blending: color === 'black' ? T.NormalBlending : T.AdditiveBlending,
      }),
      x,
      y,
      z,
    );
    o.rotation.x = -Math.PI / 2;
  }
  function bulb(x: number, y: number, z: number) {
    lamps.push(new T.Vector3(x, y, z));
    cyl(black, x, (3.65 + y) / 2, z, 0.009, 3.65 - y);
    cyl(gold, x, y + 0.15, z, 0.055, 0.16);
    mesh(set, new T.SphereGeometry(0.135, 20, 12), warm, x, y, z);
    const sprite = new T.Sprite(
      new T.SpriteMaterial({
        map: glow,
        color: '#ff983e',
        opacity: 0.31,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    );
    sprite.position.set(x, y, z);
    sprite.scale.setScalar(1.2);
    set.add(sprite);
  }
  const coffee = solid('#38180b', 0.11, 0);
  function cup(x: number, y: number, z: number) {
    const bowl = new T.LatheGeometry(
      [
        new T.Vector2(0, 0),
        new T.Vector2(0.04, 0),
        new T.Vector2(0.044, 0.006),
        new T.Vector2(0.052, 0.032),
        new T.Vector2(0.059, 0.101),
        new T.Vector2(0.058, 0.11),
        new T.Vector2(0.055, 0.112),
        new T.Vector2(0.052, 0.11),
        new T.Vector2(0.05, 0.088),
        new T.Vector2(0, 0.08),
      ],
      32,
    );
    mesh(set, bowl, ceramic, x, y, z);
    cyl(coffee, x, y + 0.098, z, 0.052, 0.003);
    ring(ceramic, x + 0.057, y + 0.061, z, 0.027, 0.007);
    pool(x, y + 0.002, z, 0.26, 0.16, 'black', 0.88);
  }
  block(floor, 0, -0.062, 5, 12, 0.12, 18);
  block(black, 0, 3.7, 2.6, 10, 0.16, 9);
  block(black, 0, 1.8, -1.52, 10, 3.8, 0.12);
  for (const side of [-1, 1]) {
    const menu = canvasMap(640, 790, (c) => {
      c.fillStyle = '#19171f';
      c.fillRect(0, 0, 640, 790);
      c.strokeStyle = '#ad885a';
      c.lineWidth = 6;
      c.strokeRect(12, 12, 616, 766);
      c.fillStyle = '#ffdab2';
      c.font = 'bold 60px serif';
      c.fillText(
        side === 1 ? 'Bakery' : 'Coffee Bar',
        side === 1 ? 222 : 165,
        120,
      );
      c.font = '34px sans-serif';
      (side === 1
        ? [
            'Croissant',
            'Pain au chocolat',
            'Cinnamon roll',
            'Brioche',
            'Berry tart',
            'Almond cake',
            'Brownie',
          ]
        : [
            'Espresso',
            'Americano',
            'Flat White',
            'Cappuccino',
            'Café Latte',
            'Mocha',
            'Cold Brew',
          ]
      ).forEach((name, i) => {
        c.fillStyle = '#fff1dc';
        c.fillText(name, 65, 228 + i * 72);
        c.fillStyle = '#dbb189';
        c.fillText(String(110 + i * 15), 497, 228 + i * 72);
      });
    });
    plane(set, menu, side * 0.79, 1.61, -1.435, 0.49, 0.605);
    block(wood, side * 0.79, 1.28, -1.38, 0.53, 0.032, 0.18);
  }

  // Recessed display behind the host. Keep the light strips beneath the lip.
  const tin = solid('#422236', 0.34, 0.52);
  for (const y of [1.28, 1.62, 1.96]) {
    block(wood, 0, y, -1.33, 1.01, 0.034, 0.25);
    block(gold, 0, y, -1.202, 1.01, 0.005, 0.006);
    if (y > 1.3) block(warm, 0, y - 0.021, -1.26, 0.97, 0.008, 0.025);
    if (y > 1.9) continue;
    for (let i = 0; i < 6; i++) {
      const x = (i - 2.5) * 0.155;
      const height = 0.142 + 0.044 * Math.sin(i * 4 + y * 11);
      cyl(
        i % 3 === 1 ? ceramic : tin,
        x,
        y + 0.017 + height / 2,
        -1.32,
        0.061,
        height,
      );
      cyl(gold, x, y + 0.024 + height, -1.32, 0.063, 0.014);
      ring(gold, x, y + 0.017 + height * 0.5, -1.259, 0.018, 0.002);
    }
  }
  const sign = canvasMap(1536, 256, (c) => {
    c.fillStyle = '#10091b';
    c.fillRect(0, 0, 1536, 256);
    c.drawImage(logo.image, 40, 12, 248, 228);
    c.shadowColor = '#bb41ff';
    c.shadowBlur = 32;
    c.fillStyle = '#f7dfff';
    c.font = 'bold 151px Manrope, sans-serif';
    c.fillText('ReviewFlow Café', 305, 181, 1190);
  });
  const lettering = new T.MeshStandardMaterial({
    color: '#09060d',
    emissive: 0xffffff,
    emissiveMap: sign,
    emissiveIntensity: 1.4,
  });
  mesh(set, new T.PlaneGeometry(3.25, 0.542), lettering, 0, 3.08, 6.86);
  mesh(set, new T.PlaneGeometry(1.34, 0.224), lettering, 0, 2.32, -1.44);
  block(black, 0, 3.15, 6.76, 10, 0.96, 0.16);
  block(violet, 0, 2.69, 6.87, 2.26, 0.033, 0.04);
  const glass = new T.MeshPhysicalMaterial({
    ior: 1.52,
    clearcoat: 1,
    clearcoatRoughness: 0.12,
    color: '#634378',
    transparent: true,
    opacity: 0.16,
    roughness: 0.18,
    depthWrite: false,
  });
  for (const s of [-1, 1]) {
    block(black, s * 4.4, 1.8, 2.7, 0.2, 3.8, 9);
    block(trim, s * 2.79, 0.32, 6.75, 3.4, 0.64, 0.16);
    block(glass, s * 2.79, 1.66, 6.75, 3.4, 2, 0.025);
    for (const x of [1.1, 2.75, 4.3])
      block(black, s * x, 1.4, 6.8, 0.095, 2.8, 0.12);
    block(violet, s * 1.06, 1.34, 6.88, 0.035, 2.68, 0.035);
    pool(s * 1.04, 0.003, 7.75, 1.1, 5, '#9224ff', 0.62);
    for (const z of [2.42, 4.95]) {
      const x = 2.12 * s;
      bulb(x, 2.25, z);
      pool(x, 0.002, z, 3, 3, '#ff9034', 0.18);
      // Rolled edge of the timber tabletop.
      mesh(
        set,
        new T.LatheGeometry(
          [
            new T.Vector2(0, -0.03),
            new T.Vector2(0.498, -0.03),
            new T.Vector2(0.508, -0.026),
            new T.Vector2(0.51, -0.018),
            new T.Vector2(0.51, 0.018),
            new T.Vector2(0.508, 0.026),
            new T.Vector2(0.498, 0.03),
            new T.Vector2(0, 0.03),
          ],
          48,
        ),
        wood,
        x,
        0.765,
        z,
      );
      cyl(gold, x, 0.38, z, 0.043, 0.74);
      cyl(black, x, 0.03, z, 0.32, 0.05);
      if (s !== 1 || z !== 2.42) {
        cup(x, 0.796, z - 0.29);
        cup(x - 0.18 * s, 0.796, z + 0.22);
        cyl(gold, x + 0.19 * s, 0.886, z, 0.055, 0.18);
        cyl(warm, x + 0.19 * s, 1.01, z, 0.04, 0.07);
      }
      for (const dir of [-1, 1]) {
        const cz = z + dir * 0.78;
        box(set, trim, x, 0.435, cz, 0.51, 0.11, 0.52, 0.045);
        box(set, trim, x, 0.72, cz + dir * 0.25, 0.53, 0.57, 0.085, 0.04);
        for (const dx of [-0.19, 0.19])
          for (const dz of [-0.18, 0.18])
            cyl(black, x + dx, 0.21, cz + dz, 0.021, 0.42);
        pool(x, 0.001, cz, 1.45, 1.25, 'black', 0.91);
      }
    }
    for (const y of [1.32, 1.84, 2.36]) {
      block(wood, 2.25 * s, y, -1.27, 2.16, 0.052, 0.36);
      block(warm, 2.25 * s, y - 0.03, -1.1, 2.12, 0.012, 0.02);
      for (let i = 0; i < 10; i++) {
        const x = s * (1.36 + i * 0.19);
        if (i < 5) cup(x, y + 0.027, -1.24);
        else {
          cyl(trim, x, y + 0.17, -1.26, 0.079, 0.28);
          cyl(gold, x, y + 0.32, -1.26, 0.082, 0.03);
        }
      }
    }
    bulb(s * 0.91, 2.28, 0.54);
    block(wood, 2.37 * s, 1.04, -1, 2.7, 0.075, 0.8);
    block(black, 2.37 * s, 0.5, -1.1, 2.68, 1, 0.59);
    for (let i = 0; i < 3; i++) {
      const x = s * (1.37 + i * 0.23);
      cyl(steel, x, 1.18, -0.87, 0.078, 0.205);
      cyl(black, x, 1.29, -0.87, 0.08, 0.02);
    }
    for (const z of [6.98, 0.14]) {
      const x = s * (z > 1 ? 1.66 : 3.43);
      cyl(black, x, 0.34, z, 0.33, 0.68, 0.24);
      cyl(gold, x, 0.64, z, 0.338, 0.022);
      plant(x, z);
    }
  }
  block(black, 0, 0.49, 0.55, 5.9, 0.98, 0.68);
  const stone = new T.MeshPhysicalMaterial({
    roughness: 0.39,
    clearcoat: 0.45,
    clearcoatRoughness: 0.23,
  });
  stone.map = canvasMap(2048, 384, (c) => {
    c.fillStyle = '#241f29';
    c.fillRect(0, 0, 2048, 384);
    for (let i = 0; i < 50000; i++) {
      c.fillStyle = i % 2 ? '#f3e3d216' : '#08021236';
      c.fillRect(
        Math.random() * 2048,
        Math.random() * 384,
        1 + Math.random() * 2,
        1,
      );
    }
    for (let i = 0; i < 34; i++) {
      let x = Math.random() * 2200 - 150;
      c.beginPath();
      c.moveTo(x, 0);
      for (let y = 0; y <= 384; y += 3) {
        x += Math.random() * 10 - 3.5;
        c.lineTo(x, y);
      }
      c.strokeStyle = '#ebcbff10';
      c.lineWidth = Math.random() * 1.75;
      c.stroke();
    }
  });
  // Keep color and microstructure separate. Green carries roughness and
  // red carries the fine height field for the bump shader.
  for (const [surface, scale, repeat] of [
    [stone, 0.00085, 3],
    [floor, 0.0018, 12],

    [steel, 0.00018, 1],
    [gold, 0.00013, 1],
  ] as const) {
    const brushed = surface === steel || surface === gold;
    const wear = canvasMap(512, 512, (c) => {
      c.fillStyle = '#80d500';
      c.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 12000; i++) {
        c.fillStyle = i % 2 ? '#fffa0028' : '#00200025';
        c.fillRect(
          Math.random() * 512,
          Math.random() * 512,
          brushed ? 95 : 2,
          1,
        );
      }
      for (let i = 0; i < 60; i++) {
        const x = Math.random() * 512,
          y = Math.random() * 512;
        c.strokeStyle = '#43710070';
        c.lineWidth = 0.65;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(
          x + Math.random() * 37,
          y + (brushed ? 0 : Math.random() * 18 - 9),
        );
        c.stroke();
      }
      if (surface === stone || surface === floor) {
        for (let i = 0; i < 16; i++) {
          const x = Math.random() * 512,
            y = Math.random() * 512;
          const smudge = c.createRadialGradient(x, y, 0, x, y, 48);
          smudge.addColorStop(0, '#807700a0');
          smudge.addColorStop(1, '#80770000');
          c.fillStyle = smudge;
          c.fillRect(x - 48, y - 48, 96, 96);
        }
      }
    });
    wear.colorSpace = T.NoColorSpace;
    wear.wrapS = wear.wrapT = T.RepeatWrapping;
    wear.repeat.set(repeat, surface === floor ? 18 : 1);
    surface.bumpMap = surface.roughnessMap = wear;
    surface.bumpScale = scale;
  }
  block(stone, 0, 1, 0.55, 6.08, 0.08, 0.86);
  for (const y of [0.082, 0.938]) block(violet, 0, y, 0.93, 5.9, 0.026, 0.036);
  pool(0, 0.003, 1.06, 8, 1.6, '#ad25ff', 0.69);
  for (const x of [1.29, -0.86]) cup(x, 1.042, 0.61);
  box(set, steel, -1.71, 1.34, 0.46, 0.86, 0.56, 0.46, 0.045);
  block(black, -1.71, 1.38, 0.697, 0.78, 0.29, 0.02);
  for (let i = 0; i < 5; i++) {
    cup(-2 + i * 0.15, 1.624, 0.44);
    block(warm, -1.99 + i * 0.14, 1.42, 0.71, 0.06, 0.016, 0.01);
  }
  // Glass pastry case with brass trim and two trays.
  for (const y of [1.065, 1.227, 1.39]) {
    block(gold, 1.99, y, 0.5, 0.9, 0.022, 0.45);
    if (y < 1.35)
      for (let i = 0; i < 4; i++) {
        const bun = mesh(
          set,
          new T.SphereGeometry(0.095, 20, 10),
          pastry,
          1.68 + i * 0.204,
          y + 0.046,
          0.6,
        );
        bun.scale.y = 0.52;
        for (let n = 0; n < 3; n++) {
          const score = mesh(
            set,
            new T.TorusGeometry(0.057, 0.007, 6, 16, Math.PI),
            crust,
            1.63 + i * 0.204 + n * 0.043,
            y + 0.036,
            0.61,
          );
          score.rotation.y = Math.PI / 2;
        }
      }
  }
  for (const x of [1.55, 2.43]) block(trim, x, 1.22, 0.725, 0.02, 0.34, 0.022);
  block(glass, 1.99, 1.225, 0.727, 0.89, 0.335, 0.006);
  block(warm, 1.99, 1.37, 0.714, 0.84, 0.008, 0.008);
  // A second row of façades across the street catches the last light
  // through the front windows when the camera turns to follow the diners.
  const skyline = canvasMap(1536, 640, (c) => {
    const sky = c.createLinearGradient(0, 0, 0, 640);
    sky.addColorStop(0, '#1f1a3f');
    sky.addColorStop(0.68, '#7b5272');
    sky.addColorStop(1, '#231933');
    c.fillStyle = sky;
    c.fillRect(0, 0, 1536, 640);
    for (let i = 0; i < 14; i++) {
      const roof = 146 + Math.sin(i * 17) * 104;
      c.fillStyle = i % 2 ? '#171329' : '#211935';
      c.fillRect(i * 112, roof, 109, 640);
      for (let j = 0; j < 48; j++) {
        const glow = Math.sin(31 * i + j * 77);
        c.fillStyle =
          glow > 0.8 ? '#d4a76a' : glow > 0.4 ? '#665f87' : '#302947';
        c.fillRect(
          i * 112 + 10 + (j % 4) * 24,
          roof + 18 + Math.floor(j / 4) * 32,
          14,
          20,
        );
      }
    }
    c.fillStyle = '#151123';
    c.fillRect(0, 580, 1536, 60);
    for (let i = 0; i < 44; i++) {
      const x = (i * 397) % 1536,
        y = 500 + Math.sin(i * 55) * 62;
      const color = i % 3 ? '#ffb156' : '#bccbff';
      c.shadowColor = color;
      c.shadowBlur = 28;
      c.fillStyle = color;
      c.beginPath();
      c.arc(x, y, 5, 0, 2 * Math.PI);
      c.fill();
    }
  });
  plane(set, skyline, 0, 4.8, 16, 30, 12).rotation.y = Math.PI;
  for (const side of [-1, 1]) {
    cyl(black, side * 1.48, 1.34, 9.55, 0.036, 2.68);
    cyl(gold, side * 1.48, 2.69, 9.55, 0.083, 0.15);
    mesh(
      set,
      new T.SphereGeometry(0.16, 16, 10),
      warm,
      side * 1.48,
      2.87,
      9.55,
    );
    pool(side * 1.48, 0.003, 9.55, 1.2, 4.2, '#ffa856', 0.38);
  }
  // Batch the static furniture by material to limit draw calls on mobile GPUs.
  const batches = new Map<T.Material, T.BufferGeometry[]>();
  for (const o of [...set.children])
    if (o instanceof T.Mesh && !o.material.transparent) {
      o.updateMatrix();
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
      g.applyMatrix4(o.matrix);
      if (!batches.has(o.material)) batches.set(o.material, []);
      batches.get(o.material)!.push(g);
      set.remove(o);
    }
  for (const [m, list] of batches) {
    const o = mesh(set, mergeGeometries(list), m, 0, 0, 0);
    o.receiveShadow = true;
    o.castShadow =
      m !== floor &&
      m !== black &&
      m instanceof T.MeshStandardMaterial &&
      !m.emissive.getHex();
  }
  scene.add(new T.HemisphereLight(0xd3deff, 0xe1ab95, 0.47));
  const key = new T.SpotLight(0xfff3ee, 11, 7, 1.02, 0.86);
  key.position.set(-1.17, 2.54, 1.34);
  key.target.position.set(0, 1.28, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 0.25;
  key.shadow.camera.far = 6;
  key.shadow.radius = 3;
  key.shadow.normalBias = 0.0015;
  key.shadow.bias = -0.00008;
  scene.add(key, key.target);
  RectAreaLightUniformsLib.init();
  // A broad amber rim separates hair from the shelves. The front panel
  // gives the eyes a distinct reflection without bleaching the forehead.
  const rim = new T.RectAreaLight(0xffbf83, 10, 1.3, 0.34);
  rim.position.set(0.38, 2.12, -1.08);
  rim.lookAt(0, 1.54, -0.25);
  const softbox = new T.RectAreaLight(0xfff5ec, 4, 0.72, 0.48);
  softbox.position.set(-0.54, 1.92, 0.86);
  softbox.lookAt(0, 1.62, -0.2);
  scene.add(rim, softbox);
  for (const [x, y, z, color, intensity] of [
    [0.87, 1.87, 1.02, 0xd6e4ff, 1.65],
    [-0.4, 0.32, 1.14, 0xa824ff, 3],
    [-2.1, 2.2, 3.5, 0xffc681, 21],
    [2.1, 2.2, 3.5, 0xffc681, 12],
    [1.53, 1.73, 2.36, 0xffeed9, 3.5],
    [0, 2.64, 6.58, 0xad34ff, 14],
  ]) {
    const l = new T.PointLight(color, intensity, 5);
    l.position.set(x, y, z);
    scene.add(l);
  }
  const drops = new Float32Array(1600 * 6);
  for (let i = 0; i < drops.length; i += 6) {
    const x = Math.random() * 12 - 6,
      y = Math.random() * 5,
      z = 6.91 + Math.random() * 6;
    drops.set([x, y, z, x + 0.009, y + 0.085, z], i);
  }
  const rain = new T.LineSegments(
    new T.BufferGeometry().setAttribute(
      'position',
      new T.BufferAttribute(drops, 3),
    ),
    new T.LineBasicMaterial({
      transparent: true,
      opacity: 0.32,
      color: '#b095e0',
    }),
  );
  scene.add(rain);
  return (position: number, t: number) => {
    rain.visible = position < 4 || (position > 21.3 && position < 24.75);
    if (rain.visible) {
      for (let i = 1; i < drops.length; i += 6) {
        drops[i] = (i * 0.713 + 5 - ((t * 5.7) % 5)) % 5;
        drops[i + 3] = drops[i] + 0.085;
      }
      rain.geometry.attributes.position.needsUpdate = true;
    }
  };
}
