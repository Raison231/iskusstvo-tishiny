/* Мир-вихрь — придуманный мир целиком: неподвижная земля, вихрь среды, гребень и соседние миры.
   Одна формула P(θ, λ, h, c) ставит любую точку на место: c = 0 — диск, c = 1 — та же карта, свёрнутая в шар.
   Единица сцены = 1000 км. Время и положения светил настоящие (sky.js). */
import * as T from 'three'
import { OrbitControls } from '../vid/vendor/jsm/controls/OrbitControls.js'
import { STARS, CLINES, CNAMES, BORDERS } from './data.js'
import * as S from './sky.js'

const $ = s => document.querySelector(s), R = Math.PI / 180, RE = 6.371, RM = 21, KM = 111.195, GAP = 52
const nf = (n, d = 0) => n.toLocaleString('ru-RU', { maximumFractionDigits: d, minimumFractionDigits: d })
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t)

const PL = [['Батуми', 41.65, 41.64, 'Asia/Tbilisi'], ['Тбилиси', 41.72, 44.79, 'Asia/Tbilisi'], ['Минск', 53.9, 27.57, 'Europe/Minsk'], ['Санкт-Петербург', 59.94, 30.31, 'Europe/Moscow'], ['Москва', 55.75, 37.62, 'Europe/Moscow'], ['Астана', 51.17, 71.43, 'Asia/Almaty'], ['Гиза', 29.98, 31.13, 'Africa/Cairo'], ['Лондон', 51.51, -0.13, 'Europe/London'], ['Дубай', 25.2, 55.27, 'Asia/Dubai'], ['Токио', 35.68, 139.69, 'Asia/Tokyo'], ['Нью-Йорк', 40.71, -74.01, 'America/New_York'], ['Рио-де-Жанейро', -22.91, -43.17, 'America/Sao_Paulo'], ['Сантьяго', -33.45, -70.67, 'America/Santiago'], ['Кейптаун', -33.92, 18.42, 'Africa/Johannesburg'], ['Сидней', -33.87, 151.21, 'Australia/Sydney']].map(a => ({ n: a[0], lat: a[1], lon: a[2], tz: a[3] }))
const PLN = [['mercury', 'Меркурий', 0.43, 0xd8c8b0], ['venus', 'Венера', 0.51, 0xfff2cf], ['mars', 'Марс', 0.69, 0xff8a5c], ['jupiter', 'Юпитер', 0.78, 0xffd9a8], ['saturn', 'Сатурн', 0.87, 0xe9d089]]
const HK = { moon: 0.32, sun: 0.6, star: 0.965 }
const NB = [[1, 0, 'Мир Действия', 0xff9a5c], [-1, 0, 'Мир Внутренний', 0x7fd8ff], [0, 1, 'Мир Реализации', 0x9be08a], [0, -1, 'Мир Сути', 0xe2a4ff]]

const st = { view: 'world', t: Date.now(), play: true, rate: 1440, year: false, c: 0, V: 1.7, pl: PL[0], b: PL[14], lift: 0, pan: null, spin: false,
  on: { grid: 1, borders: 0, night: 1, ch108: 0, stars: 1, cons: 0, sun: 1, planets: 1, rays: 1, shells: 0, dome: 1, flow: 1, section: 0, neigh: 1, halo: 1, labels: 1 } }

/* ---------- сцена ---------- */
let rn
try { rn = new T.WebGLRenderer({ canvas: $('#gl'), antialias: true, powerPreference: 'high-performance' }) } catch (e) { $('#bt').textContent = 'Этот браузер не смог включить 3D. Открой страницу в Safari или Chrome последней версии.'; throw e }
rn.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); rn.outputColorSpace = T.LinearSRGBColorSpace; T.ColorManagement.enabled = false
const sc = new T.Scene(), cam = new T.PerspectiveCamera(42, 1, 0.1, 1500); sc.background = new T.Color(0x04050a)
const ct = new OrbitControls(cam, rn.domElement); Object.assign(ct, { enableDamping: true, dampingFactor: 0.07, minDistance: 1.2, maxDistance: 330, zoomToCursor: true, zoomSpeed: 1.1, rotateSpeed: 0.75 })

const U = { c: { value: 0 }, V: { value: st.V }, t: { value: 0 }, g: { value: 0 }, sun: { value: new T.Vector2() }, cut: { value: 0 }, cn: { value: new T.Vector3(0, 0, 1) }, px: { value: 1 }, far: { value: 0 } }
const COM = `uniform float c,V,t,px;const float RE=6.371,RM=21.;
vec3 P(float th,float lo,float h){float a=c*th;float s=c<.002?th:sin(a)/c;float y=c<.002?-.5*c*th*th:(cos(a)-1.)/c;float r=RE*s+h*sin(a);return vec3(r*cos(lo),RE*y+h*cos(a)+RE*c,-r*sin(lo));}
float hp(float th){return V*RE*mix(sqrt(max(0.,1.-pow(th*RE/RM,2.))),1.,c);}`
const CUT = 'uniform float cut;uniform vec3 cn;'
// обычная сторона JS для той же формулы
function P (lat, lon, k = 0, off = 0) {
  const th = (90 - lat) * R, lo = lon * R, c = st.c, a = c * th, s = c < 0.002 ? th : Math.sin(a) / c, y = c < 0.002 ? -0.5 * c * th * th : (Math.cos(a) - 1) / c
  const h = k * ridge(th) + off, r = RE * s + h * Math.sin(a)
  return new T.Vector3(r * Math.cos(lo), RE * y + h * Math.cos(a) + RE * c, -r * Math.sin(lo))
}
const ridge = th => st.V * RE * mix(Math.sqrt(Math.max(0, 1 - (th * RE / RM) ** 2)), 1, st.c)
const up = (lat, lon) => { const a = st.c * (90 - lat) * R; return new T.Vector3(Math.sin(a) * Math.cos(lon * R), Math.cos(a), -Math.sin(a) * Math.sin(lon * R)) }

/* ---------- земля: настоящая карта, день и ночь, меридианы ---------- */
const tl = new T.TextureLoader(), tex = u => new Promise(ok => tl.load(u, x => { x.wrapS = T.RepeatWrapping; x.anisotropy = Math.min(8, rn.capabilities.getMaxAnisotropy()); ok(x) }, undefined, () => ok(new T.Texture())))
const gridGeo = (nt, nl, t1) => { const p = [], ix = []; for (let i = 0; i <= nt; i++) for (let j = 0; j <= nl; j++) p.push(i / nt * t1, j / nl * 2 * Math.PI - Math.PI, 0); for (let i = 0; i < nt; i++) for (let j = 0; j < nl; j++) { const a = i * (nl + 1) + j, b = a + nl + 1; ix.push(a, b, a + 1, b, b + 1, a + 1) } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g }
const add = (o, order = 0) => { o.frustumCulled = false; o.renderOrder = order; sc.add(o); return o }
const GU = { ...U, day: { value: null }, ngt: { value: null }, grid: { value: 1 }, nOn: { value: 1 }, sel: { value: 0 } }
const ground = add(new T.Mesh(gridGeo(96, 192, Math.PI), new T.ShaderMaterial({ uniforms: GU, side: T.DoubleSide,
  vertexShader: COM + 'varying vec2 q;varying vec3 w,n;void main(){q=position.xy;w=P(q.x,q.y,0.);float a=c*q.x;n=vec3(sin(a)*cos(q.y),cos(a),-sin(a)*sin(q.y));gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
  fragmentShader: CUT + `varying vec2 q;varying vec3 w,n;uniform sampler2D day,ngt;uniform vec2 sun;uniform float grid,nOn,sel,c;
float ln(float x,float s,float wd){float f=abs(fract(x/s-.5)-.5)*s;return 1.-smoothstep(0.,wd,f/max(fwidth(x),1e-5));}
float at(float x,float v,float wd){return 1.-smoothstep(0.,wd,abs(x-v)/max(fwidth(x),1e-5));}
void main(){if(cut>.5&&dot(w,cn)>.02)discard;float la=90.-degrees(q.x),lo=degrees(q.y);
 float e=sin(radians(la))*sin(sun.x)+cos(radians(la))*cos(sun.x)*cos(q.y-sun.y);
 vec2 uv=vec2(q.y/6.2831853+.5,1.-q.x/3.14159265);
 vec3 dc=texture2D(day,uv).rgb;dc=pow(dc,vec3(.74))*1.32;dc=dc/(1.+.42*dc*dc);float d=mix(1.,smoothstep(-.14,.07,e),nOn);
 vec3 nc=dc*vec3(.13,.17,.30)+pow(texture2D(ngt,uv).rgb,vec3(1.3))*vec3(1.5,1.15,.7);
 vec3 col=mix(nc,dc,d)+vec3(.34,.13,.05)*exp(-pow((e+.02)/.05,2.))*nOn;
 if(grid>.5){float fa=1.-smoothstep(55.,80.,la);float g=max(ln(la,15.,1.)*step(abs(la),89.)*.6,max(ln(lo,30.,1.)*step(la,82.),ln(lo,15.,1.)*fa*.5));col=mix(col,vec3(.85,.9,1.),g*.30);
  float s=max(at(la,0.,1.3),max(at(lo,0.,1.3),at(abs(lo),180.,1.3)));col=mix(col,vec3(1.,.8,.42),s*.8);
  float tr=max(at(abs(la),23.437,1.3),at(abs(la),66.563,1.3));col=mix(col,vec3(1.,.62,.4),tr*.6*step(.35,fract(lo/3.)));}
 col=mix(col,vec3(.45,1.,.88),at(lo,sel,1.5)*.7);
 if(dot(cameraPosition-w,n)<0.){float f=length(w.xz)/20.;col=mix(vec3(.05,.08,.17),vec3(.16,.13,.27),f)+vec3(.3,.4,.8)*(ln(q.x*8.,1.,1.)*.12+ln(lo,15.,1.)*.10);}
 gl_FragColor=vec4(col,1.);}` })))
