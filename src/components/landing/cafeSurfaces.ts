import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';

export function timberSlats(scene: T.Scene, wood: T.Material) {
  function row(count: number, length: number, width: number, depth: number) {
    const batch = new T.InstancedMesh(
      new RoundedBoxGeometry(length, width, depth, 1, 0.004),
      wood,
      count,
    );
    batch.castShadow = batch.receiveShadow = true;
    scene.add(batch);
    return batch;
  }
  // Local X is the fibre direction.
  const front = row(97, 0.89, 0.036, 0.04);
  const walls = row(14, 3, 0.062, 0.08);
  const obj = new T.Object3D();
  obj.rotation.z = Math.PI / 2;
  for (let i = 0; i < 111; i++) {
    const wall = i >= 97;
    const j = i - 97;
    obj.rotation.y = wall ? Math.PI / 2 : 0;
    if (wall)
      obj.position.set(j < 7 ? -4.28 : 4.28, 1.5, (j % 7) * 1.34 - 1.32);
    else obj.position.set((i - 48) * 0.06, 0.5, 0.9);
    obj.updateMatrix();
    const batch = wall ? walls : front;
    batch.setMatrixAt(wall ? j : i, obj.matrix);
    batch.setColorAt(
      wall ? j : i,
      new T.Color().setScalar(0.76 + 0.22 * Math.sin(i * 53)),
    );
  }
}

// Only the wet exterior paving receives a planar reflection. The dry interior
// samples the local probe, including the ceiling and light fixtures.
export function wetPaving(normalMap: T.Texture) {
  const pavement = new Reflector(new T.PlaneGeometry(12, 7), {
    textureWidth: 512,
    textureHeight: 288,
    multisample: 0,
    clipBias: 0.002,
  });
  pavement.rotation.x = -Math.PI / 2;
  pavement.position.set(0, 0, 10.35);
  const material = pavement.material as T.ShaderMaterial;
  material.transparent = true;
  material.depthWrite = false;
  material.uniforms.ripple = { value: normalMap };
  material.vertexShader =
    'varying vec2 pavementUV;\n' +
    material.vertexShader.replace(
      'void main() {',
      'void main() { pavementUV=uv;',
    );
  material.fragmentShader = `
   varying vec2 pavementUV;
   varying vec4 vUv;
   uniform sampler2D ripple,tDiffuse;
   void main(){
     vec3 n=texture2D(ripple,pavementUV*vec2(6.,3.5)).rgb*2.-1.;
     vec2 st=vUv.xy/vUv.w+n.xy*vec2(.024,.072);
     vec3 sum=texture2D(tDiffuse,st).rgb*.4;
     for(int i=1;i<4;i++){
       vec2 offset=vec2(.001,.004)*float(i);
       sum+=.1*(texture2D(tDiffuse,st+offset).rgb+texture2D(tDiffuse,st-offset).rgb);
     }
     gl_FragColor=vec4(sum,.35*smoothstep(0.,.09,1.-pavementUV.y));
     #include <colorspace_fragment>
   }`;
  pavement.visible = false;
  return pavement;
}
