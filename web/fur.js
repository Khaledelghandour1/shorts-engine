import { THREE, m, mat, shade } from './kit.js';
// Shell fur: the same surface drawn many times, each layer a little further out, keeping only the pixels inside a strand.
// Strand edges fade through multisampling, so the coat looks soft instead of speckled.
export const FUR = { shells: 18 };
const HASH = `float fh(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}`;
const NEAR = 'uniform vec3 uOff; uniform vec4 uBald[3];';

/** `bald`: spheres [x,y,z,r] where the coat gets short, such as around the eyes. `tint`: { at:[x,y,z,r], color } blends into a second colour. Both use the parent's space. */
export function furry(geo, color, p, r, s = 1, { len = 0.06, density = 105, bald = [], tint } = {}) {
  const S = Array.isArray(s) ? s : [s, s, s], short = len < 0.035, skin = m(geo, mat(shade(color, short ? -0.04 : -0.16), { roughness: 1 }), p, r, S);
  if (tint) { // the skin under the coat changes colour in the same place
    const u = { uTint: { value: new THREE.Vector4(...tint.at) }, uTintC: { value: new THREE.Color(shade(tint.color, -0.06)) }, uOff: { value: new THREE.Vector3(...(p ?? [0, 0, 0])) }, uS: { value: new THREE.Vector3(...S) } };
    skin.material.onBeforeCompile = sh => { Object.assign(sh.uniforms, u); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uOff,uS; varying vec3 vHp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHp=position*uS+uOff;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uTint; uniform vec3 uTintC; varying vec3 vHp;').replace('#include <color_fragment>', 'diffuseColor.rgb=mix(diffuseColor.rgb,uTintC,smoothstep(uTint.w*1.18,uTint.w*.86,distance(vHp,uTint.xyz)));'); };
    skin.material.customProgramCacheKey = () => 'tinted';
  }
  if (!FUR.shells) { skin.material.color.set(color); return skin; }
  const M = new THREE.MeshLambertMaterial({ color, alphaToCoverage: true }), U = {
    uLen: { value: len }, uLo: { value: short ? 0.88 : 0.68 }, uN: { value: FUR.shells }, uDen: { value: density }, uS: { value: new THREE.Vector3(...S) }, uOff: { value: new THREE.Vector3(...(p ?? [0, 0, 0])) },
    uBald: { value: [0, 1, 2].map(i => new THREE.Vector4(...(bald[i] ?? [99, 99, 99, 0.01]))) }, uTint: { value: new THREE.Vector4(...(tint?.at ?? [99, 99, 99, 0.01])) }, uTintC: { value: new THREE.Color(tint?.color ?? color) } };
  M.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nuniform float uLen,uN; uniform vec3 uS; varying float vH; varying vec3 vP; ${NEAR}`)
      .replace('#include <begin_vertex>', `vH=(uN-float(gl_InstanceID))/uN; vP=position*uS; vec3 nw=normalize(normal/uS), q=vP*8., hp=vP+uOff; float k=1.;
        for(int i=0;i<3;i++) k=min(k,smoothstep(uBald[i].w*.92,uBald[i].w*1.75,distance(hp,uBald[i].xyz)));
        vec3 comb=vec3(sin(q.y*.8+q.z*1.3)*.7,-1.15+.5*sin(q.x*.9+q.z),.6*sin(q.x*.8+q.y*1.2)); comb-=nw*dot(comb,nw);
        vec3 transformed=position+(nw*vH+comb*.62*vH*vH)*uLen*mix(.12,1.,k)*(.86+.14*sin(vP.x*17.+vP.y*13.+vP.z*19.))/uS;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uDen,uLo; uniform vec4 uTint; uniform vec3 uTintC; varying float vH; varying vec3 vP; ${NEAR} ${HASH}`)
      .replace('#include <color_fragment>', `vec3 g=mat3(.36,.48,-.8,-.8,.6,0.,.48,.64,.6)*vP*uDen; g+=.55*sin(g.yzx*.37)+.4*sin(g.zxy*.83); vec3 id=floor(g); float a=fh(id), b=fh(id+7.3), c=fh(id+3.1), px=length(fwidth(vP))*uDen;
        float d=length(fract(g)-.5-(vec3(a,b,c)-.5)*.5)*2., L=.66+.34*a, edge=1.45*(1.-vH/L), soft=clamp(px*1.1,.12,1.4);
        diffuseColor.a=smoothstep(-soft,soft,edge-d); if(diffuseColor.a<.06) discard;
        vec3 hp=vP+uOff; float n=sin(hp.x*31.+hp.y*17.)*sin(hp.y*29.-hp.z*23.); diffuseColor.rgb=mix(diffuseColor.rgb,uTintC,smoothstep(uTint.w*1.18,uTint.w*.86,distance(hp,uTint.xyz)+n*.012));
        float clump=.5+.5*sin(vP.x*9.+sin(vP.y*8.)*2.+vP.z*7.), fine=mix(1.,.9+.2*b,smoothstep(1.6,.4,px));
        diffuseColor.rgb*=mix(uLo,1.12,smoothstep(0.,.9,vH))*fine*(.95+.07*clump);`)
      .replace('#include <opaque_fragment>', `float ndv=saturate(dot(normalize(normal),normalize(vViewPosition))); outgoingLight+=diffuseColor.rgb*(pow(1.-ndv,2.2)*vH*.85+pow(1.-ndv,1.2)*.07);\n#include <opaque_fragment>`);
  };
  M.customProgramCacheKey = () => 'fur';
  const shells = new THREE.InstancedMesh(geo, M, FUR.shells), I = new THREE.Matrix4();
  for (let i = 0; i < FUR.shells; i++) shells.setMatrixAt(i, I);
  shells.castShadow = false; shells.receiveShadow = true; shells.frustumCulled = false; skin.add(shells); return skin;
}
