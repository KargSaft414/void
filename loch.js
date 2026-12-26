'use strict'
// Schwarzes Loch. Fuer jeden Bildpunkt wird ein Lichtstrahl durch das
// Schwerefeld verfolgt, danach kommen Ueberstrahlung und Farbkurve wie bei Film.
// Beim Laden entzuendet sich die Scheibe von innen nach aussen, beim
// Spielstart faellt die Kamera hinein.
const Hole = (() => {
  const none = { off: true, drop () {}, show () {}, theme () {}, scene () {} }
  const canvas = document.getElementById('sky')
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' })
  if (!gl) return none
  const still = matchMedia('(prefers-reduced-motion: reduce)')

  const VERT = 'attribute vec2 p; varying vec2 st; void main() { st = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }'
  const SCENE = `
  precision highp float;
  uniform vec2 res, center;
  uniform float unit, time, lit, fall, tilt, yaw, px, kind;
  uniform vec3 cool, mid, hot, mistA, mistB;

  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float soft(vec2 p, float wrap) {
    vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.);
    float a = mod(i.x, wrap), b = mod(i.x + 1., wrap);
    return mix(mix(hash(vec2(a, i.y)), hash(vec2(b, i.y)), f.x), mix(hash(vec2(a, i.y + 1.)), hash(vec2(b, i.y + 1.)), f.x), f.y);
  }
  float fbm(vec2 p) {
    float n = 0., a = .5;
    for (int i = 0; i < 5; i++) { n += a * soft(p, 4096.); p = mat2(1.62, 1.18, -1.18, 1.62) * p + 7.3; a *= .5; }
    return n;
  }
  // Gas: feine, lang gezogene Schlieren, die innen schneller kreisen
  float gas(float r, float a) {
    float s = 0., lr = log(r) * 9.;
    for (int k = 0; k < 2; k++) {
      float cyc = time / 26. + float(k) * .5, ph = fract(cyc), w = 1. - abs(ph * 2. - 1.);
      float turn = a / 6.28318 + (ph - .5) * 26. * .34 / pow(r, 1.5) + float(k) * .37;
      vec2 q = vec2(turn, lr + floor(cyc) * 17.);
      float n = .50 * soft(vec2(q.x * 7., q.y * 1.3), 7.) + .28 * soft(vec2(q.x * 15., q.y * 4.2 + 9.), 15.)
              + .15 * soft(vec2(q.x * 31., q.y * 11. + 3.), 31.) + .07 * soft(vec2(q.x * 60., q.y * 27.), 60.);
      s += n * w;
    }
    return s;
  }
  vec3 stars(vec2 uv, float scale, float rare) {
    vec2 g = uv * scale, i = floor(g), f = fract(g) - .5;
    float h = hash(i + scale);
    if (h < rare) return vec3(0.);
    vec2 off = (vec2(hash(i + 3.1), hash(i + 7.7)) - .5) * .7;
    float m = pow((h - rare) / (1. - rare), 6.), size = max(.025, .75 * scale * px);
    float d = length(f - off) / size;
    vec3 tint = mix(vec3(.72, .78, 1.), vec3(1., .86, .78), hash(i + 1.9));
    return tint * exp(-d * d * 1.6) * (.10 + 1.7 * m) * (.88 + .12 * sin(time * (1. + 2. * h) + h * 900.));
  }
  // Sternschnuppen; weil sie im Hintergrund liegen, biegt das Loch auch ihre Bahn
  vec3 meteors(vec2 uv) {
    vec3 c = vec3(0.);
    for (int k = 0; k < 2; k++) {
      float every = 5.5 + float(k) * 4.3, t = time / every + float(k) * .43, n = floor(t), f = fract(t) * every / 1.15;
      if (f > 1.) continue;
      float half_ = hash(vec2(n, 9.1 + float(k))) > .5 ? 1. : -1., a = .35 + .45 * hash(vec2(n, 3.7));
      vec2 dir = vec2(half_ * cos(a), -sin(a)), from = vec2(half_ * (1.5 + 4. * hash(vec2(n, 1.3))), 4.4 + 2.2 * hash(vec2(n, 5.9)));
      vec2 q = uv - from - dir * f * 8.5; float along = dot(q, dir), side = length(q - dir * along);
      float tail = along < 0. ? exp(along * .42) : exp(-along * along * 500.);
      c += mix(mid, vec3(1.), .55) * tail * exp(-side * side / (.0022 + px * px * 1.2)) * sin(f * 3.14159) * 4.;
    }
    return c;
  }
  vec3 space(vec2 uv) {
    vec3 c = stars(uv, 2.6, .55) * .45 + stars(uv + 40., 1.3, .62) + stars(uv - 17., .55, .74) * 1.7;
    vec2 q = uv * .085;
    float w = fbm(q + vec2(time * .0016, 2.)), n = fbm(q * 1.7 + w * 1.6 + 5.), dust = fbm(q * 3.6 + w * 2.2 + 21.);
    float band = exp(-pow((uv.y * .93 - uv.x * .30 + 1.5 + (w - .5) * 9.) * .16, 2.));
    float cloud = smoothstep(.36, .86, n) * band;
    c *= 1. - .55 * cloud * dust;
    c += (cool * .11 * cloud + mid * .05 * smoothstep(.52, .92, n) * band) * (1. - .85 * smoothstep(.42, .72, dust));
    // Zwei leuchtende Nebel mit feinen Faeden und dunklen Staubbahnen
    float thread = pow(1. - abs(2. * fbm(q * 2.3 + vec2(w, n) * 2.6 + 11.) - 1.), 3.);
    float left = exp(-dot((uv - vec2(-13., 3.5)) * vec2(.085, .13), (uv - vec2(-13., 3.5)) * vec2(.085, .13)));
    float right = exp(-dot((uv - vec2(14., -4.5)) * vec2(.085, .12), (uv - vec2(14., -4.5)) * vec2(.085, .12)));
    float body = smoothstep(.22, .85, n * .75 + thread * .42), lanes = 1. - .88 * smoothstep(.44, .68, dust);
    vec3 mist = (mistA * left + mistB * right) * body * (.45 + 1.25 * thread) * lanes;
    mist += mix(mistA, mistB, smoothstep(-9., 9., uv.x)) * .10 * body * band * lanes;
    return c * .9 + mist * .13 + meteors(uv) + cool * .006;
  }
  const float IN = 2.15, OUT = 9.5, R = 2.58;

  // Sonnenfinsternis: Strahlenkranz, Bogen am Rand und der letzte Lichtpunkt
  vec3 eclipse(vec2 uv) {
    float r = length(uv) / R, a = atan(uv.y, uv.x), h = r - 1.;
    vec3 c = space(uv) * smoothstep(1., 1.02, r) * .75;
    vec2 d = uv / max(length(uv), .001);
    // Nahtlos rundherum: Rauschen auf dem Kreis statt ueber dem Winkel
    float w = fbm(d * 2.1 + vec2(time * .012, 7.)), s1 = fbm(d * 5.5 + w * 1.4 + vec2(3., -time * .015)), s2 = fbm(d * 17. + s1 * 2.);
    float reach = (.42 + 1.5 * pow(s1, 1.6) + .55 * pow(abs(d.x), 3.)) * mix(.15, 1., clamp(lit, 0., 1.));
    float out_ = max(h, 0.), ray = exp(-out_ / reach * 1.9) * (.35 + 1.5 * pow(s2, 1.5)) / (1. + out_ * 2.4);
    float rim = exp(-abs(h) * 34.), glow = exp(-out_ * 5.5), edge = smoothstep(-.004, .008, h);
    c += (mix(cool, mid, exp(-out_ * 1.5)) * ray * 1.7 + mix(mid, hot, .5) * glow * .62) * edge;
    c += hot * rim * edge * 1.7;
    // Feuerboegen
    float arc = smoothstep(.62, .95, fbm(d * 9. + vec2(time * .02, 40.)) * 1.55) * exp(-abs(h - .035) * 38.);
    c += mix(mid, mistB, .5) * arc * edge * 5.;
    // Diamantring
    vec2 q = uv - R * vec2(cos(.72 + yaw), sin(.72 + yaw)); float l = length(q);
    float beam = exp(-abs(q.y * .92 + q.x * .38) * 9.) * exp(-l * .55) + exp(-abs(q.x * .92 - q.y * .38) * 9.) * exp(-l * .9);
    c += (hot * (exp(-l * l * 5.) * 6. + .09 / (l * l + .05)) + mid * beam * 1.5) * mix(.2, 1., clamp(lit, 0., 1.)) * mix(exp(-l * 2.6) * .55, 1., edge);
    return c + mid * .012 * (1. - edge) * (1. + uv.y / R);
  }
  // Ringplanet: Nachtseite mit leuchtendem Rand, Wolkenbaender und Ringe aus Eis
  vec3 planet(vec2 uv) {
    vec3 L = normalize(vec3(-.86, .42, -.40)); float r = length(uv), nose = .19 + tilt * .35;
    vec3 c = space(uv);
    vec2 g = vec2(uv.x, uv.y / nose); float d = length(g) / R;
    // Ringe
    float x = (d - 1.32) / 1.25, dens = 0.; vec3 ice = vec3(0.);
    if (x > 0. && x < 1.) {
      float f = soft(vec2(d * 46., 3.), 4096.) * .5 + soft(vec2(d * 130., 9.), 4096.) * .3 + soft(vec2(d * 11., 1.), 4096.) * .5;
      dens = smoothstep(0., .03, x) * smoothstep(1., .9, x) * smoothstep(.22, .85, f) * (1. - .92 * smoothstep(.02, .0, abs(x - .56) - .025));
      float turn = atan(g.y, g.x), grain = .8 + .4 * hash(floor(vec2(d * 90., turn * 160. + time * .8 / d)));
      // Schatten des Planeten faellt nach rechts hinten
      vec2 sd = normalize(vec2(.86, .42 * .6)); float along = dot(g / R, sd), side = abs(dot(g / R, vec2(-sd.y, sd.x)));
      float shade = 1. - .93 * smoothstep(1.04, .94, side) * step(0., along);
      float load = smoothstep(lit + .05, lit - .05, x);
      ice = mix(mix(cool, mid, .7), hot, .25 + .6 * smoothstep(.3, 1., f)) * dens * grain * shade * (.5 + 1.1 * smoothstep(3.2, 1.2, length(g / R - vec2(-1.7, .2)))) * mix(.12, 1., load) * 1.35;
    }
    bool front = uv.y < 0.;
    if (!front) c = c * (1. - dens * .75) + ice;
    // Kugel
    float h = r / R - 1.;
    if (h < .012) {
      vec2 e = uv / R; float z = sqrt(max(0., 1. - dot(e, e))); vec3 n = vec3(e, z);
      float day = dot(n, L), lat = e.y * 1.02 + e.x * .12, lon = atan(e.x, z) * 1.1 + time * .012;
      float curl = fbm(vec2(lon * 2.6, lat * 5.) + 3.), band = fbm(vec2(lon * 1.1 + curl * .8, lat * 13. + curl * 1.7));
      vec3 skin = mix(mix(cool * .9, mid, smoothstep(.28, .62, band)), hot, smoothstep(.55, .85, band) * .65);
      vec3 ball = skin * smoothstep(-.04, .85, day) * 2.3;
      ball += mid * pow(1. - z, 3.2) * smoothstep(-.55, .5, day) * 2.4 + hot * pow(1. - z, 7.) * smoothstep(-.2, .6, day) * 2.2;
      ball += mid * .035 * pow(1. - z, 2.) + cool * .02;
      // Schattenband der Ringe
      ball *= 1. - .55 * smoothstep(.05, .0, abs(e.y + .20 + e.x * e.x * .10) - .035) * smoothstep(0., .3, day);
      c = mix(c, ball, smoothstep(.004, -.006, h));
    }
    float lightSide = smoothstep(-.7, .8, dot(uv / max(r, .001), normalize(L.xy)));
    c += (mid * exp(-max(h, 0.) * 9.) * .85 + hot * exp(-max(h, 0.) * 30.) * .9) * smoothstep(-.012, .004, h) * lightSide;
    if (front) c = c * (1. - dens * .8) + ice;
    // Zwei Monde
    vec2 m1 = uv - vec2(-6.6, 3.1), m2 = uv - vec2(7.4, 2.5); float a1 = length(m1) / .34, a2 = length(m2) / .17;
    if (a1 < 1.) c = mix(hot, mid, .35) * max(0., dot(vec3(m1 / .34, sqrt(1. - a1 * a1)), L)) * 1.6 * (.6 + .7 * fbm(m1 * 9.));
    if (a2 < 1.) c = mix(hot, mid, .6) * max(0., dot(vec3(m2 / .17, sqrt(1. - a2 * a2)), L)) * 1.4;
    return c;
  }

  void main() {
    vec2 uv = (gl_FragCoord.xy - center) / unit;
    float cr = cos(-.20), sr = sin(-.20);
    uv = mat2(cr, sr, -sr, cr) * uv;
    if (kind > .5) {
      vec2 at = uv * mix(1., .02, fall);
      vec3 c = kind < 1.5 ? eclipse(at) : planet(at);
      c *= 1. - smoothstep(.6, 1., fall);
      gl_FragColor = vec4(sqrt(clamp(c / 6., 0., 1.)), 1.);
      return;
    }
    float D = mix(26., 1.3, fall), F = 26.;
    float ct = cos(tilt), st = sin(tilt), cy = cos(yaw), sy = sin(yaw);
    vec3 fw = vec3(-sy * ct, -st, -cy * ct), rt = vec3(cy, 0., -sy), up = cross(rt, fw);
    vec3 p = -fw * D, v = normalize(fw * F + rt * uv.x + up * uv.y);
    float jit = hash(gl_FragCoord.xy + fract(time)), h2 = dot(cross(p, v), cross(p, v));
    vec3 col = vec3(0.); float free = 1., gone = 0., seen = 0.;
    // Weit draussen gibt es weder Scheibe noch nennenswerte Kruemmung
    if (length(uv) < 11.5 || fall > 0.) {
      if (D > 15.) p += v * (D - 13.);
      for (int i = 0; i < 170; i++) {
        float r = length(p);
        if (r < 1.) { gone = 1.; break; }
        if ((r > 13.5 && dot(p, v) > 0.) || free < .01) break;
        float dt = clamp(r * .085, .035, .6);
        if (i == 0) dt *= .4 + jit * .6;
        v += -1.5 * h2 * p / (r * r * r * r * r) * dt;
        vec3 q = p + v * dt;
        if (p.y * q.y < 0.) {
          vec3 c = mix(p, q, p.y / (p.y - q.y));
          float d = length(c.xz);
          if (d > IN && d < OUT) {
            float x = (d - IN) / (OUT - IN), g = gas(d, atan(c.z, c.x));
            vec2 flow = normalize(vec2(c.z, -c.x));
            float mu = dot(vec3(flow.x, 0., flow.y), -normalize(v)), beta = .56 / sqrt(d - .6);
            float dop = pow(1. / (1. - beta * mu * .95), 2.6);
            float inner = smoothstep(0., .035, x), edge = pow(1. - x, 1.7);
            float t = pow(IN / d, 1.15), dens = inner * edge * smoothstep(.20, .74, g + (1. - x) * .16);
            float glow = dens * (.35 + 1.5 * g) * dop * mix(.05, 1., smoothstep(lit + .06, lit - .06, x));
            float heat = clamp(t * 1.05 * pow(dop, .35) * (.55 + .7 * g), 0., 1.3);
            vec3 tone = mix(cool, mid, smoothstep(.12, .55, heat));
            tone = mix(tone, hot, smoothstep(.45, 1.05, heat));
            // Flach betrachtet schaut man durch mehr Gas
            float slab = min(1.9, .55 / max(abs(normalize(v).y), .2));
            seen += 1.;
            // Der hauchduenne Photonenring flimmert sonst
            if (seen > 2.5) glow *= .3 * smoothstep(.034, .020, px);
            col += free * tone * glow * (1.0 + 4.6 * t * t) * slab * .40;
            free *= 1. - clamp(dens * slab * .78, 0., .94);
          }
        }
        p = q;
      }
    }
    if (gone < .5 && free > .01) {
      vec3 d = normalize(v); float z = dot(d, fw);
      if (z > .02) {
        vec2 bent = vec2(dot(d, rt), dot(d, up)) / z * F;
        bent = mix(bent, uv, max(.62, smoothstep(5.5, 11.5, length(uv))) * (1. - fall));
        col += free * space(bent);
      }
    }
    col *= 1. - smoothstep(.75, 1., fall);
    gl_FragColor = vec4(sqrt(clamp(col / 6., 0., 1.)), 1.);
  }`
  const BLUR = `
  precision highp float; varying vec2 st; uniform sampler2D img; uniform vec2 dir; uniform float first;
  void main() {
    vec3 c = vec3(0.); float sum = 0.;
    for (int i = -8; i <= 8; i++) {
      float w = exp(-float(i * i) / 26.); vec3 s = texture2D(img, st + dir * float(i)).rgb;
      if (first > .5) { s = s * s * 6.; s = max(s - .30, 0.); s /= 1. + max(s.r, max(s.g, s.b)) * .12; s = sqrt(s / 6.); }
      c += s * s * w; sum += w;
    }
    gl_FragColor = vec4(sqrt(c / sum), 1.);
  }`
  const FINAL = `
  precision highp float; varying vec2 st; uniform sampler2D img, near, far; uniform float time, haze; uniform vec2 res, center;
  vec3 get(sampler2D t, vec2 p) { vec3 c = texture2D(t, p).rgb; return c * c * 6.; }
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  void main() {
    vec2 off = (st - center / res) * .0011;
    vec3 c = vec3(get(img, st + off).r, get(img, st).g, get(img, st - off).b);
    c += get(near, st) * .30 * haze + get(far, st) * .26 * haze;
    c *= 1. - .42 * smoothstep(.35, 1.05, length((st - .5) * vec2(1.15, 1.)));
    c = (c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14);
    c = pow(clamp(c, 0., 1.), vec3(1. / 2.2));
    c += (hash(st * res + fract(time) * 91.) - .5) * .022;
    gl_FragColor = vec4(c, 1.);
  }`

  function program (frag) {
    const prog = gl.createProgram()
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]]) {
      const s = gl.createShader(type)
      gl.shaderSource(s, src); gl.compileShader(s)
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s))
      gl.attachShader(prog, s)
    }
    gl.bindAttribLocation(prog, 0, 'p')
    gl.linkProgram(prog)
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog))
    const u = {}
    for (let i = 0; i < gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(prog, i).name; u[n] = gl.getUniformLocation(prog, n) }
    return { prog, u }
  }
  let scene, blur, final
  try { scene = program(SCENE); blur = program(BLUR); final = program(FINAL) } catch (e) { console.warn(e); return none }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)

  function target () { return { tex: gl.createTexture(), fb: gl.createFramebuffer(), w: 0, h: 0 } }
  function size (t, w, h) {
    t.w = Math.max(1, Math.round(w)); t.h = Math.max(1, Math.round(h))
    gl.bindTexture(gl.TEXTURE_2D, t.tex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, t.w, t.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR)
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE)
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0)
  }
  const main = target(); const a1 = target(); const a2 = target(); const b1 = target(); const b2 = target()

  // Farbe des Gases: aussen kuehl, dann Mitte, innen heiss
  const THEMES = {
    lila: [[0.17, 0.045, 0.52], [0.56, 0.20, 1.0], [1.0, 0.86, 1.0], [0.12, 0.20, 1.0], [0.95, 0.13, 0.62]],
    gold: [[0.42, 0.10, 0.03], [1.0, 0.42, 0.12], [1.0, 0.90, 0.72], [0.72, 0.10, 0.12], [0.95, 0.42, 0.06]],
    eis: [[0.03, 0.13, 0.42], [0.16, 0.50, 1.0], [0.86, 0.96, 1.0], [0.10, 0.22, 0.95], [0.03, 0.62, 0.72]],
    silber: [[0.13, 0.13, 0.17], [0.55, 0.56, 0.62], [1.0, 0.99, 0.97], [0.20, 0.25, 0.40], [0.42, 0.36, 0.40]]
  }
  let theme = THEMES.lila
  const KINDS = { loch: 0, finsternis: 1, planet: 2 }; let kind = 0
  let quality = 1; let slow = 0; let quick = 0
  let cx = 0; let cy = 0; let unit = 1; let scale = 1
  let opening = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 0
  let home; let side; let away = 0; let goAway = 0
  function place () {
    const k = away * away * (3 - 2 * away); const mix = n => home[n] + (side[n] - home[n]) * k
    cx = mix('x') * scale; cy = main.h - mix('y') * scale; unit = mix('u') * scale * (1 + 2.6 * Math.pow(1 - opening, 4))
  }

  function layout () {
    const dpr = Math.min(devicePixelRatio || 1, 1.5)
    canvas.width = Math.ceil(innerWidth * dpr); canvas.height = Math.ceil(innerHeight * dpr)
    const w = canvas.width * quality; const h = canvas.height * quality
    size(main, w, h)
    for (const t of [a1, a2]) size(t, w / 4, h / 4)
    for (const t of [b1, b2]) size(t, w / 12, h / 12)
    // Der Download-Knopf liegt genau im Schatten des Lochs. Auf schmalen Bildschirmen wird es im Verhältnis größer.
    const u = Math.min(innerHeight / 11.5, innerWidth / (innerWidth < 700 ? 9.5 : 19))
    home = { x: innerWidth / 2, y: innerHeight * .42, u }
    side = home
    const css = document.documentElement.style
    css.setProperty('--hx', home.x + 'px'); css.setProperty('--hy', home.y + 'px'); css.setProperty('--hr', u * 2.58 + 'px')
    scale = dpr * quality
    place(); draw()
  }

  let time = 40; let lit = still.matches ? 1.2 : 0; let fall = 0; let speed = 1
  let goal = null; let depth = 0; let shown = true; let paused = false; let running = false; let last = 0
  let mx = 0; let my = 0; let tilt = 0.17; let yaw = 0

  function pass (p, to, set, ...textures) {
    gl.useProgram(p.prog)
    gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.fb : null)
    gl.viewport(0, 0, to ? to.w : canvas.width, to ? to.h : canvas.height)
    textures.forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t.tex) })
    set(p.u)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  function draw () {
    pass(scene, main, u => {
      gl.uniform2f(u.res, main.w, main.h); gl.uniform2f(u.center, cx, cy)
      gl.uniform1f(u.unit, unit); gl.uniform1f(u.px, 1 / unit); gl.uniform1f(u.kind, kind); gl.uniform1f(u.time, time); gl.uniform1f(u.lit, lit)
      gl.uniform1f(u.fall, fall * fall * (3 - 2 * fall)); gl.uniform1f(u.tilt, tilt); gl.uniform1f(u.yaw, yaw)
      gl.uniform3f(u.cool, ...theme[0]); gl.uniform3f(u.mid, ...theme[1]); gl.uniform3f(u.hot, ...theme[2])
      gl.uniform3f(u.mistA, ...theme[3]); gl.uniform3f(u.mistB, ...theme[4])
    })
    const soften = (from, to, x, y, first) => pass(blur, to, u => { gl.uniform1i(u.img, 0); gl.uniform2f(u.dir, x, y); gl.uniform1f(u.first, first) }, from)
    soften(main, a1, 1 / a1.w, 0, 1); soften(a1, a2, 0, 1 / a1.h, 0)
    soften(a2, b1, 1.6 / b1.w, 0, 0); soften(b1, b2, 0, 1.6 / b1.h, 0)
    pass(final, null, u => {
      gl.uniform1i(u.img, 0); gl.uniform1f(u.haze, kind ? 0.45 : 1); gl.uniform1i(u.near, 1); gl.uniform1i(u.far, 2); gl.uniform1f(u.time, time)
      gl.uniform2f(u.res, main.w, main.h); gl.uniform2f(u.center, cx, cy)
    }, main, a2, b2)
  }
  const ease = (from, to, k) => from + (to - from) * Math.min(k, 1)
  function frame (now) {
    if (!running) return
    requestAnimationFrame(frame)
    if (now - last < 30) return
    const real = now - last
    const dt = Math.min(real / 1000, 0.1)
    last = now
    // Schafft die Grafikkarte das nicht fluessig, wird die Aufloesung gesenkt.
    if (real > 48) slow++; else { slow = Math.max(0, slow - 0.5); quick++ }
    if (slow > 12 && quality > 0.4) { quality = Math.max(0.4, quality * 0.75); slow = 0; quick = 0; layout() }
    speed = ease(speed, goal === null ? 1 : 2, dt * 2)
    lit = ease(lit, goal === null ? 1.2 : goal * 1.15, dt * 1.8)
    fall = ease(fall, depth, dt * 9)
    tilt = ease(tilt, 0.17 + my * 0.035, dt * 1.6); yaw = ease(yaw, mx * 0.07, dt * 1.6)
    if (opening < 1) { opening = Math.min(opening + dt / 2.6, 1); place() }
    if (away !== goAway) { away = goAway > away ? Math.min(away + dt / .7, 1) : Math.max(away - dt / .7, 0); place() }
    time += dt * speed
    draw()
  }
  function update () {
    if (still.matches) { running = false; lit = goal === null ? 1.2 : goal * 1.15; fall = depth; away = goAway; place(); return draw() }
    const want = !document.hidden && shown
    if (want && !running) { running = true; last = performance.now(); requestAnimationFrame(frame) }
    if (!want) running = false
  }
  addEventListener('resize', layout)
  addEventListener('pointermove', e => { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1 })
  document.addEventListener('visibilitychange', update)
  still.addEventListener('change', update)
  layout(); update()

  return {
    /** 0 = weit weg, 1 = hineingefallen */
    drop (v) { depth = Math.max(0, Math.min(1, v)); if (still.matches) update() },
    /** Nur zeichnen, wenn man es sieht. */
    show (v) { if (v !== shown) { shown = v; update() } },
    theme (five) { theme = five || THEMES.lila; draw() },
    scene (name) { if (name in KINDS && kind !== KINDS[name]) { kind = KINDS[name]; draw() } }
  }
})()
