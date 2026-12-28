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
  const [people, logo, qr] = await Promise.all([
    Promise.all(
      ['host', 'guest', 'friend'].map((name) =>
        loader.loadAsync('/cafe/' + name + '.glb'),
      ),
    ),
    textures.loadAsync('/reviewflow-logo.png'),
    textures.loadAsync('/cafe/code.svg'),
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
  scene.background = new T.Color('#110c21');
  scene.fog = new T.FogExp2('#21162e', 0.044);
  scene.add(camera);
  const view = new T.WebGLRenderTarget(320, 660);
  const lens = new T.PerspectiveCamera(58, 320 / 660, 0.025, 12);
  const lamps: T.Vector3[] = [];
  const rain = room(scene, logo, qr, lamps);
  const bounce = bakeRoomLight(renderer, scene);
  const optics = cafeOptics(renderer, camera, lamps);
  const move = actors(scene, people),
    lift = phone(camera, logo, view.texture);
  // Prepare the first frame before starting the dialogue clock.
  move(0, 0, Infinity);
  await renderer.compileAsync(scene, camera);
  let width = 0,
    height = 0,
    density = 0;
  function render(t: number, elapsed: number, speech: number) {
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
    // One camera spline from the pavement to the counter, then tilt to the code.
    const walk = T.MathUtils.smootherstep(t, -1.8, 8.65);
    const look = T.MathUtils.smootherstep(t, 12.02, 14.28);
    const portrait = T.MathUtils.smootherstep(t, 5.5, 9) * (1 - look);
    camera.fov =
      60 +
      Math.max(0, 1 - camera.aspect) * 24 -
      18 * T.MathUtils.smootherstep(t, 5.8, 8.6) +
      look * 9 -
      portrait * (19 + Math.max(0, 1 - camera.aspect) * 13);
    camera.updateProjectionMatrix();
    const sway = (1 - walk) * Math.sin(t * 5.3);
    camera.position.set(
      0.04 * sway + 0.28 * look,
      1.58 + 0.019 * sway + 0.005 * Math.sin(t * 2),
      11.12 -
        9.56 * walk +
        Math.max(0, 1 - camera.aspect) *
          2.95 *
          (1 - T.MathUtils.smootherstep(t, 0, 4)),
    );
    const glance = 1.94 * Math.exp(-(((t - 3.83) / 1.13) ** 2));
    const nod =
      0.035 * Math.sin(T.MathUtils.smoothstep(t, 11.93, 12.64) * Math.PI);
    camera.lookAt(
      glance + 0.28 * look,
      1.59 +
        0.104 * portrait -
        0.15 * walk -
        0.245 * look -
        (0.51 * glance) / 1.94 -
        nod,
      Math.max(0.831, camera.position.z - 3.3),
    );
    move(elapsed, t, speech);
    const phoneDepth = lift(t);
    rain(t, elapsed);
    if (t > 12.65 && t < 15.8) {
      camera.visible = false;
      lens.position.set(0.28, 1.5, 1.32);
      lens.lookAt(0.28, 1.194, 0.83);
      renderer.setRenderTarget(view);
      renderer.render(scene, lens);
      renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(null);
      camera.visible = true;
    }
    optics.render(scene, t, phoneDepth);
    renderer.shadowMap.autoUpdate = true;
  }
  function dispose() {
    const resources = new Set<{ dispose: () => void }>([logo, qr]);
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
    optics.dispose();
    bounce.dispose();
    view.dispose();
    renderer.dispose();
  }
  return { render, dispose };
}
