// Dark gold looks brown. So sunlight stays gold where it is strong, close to the sun, and turns to the page's own deep blue as it fades.
const dusk = /* glsl */ `uniform vec3 uDusk; uniform vec2 uTurn;
vec3 dusk(vec3 c, float reach){ float l = dot(c, vec3(.3,.55,.15)); return mix(c, l*uDusk, 1.-smoothstep(uTurn.x, uTurn.y, l*reach)); }
`;
// The letters are one flat drawing pushed into depth, so a ray only has to be followed through that drawing.
export const common = /* glsl */ `
precision highp float;
uniform sampler2D uSdf; uniform vec4 uBox; uniform float uHalf, uTop;
uniform vec3 uSun, uSunCol; uniform float uSunPow, uSunR, uDay, uHaze, uTime;
uniform sampler2D uFilm, uFilmSoft; uniform vec4 uScreen; uniform float uScreenZ, uOn;
const float PI = 3.14159265; const vec3 SKY0 = vec3(.006,.012,.030);
uniform sampler2D uGrain; uniform float uNameUp, uHalo, uGlow, uNameY, uSplit, uStreak, uSet;
const vec3 BLUE = vec3(.018,.20,1.);
vec4 grit(vec2 p){ return texture(uGrain, p); }
float sd(vec2 q){ vec2 u = (q-uBox.xy)/uBox.zw, c = clamp(u, 0., 1.), o = (u-c)*uBox.zw; float d = texture(uSdf, c).r; return sqrt(d*d+dot(o,o)); } // distance to the nearest letter edge, the same inside and out
float outside(vec2 q){ vec2 u = (q-uBox.xy)/uBox.zw; return any(lessThan(u, vec2(0.))) || any(greaterThan(u, vec2(1.))) ? sd(q) : texture(uSdf, u).r; } // below zero inside a letter
// How much of a round light of angular width w is visible from p in direction d, up to distance tmax.
float seen(vec3 p, vec3 d, float tmax, float w){
  float dz = abs(d.z) < 1e-4 ? 1e-4 : d.z, a = (-uHalf-p.z)/dz, b = (uHalf-p.z)/dz;
  float jit = JITTER*fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715)))); float t = max(min(a,b), 0.), t1 = min(max(a,b), tmax);
  if (d.y > 1e-4) t1 = min(t1, (uTop+.4-p.y)/d.y);
  if (t1 <= t) return 1.;
  float v = 1., k = 1./max(length(d.xy), .03), small = (t1-t)*.018+.004; t += small*jit*2.;
  for (int i=0;i<STEPS;i++){
    float s = sd(p.xy+d.xy*t); v = min(v, .5+.5*s/max(w*t, .006));
    if (v <= 0. || t >= t1) break;
    t = min(t+max(s*k*(.8+.15*jit), small), t1);
  }
  return smoothstep(0., 1., v);
}
// Light scattered by haze between the eye and a surface, for a point light. Exact for thin haze.
float airlight(vec3 ro, vec3 rd, float len){
  vec3 q = uSun-ro; float b = dot(q, rd), h = sqrt(max(dot(q,q)-b*b, .0004)+uSunR*uSunR*.5);
  return (atan((len-b)/h)+atan(b/h))/h;
}
// Electric blue in the air around the name: brightest where the eye's line passes closest to a letter.
vec3 halo(vec3 ro, vec3 rd, float len){
  if (uGlow <= .001) return vec3(0);
  float t = clamp(-ro.z/(abs(rd.z) < 1e-4 ? -1e-4 : rd.z), 0., len); vec3 q = ro+rd*t; float s = max(sd(q.xy), 0.), z = max(abs(q.z)-uHalf, 0.), d = sqrt(s*s+z*z);
  return BLUE*uGlow*uHalo*(.27*exp(-d*7.5)+.062*exp(-d*1.8)+.009/(1.+d*d*.55));
}
vec3 screenLight(vec3 p, vec3 n){
  if (uOn <= .001) return vec3(0);
  vec3 c = vec3(clamp(p.x, uScreen.x-uScreen.z*.4, uScreen.x+uScreen.z*.4), uScreen.y, uScreenZ), v = c-p; float d2 = dot(v,v); v /= sqrt(d2);
  vec3 col = texture(uFilmSoft, vec2(.5+(c.x-uScreen.x)/uScreen.z, .5)).rgb; col = pow(col, vec3(2.2));
  return col*uOn*uScreen.z*uScreen.w*.9*max(-v.z, 0.)*max(dot(n,v), 0.)/(d2+6.);
}
`;

