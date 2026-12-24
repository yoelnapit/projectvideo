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
  let previous
  const priorProjection=new THREE.Matrix4()
  const inkU = { prior:{value:null},resolveWeight:{value:0},toPrevious:{value:new THREE.Matrix4()},lutMap:{value:null},gradeMix:{value:0},wet:{value:0},air:{value:0},airColor:{value:new THREE.Color()},keyUV:{value:new THREE.Vector2()},viewUp:{value:new THREE.Vector3()},eyeY:{value:0},rayScale:{value:new THREE.Vector2()}, col: { value: rtColor.texture }, nd: { value: rtNd.texture }, res: { value: new THREE.Vector2(W, H) }, px: { value: 1.6 },
    ink: { value: new THREE.Color(.012,.01,.014) }, strength: { value: 1 }, crease: { value: .9 },
    cinematic:{value:0}, halation: {value:0}, film: { value: 0 }, sat: { value: 1.08 }, lift: { value: new THREE.Color(0, 0, 0) }, gain: { value: new THREE.Color(1, 1, 1) }, vig: { value: 0.22 }, flash: { value: 0 }, printGrain: { value: 0 } };
  const inkScene = fs(new THREE.ShaderMaterial({ uniforms: inkU, vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader: `uniform sampler2D col, nd; uniform vec2 res; uniform vec2 rayScale; uniform float cinematic, px, halation, film, sat, vig, flash, strength, crease, printGrain; uniform vec3 ink, lift, gain; varying vec2 vUv;
    uniform sampler2D lutMap, prior;
    uniform float resolveWeight;
    uniform mat4 toPrevious;
    uniform vec3 airColor,viewUp;
    uniform vec2 keyUV;
    uniform float gradeMix,wet,air,eyeY;
    vec3 filmColor(vec3 c){
      vec3 p=clamp(c,0.,1.)*16.;
      float b=floor(p.b);
      vec2 u=vec2(p.r+.5,p.g+.5+b*17.)/vec2(17.,289.);
      return mix(texture2D(lutMap,u).rgb,texture2D(lutMap,u+vec2(0.,1./17.)).rgb,fract(p.b));
    }
    // March a reflected view ray only for uncovered ground pixels in rain.
    vec3 puddle(vec2 uv, vec3 c){
      vec4 here=texture2D(nd,uv);
      if(here.a>.001&&dot(here.rgb,here.rgb)>.01)return c;
      vec3 rd=vec3((uv-.5)*rayScale,-1.);
      float down=dot(rd,viewUp);
      if(down>=-.035)return c;
      vec3 origin=rd*((.004-eyeY)/down);
      if(origin.z>-.12||origin.z< -12.)return c;
      vec3 ray=reflect(normalize(rd),viewUp);
      for(int j=1;j<=14;j++){
        float t=.034*float(j*j);
        vec3 point=origin+ray*t;
        if(point.z>=-.05)break;
        vec2 q=.5+point.xy/(-point.z*rayScale);
        if(any(lessThan(q,vec2(.002)))||any(greaterThan(q,vec2(.998))))break;
        float z=texture2D(nd,q).a;
        if(z>.05&&abs(z+point.z)<.08+.12*t){
          float strength=.19*(1.-smoothstep(.14,.67,-down))*(1.-smoothstep(2.,6.,t));
          return mix(c,texture2D(col,q).rgb,strength);
        }
      }
      return c;
    }
    // Reconstruct local view-space offsets from the normal/depth pass.
    float cavity(vec2 uv, out vec3 bounce){
      bounce=vec3(0.);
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
        float localWeight=max(0.,dot(normal,d)/dist-.16)*(1.-smoothstep(.016,.105,dist));
        occ+=localWeight;
        if(localWeight>.01 && j%3==0){
          float facing=max(0.,dot(tap.rgb*2.-1.,-d)/dist);
          bounce+=min(texture2D(col,uv+off).rgb,vec3(1.))*localWeight*facing*.055;
        }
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
      if(cinematic>.5){
        vec3 reflected;
        float ao=cavity(vUv,reflected);
        c=c*ao+min(reflected,vec3(.052))*(.22+min(c,vec3(.8)));
      }
      if(wet>.5)c=puddle(vUv,c);
      if(air>0.){
        float depth=texture2D(nd,vUv).a;
        float beam=exp(-2.4*length((vUv-keyUV)*vec2(.65,1.)));
        float mist=depth>.01?smoothstep(1.5,13.,depth):0.;
        c=mix(c,airColor,air*mist*(1.+beam));
      }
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
      if(gradeMix>0.)c=mix(c,filmColor(c),gradeMix);
      if(printGrain > 0.) {
        vec2 p = floor(vUv * vec2(810.,1440.));
        float grain = fract(52.9829189 * fract(dot(p, vec2(.06711056,.00583715)))) - .5;
        c *= 1. + printGrain * grain;
      }
      vec2 q = vUv-.5; c *= 1. - vig*dot(q*vec2(1.,.75), q*vec2(1.,.75))*2.2;
      c = mix(c, vec3(1.), flash);
      float depthNow=texture2D(nd,vUv).a;
      if(resolveWeight>0.&&depthNow>.03){
        vec4 old=toPrevious*vec4((vUv-.5)*rayScale*depthNow,-depthNow,1.);
        vec2 uv=.5+.5*old.xy/max(old.w,.001);
        if(old.w>.03&&all(greaterThan(uv,vec2(0.)))&&all(lessThan(uv,vec2(1.)))){
          vec4 prev=texture2D(prior,uv);
          float change=length(prev.rgb-c);
          float stable=(1.-smoothstep(.006,.022,abs(prev.a-old.w)/old.w))*(1.-smoothstep(.055,.23,change));
          c=mix(c,clamp(prev.rgb,c-.078,c+.078),resolveWeight*stable);
        }
      }
      gl_FragColor = vec4(c,depthNow); }` }));
  const dofU = { breathe:{value:0},shutter:{value:0},src: { value: rtInk.texture }, nd: { value: rtNd.texture }, res: { value: new THREE.Vector2(W, H) }, focus: { value: 5 }, cinf: { value: 0 }, near: { value: 1 } };
  const dofScene = fs(new THREE.ShaderMaterial({ uniforms: dofU, vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader: `uniform sampler2D src, nd; uniform vec2 res; uniform float focus, cinf, near, breathe, shutter; varying vec2 vUv;
    float coc(vec2 uv){ float d = texture2D(nd, uv).a; if (d <= 0.) d = 2000.; float k = 1. - focus/d; return k > 0. ? cinf*k : min(-k*cinf*near, cinf*1.4); }
    void main(){
      vec2 uv=(vUv-.5)/(1.+breathe)+.5;
      float c0=cinf<.5?0.:coc(uv);
      vec2 trail=vec2(shutter/res.x,0.);
      if(c0<.6){
        vec3 sharp=texture2D(src,uv).rgb;
        if(abs(shutter)>.1)sharp=.5*sharp+.25*(texture2D(src,uv-trail).rgb+texture2D(src,uv+trail).rgb);
        gl_FragColor=linearToOutputTexel(vec4(sharp,1.));return;
      }
      int taps=c0<1.25?12:(c0<2.4?24:48);
      vec3 acc = vec3(0.); float wsum = 0.;
      for (int i=0;i<48;i++){ float fi = float(i); if(i>=taps)break;float r = sqrt((fi+.5)/float(taps)); float a = fi*2.39996;
        vec2 o = vec2(cos(a), sin(a))*r*c0/res+trail*sin(a*3.); float cs = coc(uv+o);
        float w = smoothstep(r*c0-1.5, r*c0+.5, cs + .5);
        acc += texture2D(src, uv+o).rgb*w; wsum += w; }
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
    inkU.lutMap.value=look.lut??null;
    inkU.gradeMix.value=look.lut?THREE.MathUtils.clamp(look.gradeMix??1,0,1):0;
    inkU.wet.value=look.wetReflection?1:0;
    inkU.air.value=look.air??0;
    if(look.airColor)inkU.airColor.value.copy(look.airColor);
    if(look.keyUV)inkU.keyUV.value.copy(look.keyUV);
    inkU.viewUp.value.set(0,1,0).transformDirection(camera.matrixWorldInverse);
    inkU.eyeY.value=camera.matrixWorld.elements[13];
    inkU.cinematic.value=look.cinematic&&camera.isPerspectiveCamera?1:0;
    inkU.rayScale.value.set(2/camera.projectionMatrix.elements[0],2/camera.projectionMatrix.elements[5]);
    inkU.film.value = look.film ?? 0;
    inkU.sat.value = look.sat ?? 1.08;
    inkU.printGrain.value = look.printGrain ?? 0;
    inkU.gain.value.set(look.gain || '#ffffff').multiplyScalar(look.exposure??1);
    inkU.lift.value.set(look.lift || '#000000');
    inkU.vig.value = look.vig ?? .22;
    inkU.flash.value = look.debug === 'ink' ? -1 : (look.flash ?? 0);
    inkU.prior.value=null;
    inkU.resolveWeight.value=0;
    if(look.historyPass){
      previous??=rtInk.clone();
      priorProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      renderer.setRenderTarget(previous);
      renderer.render(inkScene,fsCam);
      renderer.setRenderTarget(null);
      return;
    }
    if(previous&&look.temporal){
      inkU.prior.value=previous.texture;
      inkU.toPrevious.value.multiplyMatrices(priorProjection,camera.matrixWorld);
      inkU.resolveWeight.value=.34;
    }
    renderer.setRenderTarget(rtInk);
    renderer.render(inkScene, fsCam);
    dofU.breathe.value=look.breathing??0;
    dofU.shutter.value=THREE.MathUtils.clamp(look.shutter??0,-3,3)*W/1080;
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


