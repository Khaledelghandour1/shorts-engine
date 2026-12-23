// The finishing pass: soft focus behind the subject, gentle glow, colour grade and vignette.
import { THREE } from './kit.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

export class Look {
  constructor(R, W, H, glow) {
    this.R = R; this.glow = glow; const type = THREE.HalfFloatType;
    this.main = new THREE.WebGLRenderTarget(W, H, { type, samples: 4, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) });
    const w = W >> 2, h = H >> 2; this.a = new THREE.WebGLRenderTarget(w, h, { type, depthBuffer: false }); this.b = this.a.clone();
    const mk = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ uniforms, fragmentShader, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', depthTest: false, depthWrite: false, toneMapped: false });
    this.bright = mk('varying vec2 vUv; uniform sampler2D t; uniform vec2 px; void main(){ vec3 c=vec3(0.); for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) c+=min(texture2D(t,vUv+vec2(x,y)*px*1.3).rgb,vec3(3.)); c/=9.; float l=dot(c,vec3(.3,.6,.1)); gl_FragColor=vec4(c*smoothstep(.55,1.5,l),1.); }', { t: { value: this.main.texture }, px: { value: new THREE.Vector2(1 / W, 1 / H) } });
    this.blur = mk('varying vec2 vUv; uniform sampler2D t; uniform vec2 d; void main(){ vec3 c=vec3(0.); float s=0.; for(int i=-7;i<=7;i++){ float w=exp(-float(i*i)/22.); c+=texture2D(t,vUv+d*float(i)).rgb*w; s+=w; } gl_FragColor=vec4(c/s,1.); }', { t: { value: null }, d: { value: new THREE.Vector2() } });
    this.final = mk(`varying vec2 vUv; uniform sampler2D t,g,z; uniform vec2 px; uniform float near,far,focus,blur,glow;
      float dist(vec2 u){ float d=texture2D(z,u).r*2.-1.; return 2.*near*far/(far+near-d*(far-near)); }
      float coc(float d){ return clamp((d-focus-.55)/max(d,.1)*2.1,0.,1.)*blur; }
      vec3 tone(vec3 c){ const float A=.76,D=.15; float x=min(c.r,min(c.g,c.b)), o=x<.08?x-6.25*x*x:.04; c-=o; float p=max(c.r,max(c.g,c.b)); if(p<A) return c; float d=1.-A, n=1.-d*d/(p+d-A); c*=n/p; return mix(c,vec3(n),1.-1./(D*(p-n)+1.)); }
      void main(){ float r=coc(dist(vUv)); vec3 c=texture2D(t,vUv).rgb;
        if(r>.6){ vec3 s=c; float w=1., a=6.283*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))); for(int i=1;i<=26;i++){ float q=sqrt(float(i)/26.), th=a+float(i)*2.39996; vec2 u=vUv+vec2(cos(th),sin(th))*q*r*px; float k=smoothstep(-1.,1.,coc(dist(u))-q*r*.6); vec3 v=min(texture2D(t,u).rgb,vec3(4.)); float b=k*(1.+.6*max(v.r,max(v.g,v.b))); s+=v*b; w+=b; } c=s/w; }
        c+=texture2D(g,vUv).rgb*glow; c*=.88; c=tone(c); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,1.07); c=mix(c,c*c*(3.-2.*c),.16); c*=mix(vec3(.985,.985,1.02),vec3(1.02,1.003,.975),l);
        vec2 e=(vUv-.5)*vec2(.85,1.); c*=1.-.26*smoothstep(.28,.72,length(e)); gl_FragColor=linearToOutputTexel(vec4(max(c,0.),1.)); }`,
      { t: { value: this.main.texture }, g: { value: this.a.texture }, z: { value: this.main.depthTexture }, px: { value: new THREE.Vector2(1 / W, 1 / H) }, near: { value: 0.1 }, far: { value: 160 }, focus: { value: 4 }, blur: { value: 0 }, glow: { value: glow } });
    this.quad = new FullScreenQuad(); this.W = W;
  }
  #pass(material, target) { this.quad.material = material; this.R.setRenderTarget(target); this.quad.render(this.R); }
  /** `focus`: distance that is sharp. `depth`: 0 to 1, how much the background softens. */
  render(scene, camera, focus, depth) {
    const { R, blur } = this; R.setRenderTarget(this.main); R.clear(); R.render(scene, camera); const u = this.final.uniforms, d = this.a;
    this.#pass(this.bright, this.a); for (const k of [1, 2.2]) { blur.uniforms.t.value = this.a.texture; blur.uniforms.d.value.set(k / d.width, 0); this.#pass(blur, this.b); blur.uniforms.t.value = this.b.texture; blur.uniforms.d.value.set(0, k / d.height); this.#pass(blur, this.a); }
    u.near.value = camera.near; u.far.value = camera.far; u.focus.value = focus; u.blur.value = depth * this.W * 0.02; this.#pass(this.final, null);
  }
}