export const letterVert = `varying vec3 vP, vN; void main(){ vec4 w = modelMatrix*vec4(position,1.); vP = w.xyz; vN = normalize(mat3(modelMatrix)*normal); gl_Position = projectionMatrix*viewMatrix*w; }`;
export const letterFrag = `#define JITTER 0.
` + common + /* glsl */ `
varying vec3 vP, vN; uniform vec3 uBrand; uniform vec2 uRes; uniform float uLit;
void main(){
  vec3 n = normalize(vN), V = cameraPosition-vP; float len = length(V); V /= len;
  if (abs(n.z) < .3) { float e = .075; vec2 g = vec2(sd(vP.xy+vec2(e,0))-sd(vP.xy-vec2(e,0)), sd(vP.xy+vec2(0,e))-sd(vP.xy-vec2(0,e))); if (dot(g,g) > 4e-4) { g = normalize(g); float k = smoothstep(.1, .6, dot(g, normalize(n.xy))); n = normalize(vec3(mix(normalize(n.xy), g, k)*max(length(n.xy), .7), n.z)); } }
  vec2 gp = abs(n.z) > .5 ? vP.xy : abs(n.x) > abs(n.y) ? vP.zy : vP.xz; float grain = grit(gp*.21+.3).r, fine = grit(gp*1.7).b;
  vec3 alb = vec3(.62,.6,.57)*(.82+.22*grain+.07*fine);
  vec3 L = uSun-vP; float d = length(L); L /= d; float nl = max(dot(n,L), 0.), E = uSunPow/(d*d+.15);
  float sh = nl > 0. ? seen(vP+n*.085+L*.05, L, d, uSunR/d) : 0.;
  vec3 H = normalize(L+V); float sp = pow(max(dot(n,H),0.), 38.)*.55*(.7+.6*grain);
  vec3 col = uSunCol*E*sh*(alb*nl/PI*1.9+sp*nl);
  // Once the sun is the dot, it sits level with the letters: warm light close by, fading along the name, with no hard patches.
  if (uSet > 0.) { float hug = 1./(1.+d*d*1.5); col = mix(col, uSunCol*alb*uSunPow*(.4+.6*nl)*hug*hug*(1.-smoothstep(.55, .95, n.z))*.45, uSet); }
  // Light bounced back off the lit floor, strongest low down, and the first blue of the sky.
  float fd = length(vec2(vP.x-uSun.x, vP.z-uSun.z)), fl = uSunPow*.03*max(uSun.y,.1)/(fd*fd+uSun.y*uSun.y+1.);
  col += uSunCol*alb*fl*(.65-.35*n.y)*exp(-vP.y*.45)*(n.z > .5 ? smoothstep(-6., 5., uSun.z)*.8+.2 : 1.);
  col += alb*vec3(.06,.12,.30)*uDay*(.2+.6*max(n.y*.6+.4,0.));
  col += alb*screenLight(vP, n)*1.2;
  float ao = mix(.6, 1., smoothstep(0., 1.2, vP.y)); col *= ao;
  // The glow: a bright line along the front edge, soft light across the face, falling away down the sides.
  float inside = max(-sd(vP.xy), 0.), front = smoothstep(.55, .95, n.z), edge = exp(-inside*15.), lip = exp(-max(uHalf-vP.z, 0.)*3.2);
  vec3 tone = mix(vec3(.026,.215,.92), vec3(.74,.83,.97)*uNameUp, smoothstep(uSplit-.05, uSplit+.05, vP.y));
  col += uGlow*(front*(tone*.5+BLUE*.16*edge+vec3(.22,.55,1.)*exp(-inside*46.)*.34)+(1.-front)*(BLUE*(1.15*lip+.10)+vec3(.25,.55,1.)*exp(-max(uHalf-vP.z, 0.)*24.)*1.1));
  col += halo(cameraPosition, -V, len)*.08;
  // Taranger is exactly the blue of the site's buttons once the sun has settled: no haze or corner shading over it (undoes the last lines of finalFrag).
  float air = airlight(cameraPosition, -V, len), k = front*uSet*(1.-smoothstep(uSplit-.05, uSplit+.05, vP.y));
  vec2 q = (gl_FragCoord.xy/uRes-.5)*vec2(min(uRes.x/uRes.y, 1.6)/1.6, 1.); float corner = 1.-.55*smoothstep(.25, .95, length(q)*1.25);
  col = mix(col, uBrand/corner*uLit, k); air *= 1.-k;
  gl_FragColor = vec4(col, -air-1e-4);
}`;

