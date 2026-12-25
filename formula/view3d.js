/* Объёмная линия на WebGL2: каждый отрезок — тонкая полоска, повёрнутая к зрителю. Ближнее ярче и толще, дальнее темнее.
   Если WebGL нет, app.js рисует то же самое на обычном холсте. */
const VS = `#version 300 es
in vec2 q;in vec4 a,b;uniform vec4 R;uniform vec4 V;uniform vec2 S;uniform float W,hide;out float d;out float e;
vec4 P(vec3 p){float u=p.x*R.x+p.z*R.y,w=-p.x*R.y+p.z*R.x,v=p.y*R.z+w*R.w,t=-p.y*R.w+w*R.z,s=5./(5.-t);return vec4(V.x+u*s*V.z,V.y+v*s*V.z,t,s);}
void main(){if(hide>.5&&max(a.w,b.w)>.5){gl_Position=vec4(2.,2.,2.,1.);return;}
vec4 A=P(a.xyz),B=P(b.xyz);vec2 g=B.xy-A.xy;float l=length(g);g=l>1e-4?g/l:vec2(1.,0.);vec2 n=vec2(-g.y,g.x);vec4 C=q.x<.5?A:B;float w=W*C.w*.5+.5;vec2 p=C.xy+n*q.y*w+g*(q.x*2.-1.)*min(w*.5,.8);
d=C.z;e=q.y*w;gl_Position=vec4(p.x/S.x*2.-1.,1.-p.y/S.y*2.,-C.z*.3,1.);}`
const FS = `#version 300 es
precision highp float;in float d;in float e;uniform vec3 K,G;uniform float dim,W;out vec4 o;void main(){float t=clamp((d+1.1)/2.2,0.,1.);vec3 c=mix(G,K,mix(1.,min(1.,.32+.74*t),dim));float a=clamp(W*.5+.5-abs(e)+.35,0.,1.);if(a<.08)discard;o=vec4(c*a,a);}`
export class Lines3D {
  constructor () {
    const c = this.c = document.createElement('canvas'), g = this.g = c.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true }); if (!g) throw new Error('нет WebGL2')
    const sh = (t, s) => { const o = g.createShader(t); g.shaderSource(o, s); g.compileShader(o); if (!g.getShaderParameter(o, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(o)); return o }, p = this.p = g.createProgram()
    g.attachShader(p, sh(g.VERTEX_SHADER, VS)); g.attachShader(p, sh(g.FRAGMENT_SHADER, FS)); ['q', 'a', 'b'].forEach((n, i) => g.bindAttribLocation(p, i, n)); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p)); g.useProgram(p)
    this.u = {}; for (const n of ['R', 'V', 'S', 'W', 'hide', 'K', 'G', 'dim']) this.u[n] = g.getUniformLocation(p, n)
    this.quad = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, this.quad); g.bufferData(g.ARRAY_BUFFER, new Float32Array([0, -1, 0, 1, 1, -1, 1, 1]), g.STATIC_DRAW)
    g.enable(g.DEPTH_TEST); g.depthFunc(g.LEQUAL); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); this.set = {}
    c.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true })
  }
  // загрузить линию: x, y, z и отметки «перо поднято»
  put (id, f, up) { const g = this.g, n = f.x.length, s = up ? up.length / n : 0, a = new Float32Array(4 * (n + 1)); for (let i = 0; i <= n; i++) { const j = i % n; a[4 * i] = f.x[j]; a[4 * i + 1] = f.y[j]; a[4 * i + 2] = f.z[j]; a[4 * i + 3] = up ? up[(j * s) | 0] : 0 }
    let o = this.set[id]; if (!o) { o = this.set[id] = { v: g.createVertexArray(), b: g.createBuffer() }; g.bindVertexArray(o.v); g.bindBuffer(g.ARRAY_BUFFER, this.quad); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0); g.bindBuffer(g.ARRAY_BUFFER, o.b); for (const [i, q] of [[1, 0], [2, 16]]) { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, 4, g.FLOAT, false, 16, q); g.vertexAttribDivisor(i, 1) } }
    g.bindBuffer(g.ARRAY_BUFFER, o.b); g.bufferData(g.ARRAY_BUFFER, a, g.DYNAMIC_DRAW); o.n = n }
  begin (w, h) { const { c, g } = this; if (c.width !== w || c.height !== h) { c.width = w; c.height = h } g.viewport(0, 0, w, h); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT) }
  draw (id, n, v, k, W, dim, hide, bg = [0.02, 0.024, 0.03]) { const o = this.set[id], { g, u, c } = this; if (!o || n < 1) return; g.bindVertexArray(o.v); g.uniform4f(u.R, Math.cos(v.a), Math.sin(v.a), Math.cos(v.b), Math.sin(v.b)); g.uniform4f(u.V, v.x, v.y, v.k, 0); g.uniform2f(u.S, c.width, c.height); g.uniform1f(u.W, W); g.uniform1f(u.hide, hide ? 1 : 0); g.uniform1f(u.dim, dim); g.uniform3f(u.K, ...k); g.uniform3f(u.G, ...bg); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, Math.min(n, o.n)) }
}
