import * as THREE from './lib/three.module.js';

// Inspect the same scene and camera that fed the color pass. Only run on
// requested samples. A frustum hit does not establish visible pixel coverage.
function inspectStage(scene,camera){
  const frustum=new THREE.Frustum().setFromProjectionMatrix(
    new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  const size=new THREE.Vector3(),center=new THREE.Vector3();
  let solids=0, cards=0, nearest=Infinity, farthest=-Infinity;
  scene.traverseVisible(o=>{
    if(!o.isMesh || !camera.layers.test(o.layers) || o.userData.sky ||
       !frustum.intersectsObject(o)) return;
    const mats=Array.isArray(o.material)?o.material:[o.material];
    if(!mats.some(m=>m.visible&&m.opacity>0&&m.colorWrite)) return;
    const geo=o.geometry;
    if(!geo.boundingBox)geo.computeBoundingBox();
    geo.boundingBox.getSize(size);
    if(Math.min(size.x,size.y,size.z)>1e-6)solids++;
    else if(o.userData.nd) cards++;
    else return;
    geo.boundingBox.getCenter(center).applyMatrix4(o.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
    nearest=Math.min(nearest,-center.z);
    farthest=Math.max(farthest,-center.z);
  });
  return {solids,cards,range:farthest-nearest};
}

// Color, normal/depth, ink/grade, and lens passes extracted from the original kit.
export function createFinish(renderer, W, H) {
  const ndMat = new THREE.ShaderMaterial({
    vertexShader: `varying vec3 vN; varying float vD;
    #include <common>
    #include <morphtarget_pars_vertex>
    #include <skinning_pars_vertex>
    void main(){
      #include <beginnormal_vertex>
      #include <morphnormal_vertex>
      #include <skinbase_vertex>
      #include <skinnormal_vertex>
      #include <begin_vertex>
      #include <morphtarget_vertex>
      #include <skinning_vertex>
      vN = normalize(normalMatrix*objectNormal); vec4 mv = modelViewMatrix*vec4(transformed,1.); vD = -mv.z; gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `varying vec3 vN; varying float vD; void main(){ vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n; gl_FragColor = vec4(n*.5+.5, vD); }`,
    side: THREE.DoubleSide,
  });
  const cardNd = (map) => new THREE.ShaderMaterial({
    uniforms: { map: { value: map } },
    vertexShader: `varying vec2 vUv; varying float vD; void main(){ vUv=uv; vec4 mv = modelViewMatrix*vec4(position,1.); vD=-mv.z; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying float vD; void main(){ if(texture2D(map,vUv).a<.5) discard; gl_FragColor=vec4(0.,0.,0.,vD); }`,
    side: THREE.DoubleSide,
  });
  const rtColor = new THREE.WebGLRenderTarget(W, H, { samples: 4, type: THREE.HalfFloatType });
  const rtNd = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const rtInk = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType });
  const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), fsGeo = new THREE.PlaneGeometry(2, 2);
  const fs = (mat) => { const s = new THREE.Scene(); s.add(new THREE.Mesh(fsGeo, mat)); return s; };
  const inkU = { rayScale:{value:new THREE.Vector2()}, col: { value: rtColor.texture }, nd: { value: rtNd.texture }, res: { value: new THREE.Vector2(W, H) }, px: { value: 1.6 },
    ink: { value: new THREE.Color(.012,.01,.014) }, strength: { value: 1 }, crease: { value: .9 },
    cinematic:{value:0}, halation: {value:0}, film: { value: 0 }, sat: { value: 1.08 }, lift: { value: new THREE.Color(0, 0, 0) }, gain: { value: new THREE.Color(1, 1, 1) }, vig: { value: 0.22 }, flash: { value: 0 }, printGrain: { value: 0 } };
  const inkScene = fs(new THREE.ShaderMaterial({ uniforms: inkU, vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader: `uniform sampler2D col, nd; uniform vec2 res; uniform vec2 rayScale; uniform float cinematic, px, halation, film, sat, vig, flash, strength, crease, printGrain; uniform vec3 ink, lift, gain; varying vec2 vUv;
    // Reconstruct local view-space offsets from the normal/depth pass.
    float cavity(vec2 uv){
      vec4 mid=texture2D(nd,uv);
      if(mid.a<=0. || dot(mid.rgb,mid.rgb)<.01)return 1.;
      vec3 normal=mid.xyz*2.-1.;
      float occ=0.;
      for(int j=0;j<12;j++){
        float a=float(j)*2.39996;
        vec2 off=vec2(cos(a),sin(a))*(.006+.004*float(j))/(rayScale*mid.a);
        vec4 tap=texture2D(nd,uv+off);
        if(tap.a<=0. || dot(tap.rgb,tap.rgb)<.01)continue;
        vec3 d=vec3((off*tap.a+(uv-.5)*(tap.a-mid.a))*rayScale,mid.a-tap.a);
        float dist=max(length(d),.0001);
        occ+=max(0.,dot(normal,d)/dist-.16)*(1.-smoothstep(.016,.105,dist));
      }
      return max(.62,1.-occ*.082);
    }
    float edgeAt(vec2 uv, float r){
      vec4 c = texture2D(nd, uv); if (dot(c.rgb,c.rgb) < .01) return 0.; float d = c.a; vec3 n = c.rgb*2.-1.;
      float e = 0.; float rr = r * clamp(7./d, .62, 1.25);
      for (int i=0;i<16;i++){ float a = float(i)*.785398 + (i>7 ? .39 : 0.); float k = i>7 ? .5 : 1.;
        vec2 o = vec2(cos(a), sin(a))*rr*k/res; vec4 s = texture2D(nd, uv+o);
        float ds = s.a; bool card = dot(s.rgb,s.rgb) < .01;
        if (card && ds > 0.) continue;            // character cards: never outlined by the world ink
        if (card) ds = 1e4;                        // sky
        vec3 ns = s.rgb*2.-1.;
        e = max(e, smoothstep(.006, .02, (ds - d)/d));                           // depth jump, near side only
        if (!card && abs(ds-d)/d < .06) e = max(e, (1. - smoothstep(.72, .88, dot(n, ns))) * crease);
      }
      return e * (1. - smoothstep(140., 520., d)*.8);
    }
    void main(){
      vec3 c = texture2D(col, vUv).rgb;
      if(cinematic>.5)c*=cavity(vUv);
      if(halation>0.){
          vec3 haze=vec3(0.);
          for(int j=0;j<16;j++){
            float fi=float(j)+.5;
            vec2 o=vec2(cos(fi*2.4),sin(fi*2.4))*(.0008*fi*fi*.21);
            vec3 tap=texture2D(col,vUv+o*vec2(1.,.5625)).rgb;
            haze+=max(vec3(0.),min(tap,vec3(4.))-vec3(.61))*(1.-fi/18.);
          }
          c+=halation*haze*.11;
        }
        float e = edgeAt(vUv, px);
      c = mix(c, ink, e * strength);
      if (flash < -0.5) c = vec3(e);
      float l = dot(c, vec3(.299,.587,.114)); c = mix(vec3(l), c, sat);
      c = c*gain + lift;
        if(film>0.){
          vec3 x=max(c,vec3(0.));
          vec3 graded=(x*(1.88*x+.19))/(x*(1.78*x+.61)+.21);
          if(cinematic>.5){
            float lum=dot(x,vec3(.2126,.7152,.0722));
            float shoulder=(lum*(1.88*lum+.19))/(lum*(1.88*lum+.61)+.21);
            graded=mix(graded,x*(shoulder/max(lum,.00001)),.38);
            graded*=mix(vec3(.94,.99,1.09),vec3(1.025,1.,.965),smoothstep(.03,.62,lum));
            float peak=max(graded.r,max(graded.g,graded.b));
            if(peak>.85)graded*=(.85+.15*(1.-exp(-6.667*(peak-.85))))/peak;
          }
          c=mix(c,graded,film);
        }
      if(printGrain > 0.) {
        vec2 p = floor(vUv * vec2(810.,1440.));
        float grain = fract(52.9829189 * fract(dot(p, vec2(.06711056,.00583715)))) - .5;
        c *= 1. + printGrain * grain;
      }
      vec2 q = vUv-.5; c *= 1. - vig*dot(q*vec2(1.,.75), q*vec2(1.,.75))*2.2;
      c = mix(c, vec3(1.), flash);
      gl_FragColor = vec4(c,1.); }` }));
  const dofU = { src: { value: rtInk.texture }, nd: { value: rtNd.texture }, res: { value: new THREE.Vector2(W, H) }, focus: { value: 5 }, cinf: { value: 0 }, near: { value: 1 } };
  const dofScene = fs(new THREE.ShaderMaterial({ uniforms: dofU, vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader: `uniform sampler2D src, nd; uniform vec2 res; uniform float focus, cinf, near; varying vec2 vUv;
    float coc(vec2 uv){ float d = texture2D(nd, uv).a; if (d <= 0.) d = 2000.; float k = 1. - focus/d; return k > 0. ? cinf*k : min(-k*cinf*near, cinf*1.4); }
    void main(){
      if (cinf < .5) { gl_FragColor = linearToOutputTexel(vec4(texture2D(src, vUv).rgb, 1.)); return; }
      float c0 = coc(vUv);
      if (c0 < .6) { gl_FragColor = linearToOutputTexel(vec4(texture2D(src, vUv).rgb, 1.)); return; }
      vec3 acc = vec3(0.); float wsum = 0.;
      for (int i=0;i<48;i++){ float fi = float(i); float r = sqrt((fi+.5)/48.); float a = fi*2.39996;
        vec2 o = vec2(cos(a), sin(a))*r*c0/res; float cs = coc(vUv+o);
        float w = smoothstep(r*c0-1.5, r*c0+.5, cs + .5);
        acc += texture2D(src, vUv+o).rgb*w; wsum += w; }
      gl_FragColor = linearToOutputTexel(vec4(acc/max(wsum,1e-3), 1.)); }` }));
  // final copy with sRGB handled by the renderer output (we render to screen with linear->sRGB in the shader chunk)
  dofScene.children[0].material.toneMapped = false;

  const swapForNd = (scene, on) => {
    scene.traverse((o) => {
      if (!o.isMesh && !o.isLine && !o.isPoints && !o.isSprite) return;
      if (on) {
        o.userData.mat0 = o.material;
        if (!o.isMesh || o.userData.ndSkip) { o.userData.vis0 = o.visible; o.visible = false; return; }
        if (o.userData.sky) { o.userData.vis0 = o.visible; o.visible = false; return; }
        o.material = o.userData.nd || ndMat;
      } else {
        o.material = o.userData.mat0;
        delete o.userData.mat0;
        if (o.userData.vis0 !== undefined) { o.visible = o.userData.vis0; delete o.userData.vis0; }
      }
    });
  };
  const debugDepth = fs(new THREE.MeshBasicMaterial({ map: rtNd.texture }));
  const originalInk = inkU.ink.value.clone();
  function render(scene, camera, look = {}) {
    renderer.setRenderTarget(rtColor);
    renderer.setClearColor(0x000000, 1);
    renderer.clear();
    renderer.render(scene, camera);
    const { fog, background } = scene;
    const { enabled, autoUpdate } = renderer.shadowMap;
    scene.fog = null;
    scene.background = null;
    renderer.shadowMap.enabled = false;
    renderer.shadowMap.autoUpdate = false;
    swapForNd(scene, true);
    try {
      renderer.setRenderTarget(rtNd);
      renderer.setClearColor(0x000000, 0);
      renderer.clear();
      renderer.render(scene, camera);
    } finally {
      swapForNd(scene, false);
      scene.fog = fog;
      scene.background = background;
      renderer.shadowMap.enabled = enabled;
      renderer.shadowMap.autoUpdate = autoUpdate;
    }
    if (look.debug === 'depth') {
      renderer.setRenderTarget(null);
      renderer.render(debugDepth, fsCam);
      return;
    }
    inkU.ink.value.copy(originalInk);
    if (look.ink) inkU.ink.value.set(look.ink);
    inkU.strength.value = look.inkStrength ?? 1;
    inkU.crease.value = look.creaseStrength ?? .9;
    inkU.px.value = (look.inkWidth ?? 2.5) * W / 1080;
    inkU.halation.value=look.halation ?? 0;
    inkU.cinematic.value=look.cinematic&&camera.isPerspectiveCamera?1:0;
    inkU.rayScale.value.set(2/camera.projectionMatrix.elements[0],2/camera.projectionMatrix.elements[5]);
    inkU.film.value = look.film ?? 0;
    inkU.sat.value = look.sat ?? 1.08;
    inkU.printGrain.value = look.printGrain ?? 0;
    inkU.gain.value.set(look.gain || '#ffffff');
    inkU.lift.value.set(look.lift || '#000000');
    inkU.vig.value = look.vig ?? .22;
    inkU.flash.value = look.debug === 'ink' ? -1 : (look.flash ?? 0);
    renderer.setRenderTarget(rtInk);
    renderer.render(inkScene, fsCam);
    dofU.focus.value = look.focus ?? 5;
    dofU.cinf.value = (look.cinf ?? 0) * W / 1080;
    dofU.near.value = look.near ?? 1;
    renderer.setRenderTarget(null);
    renderer.render(dofScene, fsCam);
    if(renderer.domElement.videoaiProbe)
      renderer.domElement.videoaiStage=inspectStage(scene,camera);
  }
  return { cardNd, render };
}