export const floorFrag = `#define JITTER 1.
` + common + dusk + /* glsl */ `
varying vec3 vP, vN; uniform vec3 uBrandLow, uNilsLow;
void main(){
  vec3 V = cameraPosition-vP; float len = length(V); V /= len;
  float big = grit(vP.xz*.021+.13).r, mid = grit(vP.xz*.13+.4).g, fine = grit(vP.xz*.9).b;
  vec3 alb = vec3(.36,.355,.36)*(.62+.5*big+.22*mid+.12*fine); float gloss = clamp(.35+.9*big-.35*mid, .15, 1.);
  vec3 n = normalize(vec3((mid-.45)*.018+(fine-.5)*.02, 1., (big-.45)*.018+(fine-.5)*.02));
  vec3 L = uSun-vP; float d = length(L); L /= d; float nl = max(L.y, 0.); nl = nl/(nl+.22)*.78+nl*.22; float E = uSunPow/(d*d*.8+d*.6+.15);
  float sh = seen(vP+vec3(0,.004,0), L, d, uSunR/d);
  vec3 col = uSunCol*E*sh*alb*nl/PI*2.2;
  // Polished floor: a soft streak from the light, and dim reflections of the letters and the screen.
  vec3 R = reflect(-V, n); float fr = .035+.75*pow(1.-max(V.y,0.), 5.);
  vec3 Rs = normalize(vec3(R.x, R.y, R.z)); float cosr = max(dot(Rs, L), 0.);
  col += uSunCol*sh*fr*gloss*E*(pow(cosr, 90.)*2.6+pow(cosr, 900.)*14.)*uStreak;
  float hide = 1.-seen(vP+vec3(0,.004,0), R, 60., .035+.05*(1.-gloss));
  col += -fr*gloss*hide*col*.8;
  float fd = length(vec2(vP.x-uSun.x, vP.z)); 
  col += hide*fr*gloss*uSunCol*uSunPow*.012*smoothstep(-2., 6., uSun.z)/(1.+dot(uSun,uSun)*.02);
  col = dusk(col, .5);
  if (uOn > .001) {
    float t = (uScreenZ-vP.z)/(abs(R.z) < 1e-4 ? -1e-4 : R.z); vec3 h = vP+R*t; vec2 u = vec2((h.x-uScreen.x)/uScreen.z, (h.y-uScreen.y)/uScreen.w)+.5;
    if (t > 0.) {
      float soft = clamp(t*.06*(1.3-gloss*.6), .02, 1.); vec2 m = smoothstep(vec2(-soft*.35), vec2(soft*.35), u)*smoothstep(vec2(-soft*.35), vec2(soft*.35), 1.-u);
      vec3 r = mix(texture(uFilm, clamp(u,0.,1.)).rgb, texture(uFilmSoft, clamp(u,.03,.97)).rgb, smoothstep(.02,.22,soft)); r = pow(r, vec3(2.2));
      col += r*uOn*m.x*m.y*(fr*1.5+.12)*gloss*1.5;
    }
    col += alb*screenLight(vP, vec3(0,1,0))*2.4*mix(1., seen(vP+vec3(0,.01,0), normalize(vec3(uScreen.x, uScreen.y, uScreenZ)-vP), 80., .16), step(-1., vP.z));
  }
  // The name lights the floor, and shows in its polish.
  if (uGlow > .001) {
    float s = max(sd(vec2(vP.x, uNameY+.45)), 0.), d2 = s*s+vP.z*vP.z; col += alb*BLUE*uGlow*uHalo*1.05/(1.+d2*.42);
    // A mirror image of the name in its own colours, blurred and smeared the way a worn, polished floor does it: clearest where it meets the floor, softer the higher the letter.
    vec3 M = reflect(-V, normalize(mix(vec3(0,1,0), n, .4))); float z = abs(M.z) < 1e-4 ? -1e-4 : M.z, t = (uHalf-vP.z)/z;
    if (t > 0. && vP.z > uHalf) {
      vec3 q = vP+M*t; float up = max(q.y, 0.), w = .030+up*.062, smear = .040+up*.090, shine = min(fr*1.8, 1.)*min(uGlow, 1.);
      float j = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715)))), sum = 0., glow = 0.; vec2 ink = vec2(0.); // Taranger, Nils
      for (int i=0;i<9;i++) {
        float o = (float(i)+j)/4.5-1., k = exp(-o*o*2.2), y = q.y+o*smear, e = outside(vec2(q.x, y)), g = max(e, 0.), nils = smoothstep(uSplit-.1, uSplit+.1, y);
        ink += k*(1.-smoothstep(-w, w, e))*vec2(1.-nils, nils); glow += k*(.27*exp(-g*7.5)+.062*exp(-g*1.8))*mix(.4, .1, nils); sum += k;
      }
      col += BLUE*uGlow*uHalo*shine*glow/sum; // the same glow as the letters have, dimmed as much as they are
      ink *= shine*(.7+.3*gloss)/sum; col = mix(col, mix(uBrandLow, BLUE*.42, .6), ink.x*mix(.95, .6, smoothstep(.3, uSplit, up))); col = mix(col, mix(uNilsLow, uBrandLow, .45), ink.y*.2);
      // The sun is in the polish too: faint, because the name stands in its way.
      vec2 c = (vP+M*((uSun.z-vP.z)/z)).xy-uSun.xy; float a = length(c/vec2(uSunR*1.3+.05, uSunR*1.3+.05+smear*.3));
      col += vec3(1.,.87,.74)*uSet*shine*(.7+.3*gloss)*.105*(exp(-a*a*.9)+.22*exp(-a*.8));
    }
  }
  col += alb*vec3(.05,.10,.25)*uDay*.34*(.4+.6*sh);
  col += vec3(.008,.016,.04)*uDay*fr*1.6;
  col = mix(col, SKY0*uDay, 1.-exp(-len*len*.0009));
  col += halo(cameraPosition, -V, len);
  gl_FragColor = vec4(col, airlight(cameraPosition, -V, len)+1e-4);
}`;