const rim = add(new T.Mesh(new T.CylinderGeometry(Math.PI * RE + 0.05, Math.PI * RE - 0.25, 0.5, 180, 1, true), new T.MeshBasicMaterial({ color: 0xb9c6de, side: T.DoubleSide }))); rim.position.y = -0.24
const sll = (list, col, op, k = 0) => { // отрезки по широте и долготе
  const a = []; for (const l of list) for (let i = 1; i < l.length; i++) { if (Math.abs(l[i][0] - l[i - 1][0]) > 180) continue; a.push((90 - l[i - 1][1]) * R, l[i - 1][0] * R, k, (90 - l[i][1]) * R, l[i][0] * R, k) }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(a, 3))
  return add(new T.LineSegments(g, new T.ShaderMaterial({ uniforms: { ...U, rot: k ? U.g : { value: 0 }, col: { value: new T.Color(col) }, op: { value: op } }, transparent: true, depthWrite: false,
    vertexShader: COM + 'uniform float rot;varying vec3 w;void main(){w=P(position.x,position.y-rot,position.z>0.?position.z*hp(position.x):.03);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}', fragmentShader: CUT + 'varying vec3 w;uniform vec3 col;uniform float op;void main(){if(cut>.5&&dot(w,cn)>.02)discard;gl_FragColor=vec4(col,op);}' })), 1)
}
const borders = sll(BORDERS, 0xffffff, 0.55), cons = sll(CLINES.map(l => l.map(p => [p[0], p[1]])), 0x9fb4ff, 0.6, HK.star)

/* ---------- звёзды ---------- */
const dotTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, '#fff'); g.addColorStop(0.16, '#fffffff0'); g.addColorStop(0.34, '#ffffff58'); g.addColorStop(1, '#fff0'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c) })()
const bvCol = b => b < 0 ? [0.72, 0.82, 1] : b < 0.4 ? [0.92, 0.95, 1] : b < 0.9 ? [1, 0.96, 0.86] : [1, 0.82, 0.62]
const stG = new T.BufferGeometry(); stG.setAttribute('position', new T.Float32BufferAttribute(STARS.flatMap(s => [(90 - s[1]) * R, s[0] * R, s[2]]), 3)); stG.setAttribute('bv', new T.Float32BufferAttribute(STARS.flatMap(s => bvCol(s[3])), 3))
const PTF = 'gl_FragColor=vec4(k,o*exp(-dot(gl_PointCoord-.5,gl_PointCoord-.5)*22.));'
const stars = add(new T.Points(stG, new T.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
  vertexShader: COM + 'uniform float g;attribute vec3 bv;varying vec3 k,w;varying float o;void main(){k=bv;w=P(position.x,position.y-g,hp(position.x)*' + HK.star + ');vec4 m=viewMatrix*vec4(w,1.);gl_Position=projectionMatrix*m;float s=clamp(5.4-position.z,.5,6.5);gl_PointSize=px*clamp(s*(.9+26./-m.z),1.6,20.);o=clamp(.30+s*.17,0.,1.);}',
  fragmentShader: CUT + 'varying vec3 k,w;varying float o;void main(){if(cut>.5&&dot(w,cn)>.02)discard;' + PTF + '}' })), 4)

