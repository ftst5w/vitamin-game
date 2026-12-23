/* ---------- a tiny 3D stage: lit, two-part capsules drawn in a single instanced call ---------- */
// No library. One mesh, one shader, up to MAX capsules; resolution drops by itself if the device falls behind.
class Stage3D {
  static MAX = 520;
  static STRIDE = 18; // position 3, basis 9, colour 3, open, glow, alpha
  constructor(canvas) {
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('no webgl2');
    this.cv = canvas; this.gl = gl; this.q = 1; this.slow = 0; this.n = 0;
    this.data = new Float32Array(Stage3D.MAX * Stage3D.STRIDE);
    this.cam = { x: 0, y: 0, z: 10, tx: 0, ty: 0, tz: 0, roll: 0, fov: 50, shake: 0 };
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const p = this.p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, `#version 300 es
      layout(location=0) in vec4 aPos; layout(location=1) in vec3 aNor; // aPos.w: +1 coloured half, -1 white half
      layout(location=2) in vec3 iPos; layout(location=3) in vec3 iX; layout(location=4) in vec3 iY; layout(location=5) in vec3 iZ;
      layout(location=6) in vec3 iCol; layout(location=7) in vec3 iFx;
      uniform mat4 uVP; out vec3 vN; out vec3 vW; out vec3 vC; out vec3 vFx; out float vY;
      void main(){
        vec3 q = aPos.xyz; float o = iFx.x;
        // opening: the halves slide apart and lean away from each other
        float a = o * .16 * aPos.w, c = cos(a), s = sin(a);
        q.xy = mat2(c, s, -s, c) * q.xy; vec3 n = aNor; n.xy = mat2(c, s, -s, c) * n.xy;
        q.y += o * aPos.w;
        vec3 w = iPos + iX * q.x + iY * q.y + iZ * q.z;
        vN = normalize(iX / dot(iX, iX) * n.x + iY / dot(iY, iY) * n.y + iZ / dot(iZ, iZ) * n.z);
        vW = w; vC = aPos.w > 0. ? iCol : vec3(.93, .97, .95); vFx = iFx; vY = aPos.y;
        gl_Position = uVP * vec4(w, 1.);
      }`));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, `#version 300 es
      precision highp float; in vec3 vN; in vec3 vW; in vec3 vC; in vec3 vFx; in float vY; uniform vec3 uEye; uniform vec2 uFog; out vec4 o;
      void main(){
        vec3 v = normalize(uEye - vW), n = normalize(vN); bool inside = !gl_FrontFacing; if (inside) n = -n;
        vec3 k = normalize(vec3(.45, .8, .6)), r = normalize(vec3(-.8, .1, -.5));
        float d = max(dot(n, k), 0.), rim = pow(1. - max(dot(n, v), 0.), 3.);
        vec3 h = normalize(k + v), h2 = normalize(normalize(vec3(-.7, .3, .7)) + v);
        float gloss = pow(max(dot(n, h), 0.), 90.) * 1.1 + pow(max(dot(n, h2), 0.), 40.) * .3;
        vec3 c = vC * (vec3(.2, .27, .26) + d * vec3(.88, .84, .76)) + rim * (vec3(.5, .8, .68) * .5 + max(dot(n, r), 0.) * vec3(1., .8, .45) * .6) + gloss;
        if (inside) c = mix(vec3(.08, .1, .08), vec3(1., .82, .42) * 1.25, clamp(vFx.x * 1.6, 0., 1.));
        c = mix(c, vC * 1.12 + .06, vFx.y);
        float a = vFx.z * (1. - smoothstep(uFog.x, uFog.y, distance(uEye, vW)));
        o = vec4(min(c, 1.) * a, a);
      }`));
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    this.u = { vp: gl.getUniformLocation(p, 'uVP'), eye: gl.getUniformLocation(p, 'uEye'), fog: gl.getUniformLocation(p, 'uFog') };
    // unit capsule along y: radius 1, half length 2.35
    const V = [], I = [], S = 20, R = 7, L = 1.35;
    for (const side of [1, -1]) {
      const base = V.length / 7;
      for (let j = 0; j <= R + 1; j++) {
        const t = j ? (j - 1) / R * Math.PI / 2 : 0, y = j ? L + Math.sin(t) : 0, rad = j ? Math.cos(t) : 1, ny = j ? Math.sin(t) : 0;
        for (let i = 0; i <= S; i++) { const a = i / S * Math.PI * 2, x = Math.cos(a), z = Math.sin(a); V.push(x * rad, y * side, z * rad, side, x * (j ? Math.cos(t) : 1), ny * side, z * (j ? Math.cos(t) : 1)); }
      }
      for (let j = 0; j <= R; j++) for (let i = 0; i < S; i++) {
        const a = base + j * (S + 1) + i, b = a + S + 1;
        side > 0 ? I.push(a, b, a + 1, a + 1, b, b + 1) : I.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
    this.count = I.length; this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
    const buf = (t, d, m) => { const b = gl.createBuffer(); gl.bindBuffer(t, b); gl.bufferData(t, d, m); return b; };
    buf(gl.ARRAY_BUFFER, new Float32Array(V), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 28, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 28, 16);
    buf(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(I), gl.STATIC_DRAW);
    this.ib = buf(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    for (let k = 0; k < 6; k++) { gl.enableVertexAttribArray(2 + k); gl.vertexAttribPointer(2 + k, 3, gl.FLOAT, false, 72, k * 12); gl.vertexAttribDivisor(2 + k, 1); }
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }
  begin() { this.n = 0; }
  // rx, ry, rz in radians; s radius; l length factor; open 0..n
  put(x, y, z, s, col, rx = 0, ry = 0, rz = 0, l = 1, open = 0, glow = 0, alpha = 1) {
    if (this.n >= Stage3D.MAX || alpha <= .01) return;
    const d = this.data, i = this.n++ * 18, a = Math.cos(rx), b = Math.sin(rx), c = Math.cos(ry), e = Math.sin(ry), f = Math.cos(rz), g = Math.sin(rz), sl = s * l;
    d[i] = x; d[i + 1] = y; d[i + 2] = z;
    // R = Rz * Ry * Rx, columns scaled
    d[i + 3] = f * c * s; d[i + 4] = g * c * s; d[i + 5] = -e * s;
    d[i + 6] = (f * e * b - g * a) * sl; d[i + 7] = (g * e * b + f * a) * sl; d[i + 8] = c * b * sl;
    d[i + 9] = (f * e * a + g * b) * s; d[i + 10] = (g * e * a - f * b) * s; d[i + 11] = c * a * s;
    d[i + 12] = col[0]; d[i + 13] = col[1]; d[i + 14] = col[2]; d[i + 15] = open; d[i + 16] = glow; d[i + 17] = alpha;
  }
  size() {
    const w = this.cv.clientWidth, h = this.cv.clientHeight, z = Math.min(devicePixelRatio || 1, 1.5, 1920 / w) * this.q, W = Math.round(w * z), H = Math.round(h * z);
    if (this.cv.width !== W || this.cv.height !== H) { this.cv.width = W; this.cv.height = H; }
    this.aspect = w / h;
  }
  // called with the frame time: three slow stretches in a row lower the resolution one notch
  pace(ms) { this.slow = ms > 26 ? this.slow + 1 : Math.max(0, this.slow - .5); if (this.slow > 14 && this.q > .45) { this.q *= .78; this.slow = 0; } }
  end(fogNear = 40, fogFar = 90) {
    const { gl, cam: c } = this; this.size();
    const j = c.shake, ex = c.x + (Math.random() - .5) * j, ey = c.y + (Math.random() - .5) * j, ez = c.z;
    let zx = ex - c.tx, zy = ey - c.ty, zz = ez - c.tz, m = Math.hypot(zx, zy, zz) || 1; zx /= m; zy /= m; zz /= m;
    let xx = zz, xz = -zx; m = Math.hypot(xx, xz) || 1; xx /= m; xz /= m; // world up is y
    let yx = zy * xz, yy = zz * xx - zx * xz, yz = -zy * xx;
    const cr = Math.cos(c.roll), sr = Math.sin(c.roll), X = [xx * cr + yx * sr, yy * sr, xz * cr + yz * sr], Y = [yx * cr - xx * sr, yy * cr, yz * cr - xz * sr], Z = [zx, zy, zz];
    // the field of view is held on the short side, so a phone sees as much as a TV
    const t = 1 / Math.tan(c.fov * Math.PI / 360), fx = this.aspect > 1 ? t / this.aspect : t, fy = this.aspect > 1 ? t : t * this.aspect, N = .3, F = 220;
    const e = v => -(v[0] * ex + v[1] * ey + v[2] * ez), A = (F + N) / (N - F), B = 2 * F * N / (N - F);
    const vp = this.vp = new Float32Array([X[0] * fx, Y[0] * fy, Z[0] * A, -Z[0], X[1] * fx, Y[1] * fy, Z[1] * A, -Z[1], X[2] * fx, Y[2] * fy, Z[2] * A, -Z[2], e(X) * fx, e(Y) * fy, e(Z) * A + B, -e(Z)]);
    gl.viewport(0, 0, this.cv.width, this.cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (!this.n) return;
    gl.useProgram(this.p); gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data, 0, this.n * 18);
    gl.uniformMatrix4fv(this.u.vp, false, vp); gl.uniform3f(this.u.eye, ex, ey, ez); gl.uniform2f(this.u.fog, fogNear, fogFar);
    gl.drawElementsInstanced(gl.TRIANGLES, this.count, gl.UNSIGNED_SHORT, 0, this.n);
  }
  // world point to fractions of the canvas (0..1), for pinning Arabic text to 3D objects
  project(x, y, z) {
    const m = this.vp; if (!m) return [.5, .5]; const w = m[3] * x + m[7] * y + m[11] * z + m[15];
    return [.5 + (m[0] * x + m[4] * y + m[8] * z + m[12]) / w / 2, .5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w / 2];
  }
}
// oklch to the plain rgb the shader works in
function rgbOf([l, c, h]) {
  const a = c * Math.cos(h * Math.PI / 180), b = c * Math.sin(h * Math.PI / 180), L = (l + .3963 * a + .2158 * b) ** 3, M = (l - .1056 * a - .0639 * b) ** 3, S = (l - .0895 * a - 1.2915 * b) ** 3;
  return [4.0767 * L - 3.3077 * M + .2310 * S, -1.2685 * L + 2.6098 * M - .3413 * S, -.0042 * L - .7034 * M + 1.7076 * S].map(v => { v = Math.max(0, Math.min(1, v)); return v <= .0031 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055; });
}
