import * as T from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

// One-bounce image-based GI. Capture the lit surfaces before characters enter,
// so their initial poses never become part of the room's reflections.
export function bakeRoomLight(renderer: T.WebGLRenderer, scene: T.Scene) {
  const capture = new T.WebGLCubeRenderTarget(128, {
    type: renderer.extensions.has('EXT_color_buffer_float')
      ? T.HalfFloatType
      : T.UnsignedByteType,
  });
  const probe = new T.CubeCamera(0.05, 25, capture);
  probe.position.set(0, 1.52, 1.85);
  const filter = new T.PMREMGenerator(renderer);
  try {
    probe.update(renderer, scene);
    const bounce = filter.fromCubemap(capture.texture);
    scene.environmentRotation.set(0, 0, 0);
    scene.environment = bounce.texture;
    scene.environmentIntensity = 0.92;
    return bounce;
  } finally {
    capture.dispose();
    filter.dispose();
  }
}

export function cafeOptics(
  renderer: T.WebGLRenderer,
  camera: T.PerspectiveCamera,
  lamps: T.Vector3[],
) {
  const hdr = renderer.extensions.has('EXT_color_buffer_float');
  const target = new T.WebGLRenderTarget(1, 1, {
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
    type: hdr ? T.HalfFloatType : T.UnsignedByteType,
    colorSpace: hdr ? T.LinearSRGBColorSpace : T.SRGBColorSpace,
  });
  const uniforms = {
    frame: { value: target.texture },
    depthMap: { value: target.depthTexture },
    pixel: { value: new T.Vector2() },
    focus: { value: 1 },
    aperture: { value: 1 },
    clip: { value: new T.Vector2(camera.near, camera.far) },
    invProjection: { value: camera.projectionMatrixInverse },
    eye: { value: camera.matrixWorld },
    lamps: { value: lamps },
  };
  const material = new T.ShaderMaterial({
    uniforms,
    defines: { LAMP_COUNT: lamps.length },
    depthTest: false,
    depthWrite: false,
    vertexShader: `
    varying vec2 coord;
    void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}
   `,
    fragmentShader: `
    varying vec2 coord;
    uniform sampler2D frame,depthMap;
    uniform vec2 pixel,clip;
    uniform float focus,aperture;
    uniform mat4 invProjection,eye;
    uniform vec3 lamps[LAMP_COUNT];
    float distanceAt(vec2 p){
      float d=texture2D(depthMap,p).r;
      return clip.x*clip.y/(clip.y-d*(clip.y-clip.x));
    }
    // Integrate a quadratic density profile inside each pendant's ellipsoid.
    // Segment bounds stop at the nearest solid surface, including the phone.
    float scatter(vec3 origin,vec3 ray,float limit,vec3 lamp){
      vec3 scale=vec3(2.05,1.15,2.05);
      vec3 offset=(origin-lamp+vec3(0.,.48,0.))*scale;
      vec3 dir=ray*scale;
      float a=dot(dir,dir);
      float center=-dot(offset,dir)/a;
      vec3 closest=offset+center*dir;
      float density=1.-dot(closest,closest);
      if(density<=0.) return 0.;
      float halfWidth=sqrt(density/a);
      float lo=max(-center,-halfWidth);
      float hi=min(limit-center,halfWidth);
      if(hi<=lo)return 0.;
      return density*(hi-lo)-a*(hi*hi*hi-lo*lo*lo)/3.;
    }
    void main(){
      float z=distanceAt(coord);
      vec3 rgb=texture2D(frame,coord).rgb;
      // Thin-lens circle of confusion with a small in-focus tolerance.
      float radius=min(13.,aperture*max(0.,abs(1.-focus/z)-.07));
      if(radius>.45){
        vec2 tap=vec2(1.,0.);
        float weight=1.;
        for(int i=0;i<16;i++){
          tap=mat2(-.73737,.67549,-.67549,-.73737)*tap;
          vec2 p=coord+tap*sqrt((float(i)+.5)/16.)*radius*pixel;
          float sampleZ=distanceAt(p);
          // Reject silhouettes from a different depth layer.
          float w=1.-smoothstep(.08,.30,abs(sampleZ-z)/z);
          rgb+=texture2D(frame,p).rgb*w;
          weight+=w;
        }
        rgb/=weight;
      }
      // Opposed depth taps cancel the gradient on flat, sloping surfaces.
      // Keep creases near the focus plane and reject distant silhouettes.
      if(z>.3 && z<5. && radius<1.5){
        float occlusion=0.;
        vec2 axis=vec2(.924,.383);
        for(int i=0;i<4;i++){
          vec2 shift=axis*pixel*clamp(.007/(z*pixel.y),2.,12.);
          float a=z-distanceAt(coord+shift), b=z-distanceAt(coord-shift);
          occlusion+=smoothstep(.0006,.009,a+b)*(1.-smoothstep(.022,.075,max(abs(a),abs(b))));
          axis=mat2(.707,.707,-.707,.707)*axis;
        }
        rgb*=1.-.092*occlusion;
      }
      vec3 view=(invProjection*vec4(coord*2.-1.,1.,1.)).xyz;
      vec3 ray=mat3(eye)*normalize(view);
      float limit=z*length(view)/abs(view.z);
      float mist=0.;
      for(int i=0;i<LAMP_COUNT;i++){
        mist+=scatter(eye[3].xyz,ray,limit,lamps[i]);
      }
      rgb+=vec3(.105,.052,.021)*mist;
      // Balance the warm pendant light in linear HDR, then apply a gentle
      // toe and a continuous shoulder. Preserve the luminous phone display.
      float world=smoothstep(.23,.44,z);
      vec3 balanced=rgb*vec3(.94,.995,1.06)*.89;
      balanced=mix(vec3(dot(balanced,vec3(.2126,.7152,.0722))),balanced,.94);
      balanced=balanced*balanced/(balanced+.007);
      rgb=mix(rgb,balanced,world);
      // Roll bright highlights into display range after depth filtering.
      vec3 peak=max(rgb-.72,vec3(0.));
      rgb=min(rgb,vec3(.72))+.28*peak/(peak+.28);
      gl_FragColor=vec4(rgb,1.);
      #include <colorspace_fragment>
    }
   `,
  });
  const quad = new FullScreenQuad(material);
  const size = new T.Vector2();
  return {
    render(
      scene: T.Scene,
      subject: number,
      phoneDepth: number | undefined,
      rack: number,
    ) {
      renderer.getDrawingBufferSize(size);
      // Avoid multisample color and depth allocations at UHD.
      target.samples =
        size.x * size.y > 2500000
          ? 0
          : Math.min(2, renderer.capabilities.maxSamples);
      target.setSize(size.x, size.y);
      uniforms.pixel.value.set(1 / size.x, 1 / size.y);
      const portrait = 1 - T.MathUtils.smoothstep(subject, 1.25, 4);
      uniforms.focus.value = T.MathUtils.lerp(
        subject,
        phoneDepth ?? subject,
        rack,
      );
      uniforms.aperture.value =
        (1.7 + portrait * 7 - 1.2 * rack) * Math.min(size.y / 760, 2.75);
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      quad.render(renderer);
    },
    dispose() {
      target.dispose();
      material.dispose();
      quad.dispose();
    },
  };
}