/* ---------- гребень: граница мира ---------- */
const domeMat = low => new T.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
  vertexShader: COM + `varying vec3 w,n;varying float q,L;void main(){float th=position.x*mix(${(RM / RE).toFixed(5)},3.14159,c)/3.14159;q=th;L=position.y;float h=hp(th);w=P(th,position.y,h);vec3 a=P(th+.01,position.y,hp(th+.01)),b=P(th,position.y+.01,h);n=normalize(cross(a-w,b-w));if(th<.002)n=vec3(0.,1.,0.);${low ? 'w.y=-w.y;n.y=-n.y;' : ''}gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
  fragmentShader: CUT + `varying vec3 w,n;varying float q,L;uniform float t,c;void main(){if(cut>.5&&dot(w,cn)>.02)discard;float f=1.-abs(dot(normalize(cameraPosition-w),normalize(n)));
 float s=sin(L*24.+q*9.+t*.5)*sin(q*16.-t*.7);float a=(.025+.42*pow(f,3.2)+.018*smoothstep(.55,1.,s))*${low ? '.55*(1.-c)' : '1.'};gl_FragColor=vec4(mix(vec3(.38,.48,1.),vec3(.95,.9,1.),pow(f,4.)),a);}` })
const dome = add(new T.Mesh(gridGeo(64, 128, Math.PI), domeMat(0)), 6), domeL = add(new T.Mesh(dome.geometry, domeMat(1)), 6)

/* ---------- поток среды: вихрь Хилла, замкнутый через ось, гребень и низ земли ---------- */
function flowGeo (n) {
  const a = [], b = []; for (let i = 0; i < n; i++) { const ty = i % 5 < 3 ? 0 : 1, A = 0.462 + 0.0375 * Math.random() ** 0.6
    a.push(ty ? Math.sqrt(Math.random()) * 0.97 : A, ty ? 0.08 + 0.88 * Math.random() : Math.random() * 6.2832, Math.random() * 6.2832); b.push(ty, 0.5 + Math.random()) }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(a, 3)); g.setAttribute('ty', new T.Float32BufferAttribute(b, 2)); return g
}
const FV = `attribute vec2 ty;varying vec3 k,w;varying float o;uniform float sg,mir,dim;uniform vec3 org,ca,cb;
void main(){float r,y,q;if(ty.x<.5){float u=position.y-t*.16*ty.y,x=.5+position.x*cos(u);r=RM*sqrt(x);y=position.x*sin(u)/sqrt(x);q=clamp(abs(y)/max(.05,sqrt(max(.0001,1.-x))),0.,1.);}else{r=RM*position.x;q=position.y;y=q*sqrt(1.-position.x*position.x);}
 float l=position.z-sg*t*(.03+.24*q)*ty.y;w=org+vec3(r*cos(l),mir*y*V*RE,-r*sin(l));k=mix(ca,cb,pow(q,2.));vec4 m=viewMatrix*vec4(w,1.);gl_Position=projectionMatrix*m;gl_PointSize=px*clamp(60./-m.z*ty.y,1.1,9.);o=dim*(1.-c)*(ty.x<.5?.75:.42)*mix(.5,1.,q);}`
const FF = CUT + 'varying vec3 k,w;varying float o;uniform vec3 org;void main(){if(cut>.5&&length(org)<1.&&dot(w,cn)>.02)discard;' + PTF + '}'
const flowMat = (org, sg, mir, a, b, dim) => new T.ShaderMaterial({ uniforms: { ...U, org: { value: org }, sg: { value: sg }, mir: { value: mir }, ca: { value: new T.Color(a) }, cb: { value: new T.Color(b) }, dim: { value: dim } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: COM + FV, fragmentShader: FF })
const flow = add(new T.Points(flowGeo(15000), flowMat(new T.Vector3(), 1, 1, 0x3fb7c9, 0xb7a6ff, 0.85)), 5)

/* ---------- плотность среды в разрезе ---------- */
const DENS = `float dens(float q){return q<1.?.08+.92*sin(1.5707963*q):.08+.92*exp(-pow((q-1.)/.2,2.));}`
const section = add(new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: T.DoubleSide,
  vertexShader: 'uniform float V;uniform vec3 cn;varying vec2 p;void main(){p=vec2(position.x*34.,position.y*6.371*V*1.9);vec3 d=vec3(cn.z,0.,-cn.x);gl_Position=projectionMatrix*viewMatrix*vec4(d*p.x+vec3(0.,p.y,0.),1.);}',
  fragmentShader: `uniform float V,c,t;varying vec2 p;${DENS}
 vec3 ramp(float x){vec3 a=mix(vec3(.04,.16,.21),vec3(.10,.46,.56),smoothstep(0.,.35,x));a=mix(a,vec3(.28,.38,.86),smoothstep(.3,.65,x));a=mix(a,vec3(.68,.53,.96),smoothstep(.6,.88,x));return mix(a,vec3(1.,.93,.76),smoothstep(.9,1.,x));}
 void main(){float H=6.371*V,e=length(vec2(p.x/RMX,p.y/H)),k=1.-pow(p.x/RMX,2.);float q=k>.0005?min(abs(p.y)/(H*sqrt(k)),20.):e;q=e<1.?q:e;float d=dens(q);
  float iso=1.-smoothstep(0.,1.4,abs(fract(d*10.-.5)-.5)/max(fwidth(d*10.),1e-4));float edge=1.-smoothstep(0.,2.2,abs(e-1.)/fwidth(e));
  float fd=smoothstep(34.,26.,abs(p.x))*smoothstep(H*1.9,H*1.45,abs(p.y));vec3 col=ramp(d)+iso*.10+edge*.45;gl_FragColor=vec4(col,(e<1.?.80:.12+.72*d)*fd*(1.-c));}`.replaceAll('RMX', '21.') })), 2)
const dens = q => q < 1 ? 0.08 + 0.92 * Math.sin(Math.PI / 2 * q) : 0.08 + 0.92 * Math.exp(-(((q - 1) / 0.2) ** 2))

/* ---------- солнце, луна, планеты, лучи ---------- */
const spr = (col, s, op = 1) => { const o = add(new T.Sprite(new T.SpriteMaterial({ map: dotTex, color: col, transparent: true, opacity: op, depthWrite: false, blending: T.AdditiveBlending })), 7); o.scale.setScalar(s); return o }
const ball = (r, col) => add(new T.Mesh(new T.SphereGeometry(r, 32, 24), new T.MeshBasicMaterial({ color: col })), 7)
const line = (col, op, n) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3).setUsage(T.DynamicDrawUsage)); return add(new T.Line(g, new T.LineBasicMaterial({ color: col, transparent: true, opacity: op, depthWrite: false })), 7) }
const setL = (l, pts) => { const a = l.geometry.attributes.position; pts.forEach((p, i) => a.setXYZ(i, p.x, p.y, p.z)); a.needsUpdate = true; l.geometry.setDrawRange(0, pts.length) }
const sunB = ball(0.34, 0xfff3cf), sunG = spr(0xffc86a, 7), sunG2 = spr(0xffe9b0, 2.6), moonB = ball(0.24, 0xd9dfec), moonG = spr(0x9fb4d8, 1.8, 0.7), pol = spr(0xffffff, 1.7)
const sunO = line(0xffce72, 0.9, 181), moonO = line(0xc2cde2, 0.5, 181), axis = line(0xffffff, 0.4, 2), rays = [...Array(9)].map(() => line(0xffdf9a, 0.55, 66)), polR = line(0xbcd0ff, 0.8, 66)
const tro = [23.437, 0, -23.437].map(() => line(0xffce72, 0.22, 181))
const pls = PLN.map(p => ({ id: p[0], n: p[1], k: p[2], o: spr(p[3], 1.15), c: line(p[3], 0.16, 181) }))
const pin = spr(0x7ff5dc, 1.1), pinB = ball(0.09, 0x7ff5dc), pinS = spr(0xff9a7a, 0.9), prob = spr(0xffffff, 1.6), probL = line(0x7ff5dc, 0.6, 2)
const shMat = col => new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { k: { value: new T.Color(col) } }, vertexShader: 'varying vec3 n,w;void main(){vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;n=normalize(position);gl_Position=projectionMatrix*viewMatrix*q;}', fragmentShader: 'varying vec3 n,w;uniform vec3 k;void main(){if(w.y<0.)discard;float f=1.-abs(dot(normalize(cameraPosition-w),n));gl_FragColor=vec4(k,.02+.6*pow(f,3.));}' })
const sh1 = add(new T.Mesh(new T.SphereGeometry(1, 64, 40), shMat(0xffc48a)), 6), sh2 = add(new T.Mesh(sh1.geometry, shMat(0x8fd0ff)), 6)
// луч: на шаре это прямая, на диске она же, перенесённая вместе с картой, поэтому изогнута
const uv3 = (la, lo) => [Math.cos(la * R) * Math.cos(lo * R), Math.cos(la * R) * Math.sin(lo * R), Math.sin(la * R)]
function ray (o, b, k) {
  const p = uv3(o.lat, o.lon), D = uv3(b.lat, b.lon), out = [], end = P(b.lat, b.lon, k), a0 = P(o.lat, o.lon), dir = new T.Vector3(D[0], D[2], -D[1])
  for (let i = 0; i < 66; i++) { const u = i / 65 * 0.997, s = (u * u) / (1 - u * u) * 1.3, q = p.map((v, j) => v + D[j] * s), n = Math.hypot(...q)
    const f = P(Math.asin(q[2] / n) / R, Math.atan2(q[1], q[0]) / R, k * (n - 1) / n)
    if (st.c > 0.01) f.lerp(a0.clone().addScaledVector(dir, u * u * a0.distanceTo(end)), ease(st.c)); out.push(f) } return out
}

/* ---------- 108 глав игры ---------- */
const CH = (window.KRUG || []).concat(window.KRUG_X || []).map(r => ({ n: r[0], place: r[1], lat: r[3], lon: r[4] }))
const chG = new T.BufferGeometry(); chG.setAttribute('position', new T.Float32BufferAttribute(CH.flatMap(c => [(90 - c.lat) * R, c.lon * R, 0]), 3))
const chP = add(new T.Points(chG, new T.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, vertexShader: COM + 'varying vec3 k;varying float o;void main(){k=vec3(1.,.80,.40);o=1.;vec4 m=viewMatrix*vec4(P(position.x,position.y,.06),1.);gl_Position=projectionMatrix*m;gl_PointSize=px*clamp(300./-m.z,7.,22.);}', fragmentShader: 'varying vec3 k;varying float o;void main(){' + PTF + '}' })), 7)

/* ---------- соседние миры ---------- */
const worlds = [], NG = flowGeo(1500), nGrp = new T.Group(); sc.add(nGrp)
const landF = `float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}float fb(vec2 p){float a=0.,s=.5;for(int i=0;i<6;i++){a+=s*ns(p);p=p*2.07+3.1;s*=.5;}return a;}`
function mkWorld (x, y, z, sg, mir, name, col, main) {
  const org = new T.Vector3(x, y, z), k = new T.Color(col), g = new T.Group(); g.position.copy(org); if (mir < 0) g.scale.y = -1
  const u = { ...U, k: { value: k }, sd: { value: Math.random() * 90 + worlds.length * 7 }, sg: { value: sg }, dim: { value: main ? 1 : 0.62 } }
  const d = new T.Mesh(new T.CircleGeometry(20, 96), new T.ShaderMaterial({ uniforms: u, side: T.DoubleSide, vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: landF + 'varying vec2 p;uniform vec3 k;uniform float sd,t,sg,dim;void main(){float r=length(p)/20.,h=fb(p*.16+sd)+.10*(1.-r);float land=smoothstep(.53,.545,h);vec3 sea=k*.20+vec3(.02,.05,.09),l=mix(k*.55+.10,k*.95+.12,smoothstep(.55,.75,h));vec3 c=mix(sea*(.8+.7*smoothstep(.35,.53,h)),l,land);c=mix(c,vec3(.92),smoothstep(.93,.955,r+.03*ns(p*1.6+sd)));vec2 s=vec2(cos(-sg*t*.2+sd),sin(-sg*t*.2+sd))*11.;float dl=smoothstep(17.,9.,length(p-s));gl_FragColor=vec4(c*mix(.22,1.12,dl)*dim,1.);}' }))
  d.rotation.x = -Math.PI / 2; g.add(d)
  const dg = new T.SphereGeometry(1, 56, 36), dm = new T.Mesh(dg, new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, vertexShader: 'uniform float V;varying vec3 n,w;void main(){vec3 s=vec3(21.,6.371*V,21.);vec4 q=modelMatrix*vec4(position*s,1.);w=q.xyz;n=normalize(position/s);n.y*=sign(modelMatrix[1][1]);gl_Position=projectionMatrix*viewMatrix*q;}', fragmentShader: 'varying vec3 n,w;uniform vec3 k;uniform float dim;void main(){float f=1.-abs(dot(normalize(cameraPosition-w),normalize(n)));gl_FragColor=vec4(mix(k,vec3(1.),.35),(.02+.42*pow(f,3.2))*dim);}' })); dm.renderOrder = 6; g.add(dm)
  const s = new T.Sprite(new T.SpriteMaterial({ map: dotTex, color: 0xffdf9a, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); s.scale.setScalar(5); s.renderOrder = 7; g.add(s)
  const f = new T.Points(NG, flowMat(org, sg, mir, k, 0xffffff, main ? 0.8 : 0.45)); f.frustumCulled = false; f.renderOrder = 5; nGrp.add(g, f)
  worlds.push({ org, sg, mir, name, main, sun: s, sd: u.sd.value, col: k })
}
for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { if (!i && !j) continue; const m = NB.find(q => q[0] === i && q[1] === j), sg = (i + j) % 2 ? -1 : 1; mkWorld(i * GAP, 0, j * GAP, sg, 1, m ? m[2] : (sg < 0 ? 'Встречный вихрь' : 'Попутный вихрь'), m ? m[3] : (sg < 0 ? 0xff9a7a : 0x7fa4ff), !!m) }
const TIER = 58; for (const [i, j] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) mkWorld(i * GAP, TIER, j * GAP, (i + j) % 2 ? -1 : 1, -1, !i && !j ? 'Зеркальный мир' : 'Верхний ярус', !i && !j ? 0xffd27a : 0x8f9bd8, !i && !j)
const dust = (() => { const a = []; for (let i = 0; i < 1600; i++) a.push((Math.random() - 0.5) * 420, (Math.random() - 0.35) * 170, (Math.random() - 0.5) * 420); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(a, 3)); const p = new T.Points(g, new T.PointsMaterial({ color: 0x8b94b8, size: 0.35, transparent: true, opacity: 0.5, map: dotTex, depthWrite: false })); nGrp.add(p); return p })()

/* ---------- небо глазами наблюдателя ---------- */
const ss = new T.Scene(), sCam = new T.PerspectiveCamera(75, 1, 0.1, 50), look = { yaw: 0, pit: 24, fov: 80 }
const SU = { px: U.px, lst: { value: 0 }, F: { value: 0 }, s: { value: new T.Vector3() }, dk: { value: 1 }, halo: { value: 1 } }
const DIR = 'uniform float lst,F;vec3 dir(float th,float ra){float D=1.5707963-th,H=lst-ra;float sa=sin(F)*sin(D)+cos(F)*cos(D)*cos(H);float az=atan(-cos(D)*sin(H),sin(D)*cos(F)-cos(D)*cos(H)*sin(F));float ca=sqrt(max(0.,1.-sa*sa));return vec3(ca*sin(az),sa,-ca*cos(az));}'
const skyM = new T.Mesh(new T.SphereGeometry(40, 48, 32), new T.ShaderMaterial({ uniforms: SU, side: T.BackSide, depthWrite: false, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec3 d;uniform vec3 s;uniform float halo;
 float thick(float q,float w){float s0=q<1.?sqrt(1.-q*q):0.,I=0.;for(int i=0;i<20;i++){float t=(float(i)+.5)/20.;float x=t*t*1.6;float r=sqrt(q*q+(s0+x)*(s0+x));I+=exp(-(r-1.)/w)*2.*t/20.*1.6;}return I;}
 vec3 tint(float x){vec3 q=vec3(exp(-pow(x/.9,2.)),exp(-pow((x-.75)/.9,2.)),exp(-pow(x-1.6,2.)));return mix(q,vec3(dot(q,vec3(.36))),.4);}
 float h2(vec2 p){return fract(sin(dot(floor(p),vec2(12.9,78.2)))*43758.5);}
 void main(){vec3 v=normalize(d);float el=degrees(asin(clamp(v.y,-1.,1.))),e=degrees(asin(clamp(s.y,-1.,1.))),ct=dot(v,s),th=degrees(acos(clamp(ct,-1.,1.)));
  float az=degrees(atan(v.x,-v.z)-atan(s.x,-s.z));az=mod(az+180.,360.)-180.;float dy=smoothstep(-7.,8.,e),tw=smoothstep(-18.,-3.,e)*(1.-smoothstep(4.,16.,e));
  vec3 nt=mix(vec3(.055,.07,.15),vec3(.012,.018,.055),smoothstep(0.,60.,el)),dc=mix(vec3(.62,.76,.88),vec3(.10,.33,.66),smoothstep(0.,55.,el));vec3 c=mix(nt,dc,dy);
  c+=tw*vec3(.62,.30,.12)*exp(-max(el,0.)/11.)*exp(-pow(az/75.,2.));
  vec3 L=vec3(0.);if(e>-1.){L+=vec3(1.,.93,.78)*(2.2*exp(-pow(th/1.5,2.))+.5*exp(-th/7.));
   if(halo>.5){float a=.3746,p=sin(radians(min(th,90.)))/a;vec3 q=p/vec3(.985,1.,1.022);if(ct>0.)L+=.30*vec3(thick(q.r,.13),thick(q.g,.14),thick(q.b,.16));
    float x=(p-1.)/.045,se=degrees(asin(clamp(s.y/cos(radians(22.)),-1.,1.)));if(ct>0.&&e<55.)L+=.9*tint(x)*exp(-pow((el-se)/2.2,2.))*step(-1.5,x)*exp(-th/60.);
    float zd=90.-el;float x1=(68.-e-zd)/1.2;if(e<40.)L+=.6*tint(x1)*exp(-pow(az/13.,2.));float x2=(41.5-e-zd)/1.4;if(e<32.)L+=.45*tint(x2)*exp(-pow(az/34.,2.));L+=.07*exp(-pow((el-e)/.9,2.))*exp(-th/40.);}}
  c+=L*(1.-c*.45)*smoothstep(-1.,2.,e);
  if(el<0.){vec2 g=v.xz/-v.y*3.;float n=h2(g*7.)*.6+h2(g*17.)*.4;vec3 sea=mix(vec3(.02,.03,.07),vec3(.16,.34,.44),dy);sea=mix(sea,c,exp(el/5.)*.6);float gz=exp(-pow(az/(2.-el*.3),2.))*dy;sea+=vec3(1.,.85,.6)*gz*(.35+.35*h2(vec2(az*9.,900./(1.-el))));c=el<-16.?mix(vec3(.03,.035,.05),vec3(.26,.25,.24),n*n*(.15+.85*dy)):sea;}
  gl_FragColor=vec4(c,1.);}` })); ss.add(skyM)
