import { wetPaving } from './cafeSurfaces';
import { loadCafeAssets } from './cafeAssets';
import { dateTable, ease } from './cafeDate';
import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { bakeRoomLight, cafeOptics } from './cafeOptics';
import { actors } from './cafeActors';
import { room } from './cafeRoom';
import { phone } from './cafePhone';

export async function createCafe(canvas: HTMLCanvasElement) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const textures = new T.TextureLoader();
  const [people, logo, qr, assets, hand] = await Promise.all([
    Promise.all(
      ['host', 'guest', 'friend', 'art/waiter'].map((name) =>
        loader.loadAsync('/cafe/' + name + '.glb'),
      ),
    ),
    textures.loadAsync('/reviewflow-logo.png'),
    textures.loadAsync('/cafe/code.svg'),
    loadCafeAssets(loader, textures),
    loader.loadAsync('/cafe/art/grip.glb'),
  ]);
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: 'high-performance',
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(56, 1, 0.015, 34);
  scene.background = assets.sky;
  scene.backgroundIntensity = 0.028;
  scene.backgroundBlurriness = 0.035;
  scene.backgroundRotation.y = 1.8;
  scene.environment = assets.sky;
  scene.environmentRotation.y = scene.backgroundRotation.y;
  scene.environmentIntensity = 0.22;
  scene.fog = new T.FogExp2('#21162e', 0.044);
  scene.add(camera);
  const view = new T.WebGLRenderTarget(320, 660);
  const lens = new T.PerspectiveCamera(76, 320 / 660, 0.025, 12);
  const lamps: T.Vector3[] = [];
  const rain = room(scene, logo, lamps, assets);
  const dinner = dateTable(scene, logo, qr, assets);
  dinner(0);
  const updateInstances = assets.batch(scene);
  updateInstances(new T.Vector3(0, 1.52, 1.85));
  const bounce = bakeRoomLight(renderer, scene);
  const paving = wetPaving(assets.pavingNormal);
  scene.add(paving);
  const optics = cafeOptics(renderer, camera, lamps);
  const move = actors(scene, people),
    lift = phone(camera, view.texture, hand.scene);
  // Warm the skinned materials before the opening shot.
  move(0, 0);
  await renderer.compileAsync(scene, camera);
  const shots = [
    // time, camera XYZ, subject XYZ, vertical field of view
    [0, 0, 1.52, 11.9, 0, 1.63, 6.7, 56],
    [3, 0, 1.55, 6.28, 0.29, 1.34, 2.75, 56],
    [4.4, 0.11, 1.47, 3.65, 2.12, 1.08, 2.42, 49],
    [5.8, -0.03, 1.19, 2.73, 2.12, 1.1, 2.42, 38],
    [7.6, 0.04, 1.28, 2.17, 2.12, 1.14, 2.42, 44],
    [9, 0.89, 1.39, 2.66, 2.12, 0.99, 2.42, 45],
    [10.6, 1.83, 1.34, 2.95, 2.01, 0.896, 2.42, 44],
    [11.8, 2.086, 1.074, 2.868, 2.135, 0.947, 2.335, 41],
    [13.9, 2.135, 1, 2.8, 2.135, 0.947, 2.335, 44],
    [15, 2.135, 1, 2.8, 2.135, 0.947, 2.335, 44],
    [17, 1.05, 1.52, 3.36, 1.63, 1.1, 1.66, 49],
    [18, 0.85, 1.65, 0.22, 0, 1.25, 0.12, 49],
    [18.75, 0.42, 1.69, -0.91, 0, 1.2, 0.45, 32],
    [19.5, 0.26, 1.58, -0.7, -0.04, 1.2, 0.46, 30],
    [20, 0.96, 1.54, 0.3, 0, 1.38, 0.08, 49],
    [20.65, 0.12, 1.55, 1.53, 0, 1.41, -0.04, 36],
    [21, 0.85, 1.58, 1.67, 0, 1.34, 0.55, 57],
    [22, 1.25, 1.47, 1.86, 0.15, 1.24, 3.34, 54],
    [23.6, 1.12, 1.27, 2.68, 0, 1.4, 6.65, 49],
    [24.18, 1.28, 1.32, 3.1, 2.47, 1, 3.17, 54],
    [24.65, 1.86, 1.42, 3.16, 1.84, 1, 2.51, 49],
    [25.5, 2.12, 1.06, 2.855, 2.135, 0.947, 2.335, 42],
    [27, 2.17, 1.23, 3.39, 2.135, 0.98, 2.335, 46],
  ];
  const curve = (offset: number) =>
    new T.CatmullRomCurve3(
      shots.map((row) => new T.Vector3().fromArray(row, offset)),
      false,
      'catmullrom',
      0.32,
    );
  const path = curve(1),
    gaze = curve(4);
  let width = 0,
    height = 0,
    density = 0;
  const speaker = new T.PerspectiveCamera(38, 2, 0.015, 24);
  speaker.position.set(1.75, 1.23, 2.5);
  speaker.lookAt(2.12, 1.22, 3.2);
  function render(
    t: number,
    elapsed: number,
    portrait?: HTMLCanvasElement | null,
    voice = 0,
  ) {
    if (
      width !== canvas.clientWidth ||
      height !== canvas.clientHeight ||
      density !== devicePixelRatio
    ) {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      camera.aspect = width / Math.max(height, 1);
      density = devicePixelRatio;
      // Cap by physical pixels, including Retina and portrait displays.
      const budget = matchMedia('(pointer: coarse)').matches
        ? 2560 * 1440
        : 3840 * 2160;
      renderer.setPixelRatio(
        Math.min(
          density,
          renderer.capabilities.maxTextureSize / Math.max(width, height, 1),
          Math.sqrt(budget / Math.max(width * height, 1)),
        ),
      );
      renderer.setSize(width, height, false);
    }
    // Timed position and gaze splines keep the camera moving through one room.
    const index = shots.findIndex((row) => row[0] > t);
    const i = index < 0 ? shots.length - 2 : Math.max(0, index - 1);
    const u = T.MathUtils.clamp(
      (t - shots[i][0]) / (shots[i + 1][0] - shots[i][0]),
      0,
      1,
    );
    const at = (i + u) / (shots.length - 1);
    camera.position.copy(path.getPoint(at));
    const subject = gaze.getPoint(at);
    const mobile = Math.max(0, 1 - camera.aspect);
    camera.position.x -= mobile * 0.64 * ease(t, 3, 5) * (1 - ease(t, 7.8, 10));
    const fov = T.MathUtils.lerp(shots[i][7], shots[i + 1][7], ease(u, 0, 1));
    const dinnerShot = ease(t, 3, 5) * (1 - ease(t, 7.95, 10));
    // Preserve the width across the diners without a fisheye portrait lens.
    const fit = T.MathUtils.radToDeg(
      2 *
        Math.atan(
          1.12 /
            (Math.max(0.32, camera.aspect) *
              camera.position.distanceTo(subject)),
        ),
    );
    camera.fov = T.MathUtils.lerp(
      fov + mobile * 24,
      Math.max(fov, Math.min(96, fit)),
      dinnerShot,
    );
    camera.updateProjectionMatrix();
    camera.lookAt(subject);
    dinner(t, move(elapsed, t, voice));
    updateInstances(camera.position);
    const phoneDepth = lift(t);
    rain(t, elapsed);
    if (portrait) {
      // Capture the same animated diner with a second lens, without reading
      // pixels back to JavaScript or allocating another WebGL context.
      const w = Math.min(640, canvas.width),
        h = Math.min(w / 2, canvas.height);
      const ratio = renderer.getPixelRatio();
      camera.visible = false;
      renderer.setViewport(0, 0, w / ratio, h / ratio);
      renderer.render(scene, speaker);
      portrait
        .getContext('2d')
        ?.drawImage(
          canvas,
          0,
          canvas.height - h,
          w,
          h,
          0,
          0,
          portrait.width,
          portrait.height,
        );
      renderer.setViewport(0, 0, width, height);
      camera.visible = true;
      renderer.shadowMap.autoUpdate = false;
    }
    if (phoneDepth && !portrait) {
      camera.visible = false;
      lens.position.set(2.135, 0.947, 2.55);
      lens.lookAt(2.135, 0.947, 2.335);
      renderer.setRenderTarget(view);
      renderer.render(scene, lens);
      renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(null);
      camera.visible = true;
    }
    paving.visible = t < 2.9 || (t > 21.3 && t < 24.3);
    optics.render(
      scene,
      camera.position.distanceTo(subject),
      phoneDepth,
      ease(t, 12, 13) * (1 - ease(t, 14.6, 15.6)),
    );
    renderer.shadowMap.autoUpdate = true;
  }
  function dispose() {
    const resources = new Set<{ dispose: () => void }>([logo, qr, assets.sky]);
    scene.traverse((o) => {
      if (o instanceof T.InstancedMesh) resources.add(o);
      if (o instanceof T.SkinnedMesh) resources.add(o.skeleton);
      if (o instanceof T.SpotLight) resources.add(o.shadow);
      if (
        o instanceof T.Mesh ||
        o instanceof T.Sprite ||
        o instanceof T.LineSegments
      ) {
        resources.add(o.geometry);
        resources.add(o.material);
        for (const value of Object.values(o.material))
          if (value instanceof T.Texture) resources.add(value);
      }
    });
    resources.forEach((r) => r.dispose());
    paving.dispose();
    optics.dispose();
    bounce.dispose();
    view.dispose();
    renderer.dispose();
  }
  return { render, dispose };
}
