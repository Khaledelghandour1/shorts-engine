import { THREE, m, mat, shade } from './kit.js';
// Shell fur: the same surface drawn many times, each layer a little further out, keeping only the pixels inside a strand.
export const FUR = { shells: 18 };
const HASH = `float fh(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}`;

export function furry(geo, color, p, r, s = 1, { len = 0.06, density = 88 } = {}) {
  const S = Array.isArray(s) ? s : [s, s, s], skin = m(geo, mat(shade(color, len < 0.03 ? -0.08 : -0.3), { roughness: 1 }), p, r, S);
  if (!FUR.shells) { skin.material.color.set(color); return skin; }
  const M = new THREE.MeshLambertMaterial({ color });
  M.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uLen: { value: len }, uLo: { value: len < 0.03 ? 0.86 : 0.6 }, uN: { value: FUR.shells }, uDen: { value: density }, uS: { value: new THREE.Vector3(...S) } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uLen,uN; uniform vec3 uS; varying float vH; varying vec3 vP;')
      .replace('#include <begin_vertex>', `vH=(uN-float(gl_InstanceID))/uN; vP=position*uS; vec3 nw=normalize(normal/uS), q=vP*8.;
        vec3 comb=vec3(sin(q.y+q.z*1.7),-1.1+sin(q.x*1.3+q.z),sin(q.x+q.y*1.9)); comb-=nw*dot(comb,nw);
        vec3 transformed=position+(nw*vH+comb*.55*vH*vH)*uLen/uS;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uDen,uLo; varying float vH; varying vec3 vP; ${HASH}`)
      .replace('#include <color_fragment>', `vec3 g=vP*uDen, id=floor(g); float a=fh(id), b=fh(id+7.3), c=fh(id+3.1);
        float d=length(fract(g)-.5-(vec3(a,b,c)-.5)*.5)*2., L=.6+.4*a; if(d>1.25*(1.-vH/L)) discard;
        float clump=.5+.5*sin(vP.x*13.+sin(vP.y*11.)*2.+vP.z*9.);
        diffuseColor.rgb*=mix(uLo,1.2,vH)*(.88+.16*b+.1*clump);`)
      .replace('#include <opaque_fragment>', `float rim=pow(1.-saturate(dot(normalize(normal),normalize(vViewPosition))),2.5); outgoingLight+=diffuseColor.rgb*rim*vH*1.1;\n#include <opaque_fragment>`);
  };
  M.customProgramCacheKey = () => 'fur';
  const shells = new THREE.InstancedMesh(geo, M, FUR.shells), I = new THREE.Matrix4();
  for (let i = 0; i < FUR.shells; i++) shells.setMatrixAt(i, I);
  shells.castShadow = false; shells.receiveShadow = true; shells.frustumCulled = false; skin.add(shells); return skin;
}