const sSt = new T.Points(stG, new T.ShaderMaterial({ uniforms: SU, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, vertexShader: DIR + 'uniform float px,dk;attribute vec3 bv;varying vec3 k;varying float o;void main(){k=bv;vec3 p=dir(position.x,position.y);gl_Position=projectionMatrix*viewMatrix*vec4(p*30.,1.);float s=clamp(5.6-position.z,.4,6.8);gl_PointSize=px*(3.+s*2.5);o=clamp(.45+s*.2,0.,1.)*dk*smoothstep(-.01,.02,p.y);}', fragmentShader: 'varying vec3 k;varying float o;void main(){' + PTF + '}' })); sSt.frustumCulled = false; ss.add(sSt)
const sCo = new T.LineSegments(cons.geometry, new T.ShaderMaterial({ uniforms: SU, transparent: true, depthTest: false, depthWrite: false, vertexShader: DIR + 'uniform float dk;varying float o;void main(){vec3 p=dir(position.x,position.y);o=dk*smoothstep(-.01,.05,p.y);gl_Position=projectionMatrix*viewMatrix*vec4(p*30.,1.);}', fragmentShader: 'varying float o;void main(){gl_FragColor=vec4(.55,.66,1.,.42*o);}' })); sCo.frustumCulled = false; ss.add(sCo)
const sSpr = (col, s) => { const o = new T.Sprite(new T.SpriteMaterial({ map: dotTex, color: col, transparent: true, depthTest: false, depthWrite: false })); o.scale.setScalar(s); ss.add(o); return o }
const sMo = sSpr(0xf1f4fb, 1.7), sPl = PLN.map(p => sSpr(p[3], 0.9))
const aaV = (a, z) => new T.Vector3(Math.cos(a * R) * Math.sin(z * R), Math.sin(a * R), -Math.cos(a * R) * Math.cos(z * R))

