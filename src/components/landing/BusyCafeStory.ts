import type { CafeWalk } from './cafeWalk';
import { loadCafeData } from './loadCafeData';
import { storyShot } from './storyCamera';
import * as T from 'three';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import wrapper from 'three/examples/jsm/libs/draco/gltf/draco_wasm_wrapper.js?url';
import decoder from 'three/examples/jsm/libs/draco/gltf/draco_decoder.wasm?url';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

function release(root: T.Object3D) {
  const resources = new Set<{ dispose(): void }>();
  root.traverse((object) => {
    if (object instanceof T.SkinnedMesh) resources.add(object.skeleton);
    if (object instanceof T.InstancedMesh) resources.add(object);
    if (!(
      object instanceof T.Mesh ||
      object instanceof T.Line ||
      object instanceof T.Points
    ))
      return;
    resources.add(object.geometry);
    for (const material of [object.material].flat()) {
      resources.add(material);
      for (const map of Object.values(material)) {
        if (map instanceof T.Texture) resources.add(map);
      }
    }
  });
  resources.forEach((resource) => resource.dispose());
}

export async function createBusyCafe(
  canvas: HTMLCanvasElement,
  url: string,
  signal: AbortSignal,
  end: number,
) {
  const { data, base } = await loadCafeData(
    url,
    url === import.meta.env.BUNDLED_CAFE_STORY
      ? import.meta.env.CAFE_PARTS
      : [],
    signal,
  );

  // Blender's optional Draco compression needs a decoder only for compressed meshes.
  const manager = new T.LoadingManager();
  manager.setURLModifier((path) => {
    if (path === 'draco_wasm_wrapper.js') return wrapper;
    if (path === 'draco_decoder.wasm') return decoder;
    return path;
  });
  const draco = new DRACOLoader(manager);
  const loader = new GLTFLoader()
    .setDRACOLoader(draco)
    .setMeshoptDecoder(MeshoptDecoder);
  const { scene: root, animations } = await loader
    .parseAsync(data, base)
    .finally(() => draco.dispose());
  const bounds = new T.Box3()
    .setFromObject(root)
    .getBoundingSphere(new T.Sphere());
  if (signal.aborted || !(bounds.radius > 0)) {
    release(root);
    throw signal.reason ?? new Error('Empty café scene');
  }

  const scene = new T.Scene();
  scene.add(root);
  scene.background = new T.Color(0x211914);
  const renderer = new T.WebGLRenderer({ canvas, antialias: true });
  renderer.transmissionResolutionScale = 0.5;
  renderer.toneMappingExposure = 0.91;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  const room = new RoomEnvironment();
  const pmrem = new T.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(room);
  room.dispose();
  pmrem.dispose();
  scene.environment = environment.texture;
  const lit = !!root.getObjectByProperty('isLight', true);
  scene.environmentIntensity = lit ? 0.3 : 0.56;
  if (!lit) {
    const sun = new T.DirectionalLight(0xffebd6, 1.24);
    sun.position.set(3, 5, 4);
    scene.add(sun);
  }

  const phone = root.getObjectByName('Phone');
  const busy = !!phone && !!root.getObjectByName('Payment_tray');
  if (busy) {
    // The previous server rig is coincident with the animated Host.
    const duplicate = root.getObjectByName('carla_ARMATURE');
    if (duplicate) duplicate.visible = false;
    scene.add(new T.HemisphereLight(0xffead0, 0xb38e7d, 0.36));
    const table = new T.PointLight(0xffdaac, 3.8, 5);
    table.position.set(5.55, 2.85, 1.75);
    scene.add(table);
    // Blender node colours absent from the exported white base factors.
    const tints: Record<string, number> = {
      'Indigo | loopback knit': 0x394266,
      Moss: 0x64724a,
      Leaf0: 0x476238,
      Leaf1: 0x5a7946,
      Leaf2: 0x304e35,
      Clay: 0xad6544,
    };
    root.traverse((object) => {
      if (!(object instanceof T.Mesh)) return;
      const m = object.material;
      if (m.name === 'Glass') {
        // Stacked panes otherwise render opaque patches and double the room pass.
        m.transmission = 0;
        m.transparent = true;
        m.depthWrite = false;
        m.opacity = 0.12;
        m.forceSinglePass = true;
      } else {
        if (tints[m.name]) m.color.setHex(tints[m.name]);
        object.receiveShadow = true;
        object.castShadow =
          object instanceof T.SkinnedMesh && !object.name.startsWith('Optical');
      }
    });
    const key = new T.SpotLight(0xffdfb8, 16, 6, 1.05, 0.75);
    key.position.set(4.6, 3.4, 2.4);
    key.target.position.set(5.7, 0.7, 1.55);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.normalBias = 0.012;
    key.shadow.bias = -0.00035;
    scene.add(key, key.target);
    renderer.shadowMap.enabled = canvas.clientWidth >= 700;
    renderer.shadowMap.type = T.PCFShadowMap;
  }
  const authored = root.getObjectByProperty('isCamera', true);
  const camera =
    authored instanceof T.Camera
      ? authored
      : new T.PerspectiveCamera(
          46,
          1,
          bounds.radius / 1000,
          bounds.radius * 100,
        );
  const mixer = new T.AnimationMixer(root);
  const duration = Math.max(0, ...animations.map((clip) => clip.duration));
  const actions = animations.map((clip) => {
    const action = mixer.clipAction(clip).play();
    action.paused = true;
    return action;
  });
  const speaker = new T.PerspectiveCamera(34, 2, 0.01, 60);
  const guest = root.getObjectByName('eric_ARMATURE');
  let face: T.Object3D | undefined;
  guest?.traverse((o) => {
    if (o.userData.name === 'head') face = o;
  });
  let lastPortrait: HTMLCanvasElement | null | undefined;
  let lastTime = -1;
  const fullRatio = renderer.getPixelRatio();
  let walking = false;
  const walkRotation = new T.Quaternion();
  const walkPosition = new T.Vector3();
  const waypoint = new T.Mesh(
    new T.RingGeometry(0.18, 0.205, 48),
    new T.MeshBasicMaterial({
      color: 0x9358ff,
      side: T.DoubleSide,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    }),
  );
  waypoint.rotation.x = -Math.PI / 2;
  // Reuse one small chevron mesh to mark the next few metres along the aisles.
  const shape = new T.Shape();
  shape.moveTo(0, 0.16);
  for (const [x, y] of [
    [0.24, -0.06],
    [0.24, -0.15],
    [0, 0.05],
    [-0.24, -0.15],
    [-0.24, -0.06],
  ])
    shape.lineTo(x, y);
  shape.closePath();
  const trail = new T.InstancedMesh(
    new T.ShapeGeometry(shape).rotateX(-Math.PI / 2),
    waypoint.material,
    10,
  );
  trail.frustumCulled = false;
  const marker = new T.Object3D();
  scene.add(waypoint, trail);
  function updateTrail(walk?: CafeWalk) {
    trail.count = 0;
    if (!walk) return;
    let from: { x: number; z: number } = walk;
    for (const to of walk.path) {
      const dx = to.x - from.x,
        dz = to.z - from.z;
      const length = Math.hypot(dx, dz);
      marker.rotation.y = Math.atan2(-dx, -dz);
      for (
        let i = Math.floor((length - 0.28) / 1.05);
        i >= 0 && trail.count < 10;
        i--
      ) {
        const d = length - 0.28 - i * 1.05;
        if (d < 0.45 && from === walk) continue;
        marker.position.set(
          from.x + (dx * d) / length,
          0.04,
          from.z + (dz * d) / length,
        );
        marker.updateMatrix();
        trail.setMatrixAt(trail.count++, marker.matrix);
      }
      from = to;
    }
    trail.instanceMatrix.needsUpdate = true;
  }
  function render(
    t: number,
    _elapsed: number,
    portrait?: HTMLCanvasElement | null,
    _voice?: number,
    _dialogue?: number,
    walk?: CafeWalk,
  ) {
    const width = Math.max(1, canvas.clientWidth);
    const height = Math.max(1, canvas.clientHeight);
    const aspect = width / height;
    // Retain full resolution for the table scene while limiting fill rate on the walk.
    if (!!walk !== walking)
      renderer.setPixelRatio(
        walk ? Math.min(fullRatio, 1024 / width, 1024 / height) : fullRatio,
      );
    const ratio = renderer.getPixelRatio();
    const resized =
      canvas.width !== Math.floor(width * ratio) ||
      canvas.height !== Math.floor(height * ratio);
    // Narration updates the waveform independently of the scroll-locked scene.
    if (
      !walk &&
      !walking &&
      !resized &&
      t === lastTime &&
      portrait === lastPortrait
    )
      return;
    walking = !!walk;
    updateTrail(walk);
    waypoint.visible = !!walk && walk.remaining > 0.5;
    if (walk) waypoint.position.set(walk.next.x, 0.034, walk.next.z);
    lastTime = t;
    lastPortrait = portrait;
    if (resized) renderer.setSize(width, height, false);

    // Sample absolute time so scrolling back also restores shorter Blender tracks.
    const progress = T.MathUtils.clamp(t / end, 0, 1);
    let seconds = progress * duration;
    if (busy && camera instanceof T.PerspectiveCamera && !authored) {
      camera.aspect = aspect;
      seconds = storyShot(t, camera);
    }
    for (const action of actions) {
      const clip = action.getClip();
      const idle = walk && /Conversation|Typing|Service/.test(clip.name);
      action.time = Math.min(
        clip.duration,
        idle
          ? seconds + Math.sin(_elapsed * 0.48) ** 2 * 2 * (1 - walk.settle)
          : seconds,
      );
    }
    mixer.update(0);
    if (camera instanceof T.PerspectiveCamera) {
      camera.aspect = aspect;
      if (busy && !authored && phone) {
        const weight =
          T.MathUtils.smoothstep(t, 11, 11.8) *
          (1 - T.MathUtils.smoothstep(t, 19.3, 20));
        if (weight) {
          const target = phone.getWorldPosition(new T.Vector3());
          const rotation = phone.getWorldQuaternion(new T.Quaternion());
          const offset = new T.Vector3(0, 0, 0.23).applyQuaternion(rotation);
          camera.position.lerp(target.add(offset), weight);
          camera.quaternion.slerp(rotation, weight);
        }
      } else if (!authored) {
        const half = Math.atan(
          Math.tan(T.MathUtils.degToRad(camera.fov / 2)) * Math.min(1, aspect),
        );
        const distance =
          ((1.05 - 0.22 * progress) * bounds.radius) / Math.sin(half);
        camera.position
          .setFromSphericalCoords(distance, 1.32, progress * 0.75 - 0.38)
          .add(bounds.center);
        camera.lookAt(bounds.center);
      }
      if (walk) {
        const mix = T.MathUtils.smoothstep(walk.settle, 0, 1);
        const bob = _elapsed ? Math.sin(walk.steps * 8) * 0.018 : 0;
        walkPosition.set(walk.x, 1.59 + bob, walk.z);
        walkRotation.setFromEuler(new T.Euler(walk.pitch, -walk.yaw, 0, 'YXZ'));
        camera.position.lerp(walkPosition, 1 - mix);
        camera.quaternion.slerp(walkRotation, 1 - mix);
        camera.fov = T.MathUtils.lerp(aspect < 1 ? 73 : 60, camera.fov, mix);
      }
      camera.updateProjectionMatrix();
    } else if (camera instanceof T.OrthographicCamera) {
      const half = ((camera.top - camera.bottom) * aspect) / 2;
      camera.left = -half;
      camera.right = half;
      camera.updateProjectionMatrix();
    }
    if (portrait && busy) {
      const center =
        face?.getWorldPosition(new T.Vector3()) ??
        new T.Vector3(6.15, 1.21, 2.1);
      center.y += 0.05;
      speaker.position.copy(center).add(new T.Vector3(-0.71, 0.04, -0.26));
      speaker.lookAt(center);
      const w = Math.min(640, canvas.width, canvas.height * 2);
      renderer.setViewport(0, 0, w / ratio, w / (ratio * 2));
      renderer.render(scene, speaker);
      portrait
        .getContext('2d')
        ?.drawImage(
          canvas,
          0,
          canvas.height - w / 2,
          w,
          w / 2,
          0,
          0,
          portrait.width,
          portrait.height,
        );
      renderer.setViewport(0, 0, width, height);
    }
    renderer.render(scene, camera);
    if (portrait && !busy)
      portrait
        .getContext('2d')
        ?.drawImage(canvas, 0, 0, portrait.width, portrait.height);
  }
  function dispose() {
    trail.dispose();
    trail.geometry.dispose();
    waypoint.geometry.dispose();
    waypoint.material.dispose();
    mixer.stopAllAction();
    mixer.uncacheRoot(root);
    scene.traverse((o) => {
      if (o instanceof T.SpotLight) o.shadow.dispose();
    });
    release(root);
    environment.dispose();
    renderer.dispose();
  }
  return { render, dispose, walkable: busy && !authored };
}