export const skyFrag = `#define JITTER 0.
` + common + /* glsl */ `
varying vec3 vP, vN;
void main(){
  vec3 rd = normalize(vP-cameraPosition); float h = max(rd.y, 0.);
  vec3 col = uDay*SKY0*exp(-h*3.2)+halo(cameraPosition, rd, 90.);
  gl_FragColor = vec4(col, airlight(cameraPosition, rd, 90.)+1e-4);
}`;

export const sunFrag = `precision highp float; varying vec3 vP, vN; uniform vec3 uSunCol; uniform float uSunGlow; void main(){ float f = max(dot(normalize(vN), normalize(cameraPosition-vP)), 0.); gl_FragColor = vec4(mix(uSunCol, vec3(1.,.93,.82), .35+.5*f)*uSunGlow*(.35+.65*f), 1.); }`;

export const screenFrag = `#define JITTER 0.
` + common + /* glsl */ `
varying vec3 vP, vN; varying vec2 vUv;
void main(){
  vec2 u = vUv; float len = length(cameraPosition-vP); vec3 rd = normalize(vP-cameraPosition);
  vec3 film = pow(texture(uFilm, u).rgb, vec3(2.2)), soft = pow(texture(uFilmSoft, u).rgb, vec3(2.2));
  float warm = smoothstep(0., .55, uOn), sharp = smoothstep(.35, 1., uOn);
  vec3 col = mix(soft, film, sharp)*warm*1.35;
  float edge = smoothstep(.0, .012, min(min(u.x,1.-u.x)*uScreen.z/uScreen.w, min(u.y,1.-u.y)));
  col = mix(vec3(.004)*(1.+uDay*3.), col, edge)+vec3(.0012,.0016,.0026)*uDay;
  gl_FragColor = vec4(col, airlight(cameraPosition, rd, len)*mix(1., .2, warm)+1e-4);
}`;
export const screenVert = `varying vec3 vP, vN; varying vec2 vUv; void main(){ vUv = uv; vec4 w = modelMatrix*vec4(position,1.); vP = w.xyz; vN = normal; gl_Position = projectionMatrix*viewMatrix*w; }`;