/* ---------- подписи ---------- */
const labs = []; const lab = (id, pr, cls = '') => { const el = document.createElement('span'); el.className = cls; $('#lb').append(el); const l = { id, el, pr, h: '', p: null, on: false, w: 0, hh: 0 }; labs.push(l); return l }
const L = {}; for (const [i, p, c] of [['sel', 9], ['sun', 8], ['moon', 7], ['pol', 7], ['b', 6], ['prob', 9], ['ridge', 5], ['quiet', 4], ['under', 4], ['ant', 3], ['n0', 5, 'c'], ['sN', 9], ['sE', 9], ['sS', 9], ['sW', 9], ['scp', 8]]) L[i] = lab(i, p, c)
const LM = [...Array(12)].map((_, i) => lab('m' + i, 2, 'm')), LP = PLN.map((p, i) => lab('p' + i, 3)), LW = worlds.map((w, i) => lab('w' + i, w.main ? 6 : 1)), LC = CNAMES.map((c, i) => lab('c' + i, 1, 'c')), LCH = CH.map((c, i) => lab('ch' + i, 1, 'm'))
const put = (l, p, h) => { l.p = p; l.on = !!p; if (p && h !== l.h) { l.h = h; l.el.innerHTML = h; l.w = 0 } }
function layout (cm) {
  const W = innerWidth, H = innerHeight, done = [], tp = $('#seg').getBoundingClientRect().bottom + 2, v = new T.Vector3()
  for (const l of [...labs].sort((a, b) => b.pr - a.pr)) { let ok = l.on && st.on.labels, x, y
    if (ok) { v.copy(l.p).project(cm); ok = v.z < 1 && Math.abs(v.x) < 1.02 && Math.abs(v.y) < 1.02; if (ok) { if (!l.w) { l.el.style.display = ''; l.w = l.el.offsetWidth; l.hh = l.el.offsetHeight } x = (v.x + 1) / 2 * W + 10; y = (1 - v.y) / 2 * H - l.hh / 2; if (x + l.w > W - 4) x -= l.w + 20; ok = y > tp && y < H - 84 && x > 2 && !done.some(d => x < d[0] + d[2] + 5 && x + l.w + 5 > d[0] && y < d[1] + d[3] && y + l.hh > d[1]) } }
    if (ok) { done.push([x, y, l.w, l.hh]); l.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)` } const d = ok ? '' : 'none'; if (l.el.style.display !== d) l.el.style.display = d }
}

/* ---------- время ---------- */
const DF = {}, dfm = (tz, o) => (DF[tz + JSON.stringify(o)] ||= new Intl.DateTimeFormat('ru-RU', { timeZone: tz, ...o }))
const solar = (lon, ms) => { const m = S.mod(ms / 6e4 + lon * 4, 1440); return String(m / 60 | 0).padStart(2, 0) + ':' + String(m % 60 | 0).padStart(2, 0) }
const hhmm = (pl, ms) => pl.tz ? dfm(pl.tz, { hour: '2-digit', minute: '2-digit' }).format(ms) : solar(pl.lon, ms)
const dateS = (pl, ms) => dfm(pl.tz || 'UTC', { day: 'numeric', month: 'long' }).format(ms)
let N = {} // текущее небо
function calc () { const d = S.days(st.t), g = S.gmst(d), s = S.sun(d), m = S.moon(d), ln = b => S.mod(b.ra - g + 180) - 180
  N = { d, g, s, m, sL: { lat: s.dec, lon: ln(s) }, mL: { lat: m.dec, lon: ln(m) }, pl: PLN.map(p => { const b = S.planet(p[0], d); return { b, lat: b.dec, lon: ln(b) } }) } }

/* ---------- кадр ---------- */
const ringPts = (lat, k) => [...Array(181)].map((_, i) => P(lat, i * 2, k))
function frame3d () {
  const on = st.on, c = st.c, flat = c < 0.02; U.g.value = N.g * R; U.sun.value.set(N.sL.lat * R, N.sL.lon * R); GU.grid.value = on.grid; GU.nOn.value = on.night; GU.sel.value = st.pl.lon
  const lo = st.pl.lon * R; U.cn.value.set(Math.sin(lo), 0, Math.cos(lo)); U.cut.value = on.section && flat ? 1 : 0
  section.visible = !!on.section && c < 0.98; rim.visible = flat && !on.section; borders.visible = !!on.borders; stars.visible = !!on.stars; cons.visible = !!on.cons; dome.visible = !!on.dome; domeL.visible = !!on.dome && c < 0.9; flow.visible = !!on.flow && c < 0.98; chP.visible = !!on.ch108
  nGrp.visible = !!on.neigh && c < 0.5 && (st.view === 'out' || st.view === 'all' || st.lift > 0.9 || cam.position.length() > 100 * asp())
  const sp = P(N.sL.lat, N.sL.lon, HK.sun), mp = P(N.mL.lat, N.mL.lon, HK.moon); for (const o of [sunB, sunG, sunG2]) { o.position.copy(sp); o.visible = !!on.sun } for (const o of [moonB, moonG]) { o.position.copy(mp); o.visible = !!on.sun }
  sunO.visible = moonO.visible = !!on.sun; tro.forEach((l, i) => { l.visible = !!on.sun; setL(l, ringPts([23.437, 0, -23.437][i], HK.sun)) }); if (on.sun) { setL(sunO, ringPts(N.sL.lat, HK.sun)); setL(moonO, ringPts(N.mL.lat, HK.moon)) }
  pls.forEach((q, i) => { q.o.visible = q.c.visible = !!on.planets; if (on.planets) { q.o.position.copy(P(N.pl[i].lat, N.pl[i].lon, q.k)); setL(q.c, ringPts(N.pl[i].lat, q.k)) } })
  pol.position.copy(P(90, 0, HK.star)); setL(axis, [P(90, 0), P(90, 0, 1.12)])
  const al = o => S.altaz(o.lat, o.lon, N.s, N.g).alt, tg = [st.pl, ...[[0, -55], [0, 55], [55, 0], [-50, 0], [28, -40], [28, 40], [-25, 75], [-25, -75]].map(q => ({ lat: clamp(N.sL.lat + q[0], -86, 86), lon: N.sL.lon + q[1] }))]
  rays.forEach((l, i) => { l.visible = !!on.rays && !!on.sun && al(tg[i]) > 0; if (l.visible) { setL(l, ray(tg[i], N.sL, HK.sun)); l.material.opacity = i ? 0.28 : 1 } }); polR.visible = !!on.rays && st.pl.lat > 0; if (polR.visible) setL(polR, ray(st.pl, { lat: 89.99, lon: st.pl.lon }, HK.star))
  const a = P(st.pl.lat, st.pl.lon, 0, 0.05); pin.position.copy(a); pinB.position.copy(a); pinS.position.copy(P(st.b.lat, st.b.lon, 0, 0.05)); pinS.visible = st.pan === 'check'
  sh1.visible = sh2.visible = !!on.shells && !!on.sun && flat; if (sh1.visible) { const D = sp.distanceTo(a) * Math.sin(22 * R); sh1.position.copy(sp); sh2.position.copy(sp); sh1.scale.setScalar(D); sh2.scale.setScalar(2 * D) }
  const pq = P(st.pl.lat, st.pl.lon, st.lift, 0.05); prob.visible = probL.visible = st.lift > 0.005; prob.position.copy(pq); prob.scale.setScalar(clamp(cam.position.distanceTo(pq) * 0.06, 0.15, 1.8)); setL(probL, [a, pq])
  for (const w of worlds) { const q = -w.sg * U.t.value * 0.2 + w.sd; w.sun.position.set(11 * Math.cos(q), 0.55 * RE * st.V, -11 * Math.sin(q)) }
  // подписи
  const dist = cam.position.distanceTo(ct.target), near = cam.position.length() < 88 * asp(), back = (la, ln, p) => (c > 0.4 || cam.position.y < 0) && up(la, ln).dot(cam.position.clone().sub(p)) < 0
  const G = (l, la, ln, h, ok = true, off = 0.1) => { const p = P(la, ln, 0, off); put(l, ok && !back(la, ln, p) ? p : null, h) }
  G(L.sel, st.pl.lat, st.pl.lon, esc(st.pl.n) + `<small>${hhmm(st.pl, st.t)}</small>`, near); G(L.b, st.b.lat, st.b.lon, esc(st.b.n), st.pan === 'check'); G(L.ant, -84, 200, 'Край: Антарктида', near && flat && !on.section)
  put(L.sun, on.sun && near ? sp : null, 'Солнце'); put(L.moon, on.sun && near ? mp : null, 'Луна'); put(L.pol, near ? pol.position : null, 'Полярная')
  put(L.prob, prob.visible ? pq : null, `${nf(dens(st.lift) * 100)}%<small>плотность</small>`); put(L.ridge, on.dome && near && flat ? P(on.section ? 60 : 8, st.pl.lon + (on.section ? 180 : 95), 1) : null, 'Гребень: граница мира'); put(L.under, flat && near && on.section ? new T.Vector3(0, -RE * st.V * 0.5, 0) : null, 'Обратный поток под землёй'); put(L.quiet, flat && near && on.section ? P(st.pl.lat - 45, st.pl.lon, 0.07) : null, 'Тихий слой')
  LM.forEach((l, i) => { const ln = i * 30 - 150; G(l, -72, ln, `${ln === 0 ? '0°' : ln === 180 ? '180°' : Math.abs(ln) + '° ' + (ln > 0 ? 'в.' : 'з.')} · ${solar(ln, st.t)}`, on.grid && near && !(on.section && Math.sin((ln - st.pl.lon) * R) < -0.05)) })
  LP.forEach((l, i) => put(l, on.planets && near ? pls[i].o.position : null, PLN[i][1])); LW.forEach((l, i) => { const w = worlds[i]; put(l, nGrp.visible && (w.main ? dist > 40 || st.lift > 1 : dist > 130) ? w.org.clone().add(new T.Vector3(0, w.mir * RE * st.V * 1.1, 0)) : null, w.name + (w.main ? `<small>${w.sg < 0 ? 'вращение навстречу' : 'то же вращение'}</small>` : '')) }); put(L.n0, !near && nGrp.visible ? new T.Vector3(0, RE * st.V * 1.12, 0) : null, 'Наш мир')
  LC.forEach((l, i) => put(l, on.cons && near ? P(CNAMES[i][2], CNAMES[i][1] - N.g, HK.star) : null, esc(CNAMES[i][0]))); LCH.forEach((l, i) => G(l, CH[i].lat, CH[i].lon, String(CH[i].n), on.ch108 && dist < 34))
  for (const k of ['sN', 'sE', 'sS', 'sW', 'scp']) put(L[k], null)
}
function frameSky () {
  const o = st.pl, s = S.altaz(o.lat, o.lon, N.s, N.g), m = S.altaz(o.lat, o.lon, N.m, N.g); SU.lst.value = (N.g + o.lon) * R; SU.F.value = o.lat * R; SU.s.value.copy(aaV(s.alt, s.az)); SU.dk.value = 1 - clamp((s.alt + 14) / 13, 0, 0.97); SU.halo.value = st.on.halo
  sSt.visible = !!st.on.stars; sCo.visible = !!st.on.cons; for (const l of labs) put(l, null)
  sMo.visible = m.alt > -1; sMo.position.copy(aaV(m.alt, m.az)).multiplyScalar(30); put(L.moon, m.alt > 0 ? sMo.position : null, 'Луна'); put(L.sun, s.alt > 0 ? aaV(s.alt, s.az).multiplyScalar(30) : null, `Солнце<small>${nf(s.alt, 1)}°</small>`)
  PLN.forEach((p, i) => { const q = S.altaz(o.lat, o.lon, N.pl[i].b, N.g), vis = q.alt > 0 && SU.dk.value > 0.25 && st.on.planets; sPl[i].visible = !!vis; sPl[i].position.copy(aaV(q.alt, q.az)).multiplyScalar(30); put(LP[i], vis ? sPl[i].position : null, p[1]) })
  for (const [k, z, n] of [['sN', 0, 'Север'], ['sE', 90, 'Восток'], ['sS', 180, 'Юг'], ['sW', 270, 'Запад']]) put(L[k], aaV(-3, z).multiplyScalar(30), n)
  put(L.scp, aaV(Math.abs(o.lat), o.lat < 0 ? 180 : 0).multiplyScalar(30), o.lat < 0 ? 'Южный центр вращения' : 'Полярная: центр вращения')
  if (st.on.cons) LC.forEach((l, i) => { const q = S.altaz(o.lat, o.lon, { ra: CNAMES[i][1], dec: CNAMES[i][2] }, N.g); put(l, q.alt > 3 && SU.dk.value > 0.25 ? aaV(q.alt, q.az).multiplyScalar(30) : null, esc(CNAMES[i][0])) })
  sCam.fov = look.fov; sCam.updateProjectionMatrix(); sCam.lookAt(aaV(look.pit, look.yaw)); sCam.updateMatrixWorld()
}

/* ---------- полёты камеры и виды ---------- */
let fly = null, climb = null
const go = (p, t, ms = 1600) => { fly = { p0: cam.position.clone(), t0: ct.target.clone(), p, t, s: performance.now(), ms } }
const asp = () => Math.max(1, 0.43 / (Math.tan(cam.fov * R / 2) * cam.aspect)) // узкий экран: отойти дальше
const flatDir = (dl, up0, r) => { const a = (st.pl.lon + dl) * R; return new T.Vector3(Math.cos(a) * r, up0, -Math.sin(a) * r) }
const VIEWS = {
  world: ['Весь мир', () => { st.on.section = 0; go(flatDir(-62, 30, 46).multiplyScalar(asp()), new T.Vector3(0, 1, 0)) }],
  top: ['Сверху', () => { st.on.section = 0; go(new T.Vector3(0, (cam.aspect < 1 ? 57 : 68) * asp(), 0.01), new T.Vector3(0, 0, 0)) }],
  cut: ['Разрез и плотность', () => { setC(0); st.on.section = 1; go(flatDir(-90, 9, 60).multiplyScalar(asp()), new T.Vector3(0, 0, 0)) }],
  sky: ['Небо отсюда', () => { const s = S.altaz(st.pl.lat, st.pl.lon, N.s, N.g); look.yaw = s.alt > 0 ? s.az : st.pl.lat < 0 ? 180 : 0; look.pit = s.alt > 0 ? 24 : clamp(Math.abs(st.pl.lat) * 0.8, 20, 50); look.fov = innerWidth < innerHeight ? 88 : 72 }],
  out: ['За гребнем', () => { setC(0); st.on.section = 0; st.on.neigh = 1; st.on.dome = 1; go(flatDir(-40, 25, 62).multiplyScalar(asp()), new T.Vector3(0, 13, 0)) }],
  all: ['Соседние миры', () => { setC(0); st.on.section = 0; st.on.neigh = 1; go(new T.Vector3(95, 105, 165).multiplyScalar(Math.min(1.5, asp())), new T.Vector3(0, 12, 0)) }],
  ball: ['Свернуть в шар', () => { st.on.section = 0; setC(1); go(uvec(st.pl).multiplyScalar(40 * asp()), new T.Vector3()) }]
}
const uvec = p => { const u = uv3(p.lat * 0.7, p.lon - 25); return new T.Vector3(u[0], u[2], -u[1]) }
let morph = null; const setC = v => { if (Math.abs(st.c - v) > 0.001) morph = { a: st.c, b: v, s: performance.now() } }
function view (k, quiet) { calc(); st.view = k; climb = null; if (k !== 'ball' && k !== 'sky' && st.c > 0) setC(0); VIEWS[k][1](); ct.enabled = k !== 'sky'; for (const b of $('#seg').children) { b.classList.toggle('on', b.dataset.v === k); if (b.dataset.v === k && !quiet) b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }) } if (st.pan) panel(st.pan, 1); try { history.replaceState(null, '', '#' + k) } catch (e) {} }

/* ---------- панели ---------- */
const LAY = [['Земля', [['grid', 'Меридианы и часы'], ['night', 'День и ночь'], ['borders', 'Границы стран'], ['ch108', '108 глав игры']]], ['Небо', [['stars', 'Звёзды'], ['cons', 'Созвездия'], ['sun', 'Солнце и луна'], ['planets', 'Планеты'], ['rays', 'Лучи света'], ['shells', 'Оболочки солнца'], ['halo', 'Кольцо вокруг солнца']]], ['Среда', [['dome', 'Гребень'], ['flow', 'Потоки'], ['section', 'Плотность в разрезе'], ['neigh', 'Соседние миры'], ['labels', 'Подписи']]]]
const RATES = [[1, 'Как в жизни'], [60, 'Час за минуту'], [1440, 'Сутки за минуту'], [8640, 'Сутки за 10 с'], ['y', 'Год за 24 с']]
const gc = (a, b) => { const p = uv3(a.lat, a.lon), q = uv3(b.lat, b.lon); return Math.acos(clamp(p[0] * q[0] + p[1] * q[1] + p[2] * q[2], -1, 1)) * 6371 }
const dk = (a, b) => { const r = (90 - a.lat) * KM, s = (90 - b.lat) * KM; return Math.sqrt(Math.max(0, r * r + s * s - 2 * r * s * Math.cos((a.lon - b.lon) * R))) }
const box = a => '<div class="g">' + a.map(q => `<div><b>${q[1]}</b>${q[0]}</div>`).join('') + '</div>'
const opt = cur => PL.concat(PL.includes(cur) ? [] : [cur]).map((p, i) => `<option value="${i}"${p === cur ? ' selected' : ''}>${esc(p.n)}</option>`).join('')
const near108 = p => CH.length ? CH.reduce((a, c) => gc(p, c) < gc(p, a) ? c : a) : null
const phN = a => ['новолуние', 'растущий серп', 'первая четверть', 'растущая луна', 'полнолуние', 'убывающая луна', 'последняя четверть', 'убывающий серп'][Math.floor(S.mod(a + 22.5) / 45)]
function liftText (h) {
  const q = [[0.004, 'Земля. Точка покоя: среда стоит, свет идёт прямо.'], [0.14, 'Тихий слой. Здесь облака, самолёты и мы. Ровный полёт здесь и есть прямая.'], [0.42, 'Слой луны. Среда ещё медленная, поэтому луна отстаёт сильнее всех.'], [0.66, 'Слой солнца. Среда почти догоняет звёзды и теряет один круг за год.'], [0.93, 'Слой планет. Чем выше планета, тем меньше она отстаёт.'], [0.985, 'Звёзды: узлы света, который гребень поймал и не выпускает.'], [1.03, 'Гребень. Самая плотная среда. Вес равен нулю.'], [1.3, 'За гребнем. Среда редеет, и давление толкает уже наружу.'], [9, 'Межмирье. Среда стоит, темно и тихо. Отсюда видно купола соседних миров.']]
  return q.find(a => h <= a[0])[1]
}
const liftBox = () => { const h = st.lift, w = h < 1 ? Math.cos(Math.PI / 2 * h) : -Math.min(1, (h - 1) * 8) * Math.exp(-(((h - 1) / 0.25) ** 2)); return `<p>${liftText(h)}</p>` + box([['плотность среды', nf(dens(h) * 100) + '%'], ['вес', (Math.abs(w) < 0.005 ? '0' : nf(w * 100)) + '%'], ['скорость вихря здесь', nf(h < 1 ? h * 2 * Math.PI * (90 - st.pl.lat) * KM / 23.934 : 2 * Math.PI * (90 - st.pl.lat) * KM / 23.934 * Math.exp(-(((h - 1) / 0.2) ** 2))) + ' км/ч'], ['высота над землёй', nf(h * RE * 1000 * Math.sqrt(Math.max(0, 1 - ((90 - st.pl.lat) * KM / 21000) ** 2))) + ' км']]) }
const PAN = {
  lay: () => '<h2>Слои</h2>' + LAY.map(g => `<h3>${g[0]}</h3><div class="ch">${g[1].map(b => `<button data-l="${b[0]}" aria-pressed="${!!st.on[b[0]]}">${b[1]}</button>`).join('')}</div>`).join('') + `<label class="s"><span>Высота неба <b>×${nf(st.V, 1)}</b></span><input type="range" id="rV" min="1" max="3" step="0.1" value="${st.V}"></label><label class="s"><span>Диск → шар <b>${nf(st.c * 100)}%</b></span><input type="range" id="rC" min="0" max="1" step="0.01" value="${st.c}"></label><p class="d">Одна и та же карта и одно и то же небо: меняется только то, как свёрнут лист.</p>`,
  time: () => { const pl = st.pl, m = minOf(); return `<h2>Время</h2><div class="ch"><button data-now>Сейчас</button>${RATES.map(r => `<button data-r="${r[0]}" aria-pressed="${st.play && (r[0] === 'y' ? st.year : !st.year && st.rate === r[0])}">${r[1]}</button>`).join('')}</div><label class="s"><span>Час, ${esc(pl.n)} <b id="tH">${hhmm(pl, st.t)}</b></span><input type="range" id="rH" min="0" max="1439" step="1" value="${m}"></label><label class="s"><span>Дата</span><input type="date" id="rD" value="${isoD()}"></label><div id="live">${timeBox()}</div><p class="d">Солнце идёт по диску как часовая стрелка: на каком оно меридиане, там сейчас полдень.</p>` },
  place: () => `<h2>Место</h2><select id="sP" aria-label="Место">${opt(st.pl)}</select><div id="live">${placeBox()}</div><p class="d">Коснись любой точки карты, чтобы встать туда.</p><div class="ch"><button data-v="sky">Небо отсюда</button><button data-p="lift">Подняться отсюда</button><button data-p="check">Расстояния</button></div>`,
  lift: () => `<h2>Подъём за гребень</h2><p class="d">${esc(st.pl.n)}: вверх сквозь все слои.</p><div class="ch"><button data-climb>Лететь вверх</button><button data-v="cut">Показать разрез</button></div><label class="s"><span>Высота <b id="lH">${nf(st.lift * 100)}% до гребня</b></span><input type="range" id="rL" min="0" max="1.6" step="0.005" value="${st.lift}"></label><div id="dn" aria-hidden="true"></div><div id="live">${liftBox()}</div>`,
  check: () => { const a = st.pl, b = st.b, x = dk(a, b), y = gc(a, b); return `<h2>Расстояния</h2><select id="sP" aria-label="Откуда">${opt(a)}</select><div style="height:8px"></div><select id="sB" aria-label="Куда">${opt(b)}</select>${box([['по диску', nf(x) + ' км'], ['по настоящей Земле', nf(y) + ' км']])}<p>${x / y > 1.15 ? `Диск растягивает этот путь в ${nf(x / y, 1)} раза. Это главная трещина модели: чем южнее, тем сильнее.` : 'Здесь диск почти не врёт: разница мала.'}</p><div class="ch"><button data-pair="14,12">Сидней — Сантьяго</button><button data-pair="13,14">Кейптаун — Сидней</button><button data-pair="0,4">Батуми — Москва</button><button data-v="ball">Свернуть в шар</button></div><p class="d" style="margin-top:10px">Когда лист свёрнут в шар, все расстояния сходятся.</p>` },
  law: () => `<h2>Законы этого мира</h2><p class="d">Придуманный мир Макса, а не описание настоящего. Карта, время и небо настоящие.</p><ol><li><b>Всё заполнено одной средой.</b> Она бывает в покое и в движении. Земля стоит, небо вращается: оборот за 23 ч 56 мин.</li><li><b>Где движение быстрее, там среда плотнее.</b> На высоте гребня плотность наибольшая. Это и есть купол, но не твёрдый, а как стенка водоворота.</li><li><b>Свет клонится к плотному, вещи выталкивает к покою.</b> Отсюда закат, пойманный свет звёзд и тяжесть.</li></ol><h3>Что вокруг</h3><p>Поток поднимается у оси, расходится под гребнем, уходит вниз за Антарктидой и возвращается под землёй. Соседние вихри вращаются навстречу, как шестерни. Над нами висит зеркальный мир: его земля обращена к нашей.</p><h3>Четыре соседа</h3><p>Миры Действия, Внутренний, Реализации и Сути названы по Четырём Векторам. Коснись любого, чтобы подлететь.</p><h3>Где модель трещит</h3><p>Южные расстояния выходят слишком большими, а в южном небе есть второй центр вращения. Обе трещины исчезают, если свернуть лист в шар.</p><div class="ch"><button data-p="check">Проверить расстояния</button><button data-v="ball">Свернуть в шар</button></div>`
}
const minOf = () => { const [h, m] = hhmm(st.pl, st.t).split(':'); return +h % 24 * 60 + +m }
const isoD = () => { const p = Object.fromEntries(dfm(st.pl.tz || 'UTC', { year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(st.t).map(q => [q.type, q.value])); return `${p.year}-${p.month}-${p.day}` }
const timeBox = () => { const r = (90 - N.sL.lat) * KM; return box([['круг солнца, радиус', nf(r) + ' км'], ['скорость солнца', nf(2 * Math.PI * r / 24) + ' км/ч'], ['солнце над точкой', `${nf(Math.abs(N.sL.lat), 1)}° ${N.sL.lat < 0 ? 'ю.' : 'с.'} ${nf(Math.abs(N.sL.lon), 1)}° ${N.sL.lon < 0 ? 'з.' : 'в.'}`], ['луна', phN(S.phase(N.d))]]) }
const placeBox = () => { const p = st.pl, s = S.altaz(p.lat, p.lon, N.s, N.g), t = S.sunTimes(p.lat, p.lon, st.t), c = near108(p); return box([['координаты', `${nf(Math.abs(p.lat), 1)}° ${p.lat < 0 ? 'ю.' : 'с.'} ${nf(Math.abs(p.lon), 1)}° ${p.lon < 0 ? 'з.' : 'в.'}`], [p.tz ? 'местное время' : 'солнечное время', hhmm(p, st.t)], ['высота солнца', nf(s.alt, 1) + '°'], [t.polar ? 'сегодня' : 'восход и закат', t.polar ? (t.polar > 0 ? 'солнце не заходит' : 'полярная ночь') : hhmm(p, t.rise) + ' – ' + hhmm(p, t.set)], [p.lat >= 0 ? 'высота Полярной' : 'высота южного центра', nf(Math.abs(p.lat)) + '°'], ['до точки под Полярной', nf((90 - p.lat) * KM) + ' км']]) + (c ? `<p>Ближайшая глава игры: <a href="../krug/#${c.n}">${c.n} · ${esc(c.place)}</a></p>` : '') }
const DOCK = [['lay', 'Слои', '<path d="M12 4l8 4.5-8 4.5-8-4.5zM4 13l8 4.5 8-4.5"/>'], ['time', 'Время', '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>'], ['place', 'Место', '<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0C18.5 15 12 21 12 21z"/><circle cx="12" cy="10" r="2.3"/>'], ['lift', 'Подъём', '<path d="M12 20V5M6 11l6-6 6 6"/>'], ['law', 'Законы', '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM9 9h6M9 13h6"/>']]
function panel (k, keep) { calc(); const p = $('#pan'), y = p.scrollTop; if (st.pan === k && !keep) k = null; st.pan = k; p.hidden = !k; for (const b of $('#dock').children) b.classList.toggle('on', b.dataset.p === k); if (!k) return; p.innerHTML = '<button id="px" aria-label="Закрыть">✕</button>' + PAN[k](); p.scrollTop = keep ? y : 0 }
const setPlace = p => { st.pl = p; if (st.pan) panel(st.pan, 1); if (st.view === 'cut') VIEWS.cut[1]() }
function onTap (e) {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset
  if (b.id === 'px') return panel(null); if (d.v) return view(d.v); if (d.p) return panel(d.p)
  if (d.l) { st.on[d.l] = st.on[d.l] ? 0 : 1; b.setAttribute('aria-pressed', !!st.on[d.l]); if (d.l === 'section' && st.on.section) setC(0); return }
  if ('now' in d) { st.t = Date.now(); st.rate = 1; st.year = false; st.play = true; icon(); return tick0() }
  if (d.r) { st.play = true; st.year = d.r === 'y'; if (!st.year) st.rate = +d.r; icon(); return panel('time', 1) }
  if (d.pair) { const [i, j] = d.pair.split(',').map(Number); st.b = PL[j]; return setPlace(PL[i]) }
  if ('climb' in d) { if (st.c) setC(0); if (st.view === 'sky') view('world'); st.on.section = 0; st.on.neigh = 1; climb = { s: performance.now(), a: st.lift > 1.3 ? 0 : st.lift }; fly = null }
}
const tick0 = () => { calc(); if (st.pan) panel(st.pan, 1) }
$('#pan').addEventListener('click', onTap); $('#dock').addEventListener('click', onTap); $('#seg').addEventListener('click', onTap)
$('#pan').addEventListener('input', e => { const i = e.target.id, v = e.target.value
  if (i === 'rV') { st.V = +v; e.target.previousElementSibling.lastElementChild.textContent = '×' + nf(st.V, 1) }
  if (i === 'rC') { morph = null; st.c = +v; if (st.c > 0.01) st.on.section = 0; e.target.previousElementSibling.lastElementChild.textContent = nf(st.c * 100) + '%' }
  if (i === 'rL') { st.lift = +v; climb = null; $('#lH').textContent = nf(st.lift * 100) + '% до гребня'; $('#live').innerHTML = liftBox() }
  if (i === 'rH') { st.t += (+v - minOf()) * 6e4; st.play = false; icon(); calc(); $('#tH').textContent = hhmm(st.pl, st.t); $('#live').innerHTML = timeBox() }
  if (i === 'rD' && v) { st.t += Date.parse(v) - Date.parse(isoD()); calc(); $('#live').innerHTML = timeBox() }
  if (i === 'sP') setPlace(PL[+v] || st.pl); if (i === 'sB') { st.b = PL[+v]; panel('check', 1) } })
const icon = () => { $('#play').innerHTML = st.play ? '<svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor"><path d="M2 1h3.5v12H2zM8.5 1H12v12H8.5z"/></svg>' : '<svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor"><path d="M3 1l10 6-10 6z"/></svg>' }
$('#play').onclick = () => { st.play = !st.play; icon(); if (st.pan === 'time') panel('time', 1) }
$('#seg').innerHTML = Object.entries(VIEWS).map(([k, v]) => `<button data-v="${k}">${v[0]}</button>`).join(''); $('#dock').innerHTML = DOCK.map(d => `<button data-p="${d[0]}"><svg viewBox="0 0 24 24">${d[2]}</svg>${d[1]}</button>`).join('')

/* ---------- касания: выбор точки, соседа, обзор неба ---------- */
const ptr = new Map(); let mv = 0, pinch = 0; const cv = rn.domElement
cv.addEventListener('pointerdown', e => { ptr.set(e.pointerId, [e.clientX, e.clientY]); if (ptr.size === 1) mv = 0; else mv = 99; fly = null; climb = null; if (st.view === 'sky') cv.setPointerCapture(e.pointerId) })
cv.addEventListener('pointermove', e => { const p = ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; mv += Math.abs(dx) + Math.abs(dy); p[0] = e.clientX; p[1] = e.clientY; if (st.view !== 'sky') return
  if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) look.fov = clamp(look.fov * pinch / d, 18, 105); pinch = d } else { const k = look.fov / innerHeight; look.yaw = S.mod(look.yaw - dx * k); look.pit = clamp(look.pit + dy * k, -35, 89) } })
const end = e => { if (ptr.delete(e.pointerId) && e.type === 'pointerup' && mv < 9 && st.view !== 'sky') pick(e); if (ptr.size < 2) pinch = 0 }
cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end); cv.addEventListener('wheel', e => { fly = null; climb = null; if (st.view === 'sky') { e.preventDefault(); look.fov = clamp(look.fov * Math.exp(e.deltaY * 0.0012), 18, 105) } }, { passive: false })
const rc = new T.Raycaster()
function pick (e) {
  rc.setFromCamera(new T.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), cam); const o = rc.ray.origin, d = rc.ray.direction; let h = null
  if (st.c > 0.98) { const b = o.dot(d), q = b * b - o.lengthSq() + RE * RE; if (q < 0) return; const p = o.clone().addScaledVector(d, -b - Math.sqrt(q)); h = { lat: Math.asin(p.y / RE) / R, lon: Math.atan2(-p.z, p.x) / R } } else if (st.c < 0.02) {
    let best = 1e9, wd = null; const hit = y => { const k = (y - o.y) / d.y; return k > 0 ? k : 1e9 }
    const k0 = hit(0), p0 = o.clone().addScaledVector(d, k0), r = Math.hypot(p0.x, p0.z); if (k0 < 1e8 && r < Math.PI * RE && o.y > 0) { best = k0; h = { lat: 90 - r / RE / R, lon: Math.atan2(-p0.z, p0.x) / R } }
    if (nGrp.visible) for (const w of worlds) { const k = hit(w.org.y); if (k > best) continue; const p = o.clone().addScaledVector(d, k); if (Math.hypot(p.x - w.org.x, p.z - w.org.z) < 20) { best = k; wd = w; h = null } }
    if (wd) { const y = wd.mir > 0 ? 26 : -24; go(wd.org.clone().add(new T.Vector3(18, y, 38).multiplyScalar(asp())), wd.org.clone().add(new T.Vector3(0, wd.mir * 2, 0)), 2600); return }
  }
  if (!h) return; let n = null; if (st.on.ch108) { const c = near108(h); if (gc(c, h) < 450) n = { n: `Глава ${c.n} · ${c.place}`, lat: c.lat, lon: c.lon } } const p = n || PL.find(q => gc(q, h) < 260) || { n: 'Точка на карте', ...h }
  st.pl = p; panel('place', st.pan === 'place')
}

/* ---------- ход ---------- */
let last = performance.now(), acc = 0, slow = 0, clk = '', shift = 0, shX = 0
function step (now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now; U.t.value += dt
  if (st.play) { if (st.year) { acc += dt * 365 / 24; const k = Math.floor(acc); acc -= k; st.t += k * 864e5 } else st.t += dt * 1000 * st.rate }
  if (morph) { const k = Math.min(1, (now - morph.s) / 2200); st.c = mix(morph.a, morph.b, ease(k)); if (k === 1) { st.c = morph.b; morph = null } } U.c.value = st.c; U.V.value = st.V
  calc()
  // открытая панель на телефоне: мир смещается в свободную часть экрана
  const pe = $('#pan'), want = st.pan && innerWidth < 900 ? (pe.offsetHeight + 74) / 2 - 50 : 0, wx = st.pan && innerWidth >= 900 ? 200 : 0, kk = Math.min(1, dt * 7); shift += (want - shift) * kk; shX += (wx - shX) * kk; for (const q of [cam, sCam]) Math.abs(shift) + Math.abs(shX) < 0.5 ? q.clearViewOffset() : q.setViewOffset(innerWidth, innerHeight, shX, shift, innerWidth, innerHeight)
  if (fly) { const k = Math.min(1, (now - fly.s) / fly.ms), q = ease(k); cam.position.lerpVectors(fly.p0, fly.p, q); ct.target.lerpVectors(fly.t0, fly.t, q); if (k === 1) fly = null }
  if (climb) { const k = Math.min(1, (now - climb.s) / 17000); st.lift = mix(climb.a, 1.55, k); const p = P(st.pl.lat, st.pl.lon, st.lift, 0.1), o = flatDir(-70, 0, 1), w = ease(clamp((st.lift - 0.9) / 0.6, 0, 1)); const cp = p.clone().addScaledVector(o, mix(4, 26, w)).add(new T.Vector3(0, mix(1.4, 9, w), 0)); cam.position.lerp(cp, 0.06); ct.target.lerp(p, 0.09); if (st.pan === 'lift') { $('#rL').value = st.lift; $('#lH').textContent = nf(st.lift * 100) + '% до гребня' } if (k === 1) climb = null }
  if (st.view === 'sky') { frameSky(); rn.render(ss, sCam); layout(sCam) } else { ct.update(); cam.updateMatrixWorld(); frame3d(); rn.render(sc, cam); layout(cam) }
  const s = hhmm(st.pl, st.t) + dateS(st.pl, st.t); if (s !== clk) { clk = s; $('#ckT').textContent = hhmm(st.pl, st.t); $('#ckD').textContent = dateS(st.pl, st.t) }
  if (now - slow > 350) { slow = now; const l = $('#live'); if (l && st.pan === 'lift' && climb) l.innerHTML = liftBox(); else if (l && st.play && st.pan === 'time') { l.innerHTML = timeBox(); const r = $('#rH'); if (document.activeElement !== r) r.value = minOf(); $('#tH').textContent = hhmm(st.pl, st.t) } else if (l && st.play && st.pan === 'place' && !l.matches(':hover')) l.innerHTML = placeBox() }
}
const loop = n => { step(n); if (!window.MIR.stop) requestAnimationFrame(loop) }
function size () { rn.setSize(innerWidth, innerHeight, false); cam.aspect = sCam.aspect = innerWidth / innerHeight; cam.fov = cam.aspect < 1 ? 58 : 42; cam.updateProjectionMatrix(); U.px.value = rn.getPixelRatio() } addEventListener('resize', size)
window.MIR = { st, view, panel, step, cam, ct, look, S, now: () => N, stop: false, rays: ray, PL }
size(); icon(); calc(); cam.position.copy(flatDir(-62, 46, 74).multiplyScalar(asp()))
const [dayT, ngtT] = await Promise.all([tex('day.jpg'), tex('night.jpg')]); GU.day.value = dayT; GU.ngt.value = ngtT
const h0 = location.hash.slice(1); view(VIEWS[h0] ? h0 : 'world', 1); requestAnimationFrame(n => { last = n; loop(n); $('#boot').classList.add('off') })