export const quadVert = `varying vec2 vUv; void main(){ vUv = position.xy*.5+.5; gl_Position = vec4(position.xy, 0., 1.); }`;
// Light shafts: each point looks back towards the light and counts how often a letter is in the way.
export const shaftFrag = /* glsl */ `
precision highp float; varying vec2 vUv; uniform sampler2D uScene; uniform vec2 uSunAt; uniform float uSunIn, uFrame;
float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
void main(){
  float j = hash(gl_FragCoord.xy+uFrame*7.13), s = 0., w = 0.; vec2 d = (uSunAt-vUv);
  for (int i=0;i<SHAFTS;i++){ float t = (float(i)+j)/float(SHAFTS), k = 1.-t*.35; vec2 q = vUv+d*t; float a = texture2D(uScene, clamp(q,0.,1.)).a; s += k*smoothstep(-.0005,.0005,a); w += k; }
  gl_FragColor = vec4(vec3(mix(1., s/w, uSunIn)), 1.);
}`;
export const finalFrag = /* glsl */ `
precision highp float; varying vec2 vUv; uniform sampler2D uScene, uShaft; uniform vec3 uSunCol; uniform float uHaze, uExposure, uFrame, uAspect, uFade, uVignette; uniform vec2 uPx;
` + dusk + /* glsl */ `float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
vec3 film(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14), 0., 1.); }
void main(){
  vec4 s = texture2D(uScene, vUv); float sh = 0.; for(int i=0;i<4;i++){ vec2 o = vec2(i<2?-1.:1., (i==0||i==2)?-1.:1.); sh += texture2D(uShaft, vUv+o*uPx*1.5).r*.25; }
  float air = abs(s.a)*uHaze; vec3 col = max(s.rgb, 0.)+dusk(uSunCol*air*mix(.12, 1., sh*sh), 1.);
  col *= uExposure; vec2 q = (vUv-.5)*vec2(min(uAspect,1.6)/1.6, 1.); col *= 1.-uVignette*smoothstep(.25,.95,length(q)*1.25);
  col = film(col); col = mix(col*12.92, 1.055*pow(max(col,1e-5), vec3(1./2.4))-.055, step(.0031308, col));
  float g = hash(gl_FragCoord.xy+fract(uFrame*.137)*311.)-.5; col += g*(.012+.022*sqrt(max(col.g,0.)))*.75;
  gl_FragColor = vec4(col*uFade, 1.);
}`;
