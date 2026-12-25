/* =========================================================
   Живой фон главного экрана: красный мрамор (WebGL)
   Тёмно-красный камень, светлые прожилки медленно «дышат»,
   как будто их колышет ветер.
   window.NXT_BG.snapshot() — кадр для осколков интро
   window.NXT_BG.start()    — запустить движение
   ========================================================= */
// Включается только в старом варианте заставки (админка → «Заставка и фон»)
window.NXT_BG_INIT = function () {
  "use strict";
  const canvas = document.getElementById("bg");
  const api = { snapshot: () => null, start: () => {} };
  window.NXT_BG = api;
  if (!canvas) return;
  let gl = null, prog = null, uRes, uT, uM;
  const reduce0 = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const vert = `
    attribute vec2 p;
    void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;

  const frag = `
    precision mediump float;
    uniform vec2 res;
    uniform float t;
    uniform vec2 m;

    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p){
      vec2 i = floor(p), f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
                 mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
    }
    float fbm(vec2 p){
      float v = 0.0, a = 0.5;
      mat2 r = mat2(0.8, 0.6, -0.6, 0.8);
      for (int i = 0; i < 6; i++){ v += a * noise(p); p = r * p * 2.03; a *= 0.5; }
      return v;
    }

    void main(){
      vec2 uv = gl_FragCoord.xy / res.y;
      vec2 c = gl_FragCoord.xy / res - 0.5;
      float tt = t * 0.03;

      // мягкая «ветреная» деформация
      vec2 q = vec2(fbm(uv * 1.1 + vec2(0.0, tt)), fbm(uv * 1.1 + vec2(5.2, -tt * 0.8)));
      vec2 r = vec2(fbm(uv * 1.5 + 2.6 * q + vec2(1.7, 9.2) + tt * 0.5 + m * 0.12),
                    fbm(uv * 1.5 + 2.6 * q + vec2(8.3, 2.8) - tt * 0.35));
      float f = fbm(uv * 1.3 + 3.0 * r);

      // основные прожилки — тонкие белые, вторичные — розовато-серые
      float v1 = abs(sin((uv.x * 1.6 - uv.y * 1.2 + 4.2 * f) * 3.14159));
      float v2 = abs(sin((uv.x * 3.1 + uv.y * 2.3 + 6.0 * fbm(uv * 2.2 + r)) * 3.14159));
      float main1 = pow(1.0 - v1, 26.0);
      float halo  = pow(1.0 - v1, 5.0);
      float sec   = pow(1.0 - v2, 40.0);

      // красно-коричневый камень
      vec3 deep  = vec3(0.17, 0.055, 0.03);
      vec3 red   = vec3(0.43, 0.13, 0.07);
      vec3 warm  = vec3(0.54, 0.25, 0.13);
      vec3 col = mix(deep, red, smoothstep(0.25, 0.75, f));
      col = mix(col, warm, smoothstep(0.55, 0.9, fbm(uv * 3.0 + q * 2.0)) * 0.35);
      col *= 0.92 + 0.16 * noise(uv * 420.0);   // зернистость камня

      col = mix(col, vec3(0.74, 0.5, 0.38), halo * 0.18);
      col = mix(col, vec3(0.85, 0.74, 0.64), sec * 0.45);
      col = mix(col, vec3(0.97, 0.93, 0.88), main1 * 0.9);

      // свет и виньетка — текст читается в центре
      col *= 0.85 + 0.3 * smoothstep(0.9, -0.2, length(c * vec2(1.0, 1.4) - vec2(0.0, 0.25)));
      col *= 1.0 - 0.5 * dot(c, c) * 1.6;
      col = mix(col, col * 0.7, smoothstep(0.32, 0.0, abs(c.y)) * 0.45);

      gl_FragColor = vec4(col, 1.0);
    }`;

  function sh(g, type, src) {
    const s = g.createShader(type);
    g.shaderSource(s, src); g.compileShader(s);
    if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(s));
    return s;
  }
  function init() {
    gl = canvas.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power", preserveDrawingBuffer: true });
    if (!gl) { canvas.classList.add("bg--fallback"); return false; }
    try {
      prog = gl.createProgram();
      gl.attachShader(prog, sh(gl, gl.VERTEX_SHADER, vert));
      gl.attachShader(prog, sh(gl, gl.FRAGMENT_SHADER, frag));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error("link");
    } catch (e) { canvas.classList.add("bg--fallback"); return false; }
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    uRes = gl.getUniformLocation(prog, "res");
    uT = gl.getUniformLocation(prog, "t");
    uM = gl.getUniformLocation(prog, "m");
    return true;
  }
  if (!init()) return;
  // Если браузер сбросил GPU-контекст (долгая сессия, другая вкладка, слабая видеокарта),
  // при возврате создаём его заново, иначе фон становится чёрным/пустым.
  canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); }, false);
  canvas.addEventListener("webglcontextrestored", () => { init(); resize(SCALE); draw(time()); }, false);
  const weak = (navigator.deviceMemory && navigator.deviceMemory <= 4) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);
  if (weak) document.documentElement.classList.add("lite");
  const SCALE = weak ? 0.38 : (window.matchMedia("(max-width: 820px)").matches ? 0.5 : 0.65);
  function resize(scale) {
    const w = Math.max(1, Math.round(canvas.clientWidth * scale));
    const h = Math.max(1, Math.round(canvas.clientHeight * scale));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
    gl.uniform2f(uRes, w, h);
  }

  let mx = 0, my = 0, tx = 0, ty = 0;
  window.addEventListener("pointermove", e => {
    tx = e.clientX / innerWidth - 0.5; ty = e.clientY / innerHeight - 0.5;
  }, { passive: true });

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const T0 = 20;              // стартовая «фаза» узора
  let running = false, startAt = 0, visible = true, raf = 0;
  // Плавный разгон: скорость течения растёт от 0 до нормы за RAMP секунд,
  // поэтому после сборки осколков мрамор «оживает» мягко, без рывка.
  let RAMP = 3.2;
  const time = () => {
    if (!running) return T0;
    const e = (performance.now() - startAt) / 1000;
    return T0 + (e < RAMP ? (e * e) / (2 * RAMP) : e - RAMP / 2);
  };

  function draw(sec) {
    if (!gl || gl.isContextLost()) return;
    gl.uniform1f(uT, sec);
    gl.uniform2f(uM, mx, my);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  // Адаптивное качество: если кадры проседают — рисуем в меньшем разрешении, держим 60 fps
  let last = 0, acc = 0, n = 0, scaleNow = SCALE;
  function adapt(now) {
    if (!last) { last = now; return; }
    const dt = now - last; last = now;
    if (dt > 200) return;             // вкладка была скрыта — не считаем
    acc += dt; n++;
    if (n < 60) return;
    const fps = 1000 / (acc / n);
    acc = 0; n = 0;
    if (fps < 55 && scaleNow > 0.3) { scaleNow = Math.max(0.3, scaleNow - 0.1); resize(scaleNow); }
    else if (fps > 58.5 && scaleNow < SCALE) { scaleNow = Math.min(SCALE, scaleNow + 0.05); resize(scaleNow); }
  }
  function frame(now) {
    raf = 0;
    if (now) adapt(now);
    mx += (tx - mx) * 0.03; my += (ty - my) * 0.03;
    draw(time());
    if (running && !reduce && visible && !document.hidden) raf = requestAnimationFrame(frame);
  }
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }
  // при возврате на вкладку не учитываем паузу
  document.addEventListener("visibilitychange", () => { last = 0; acc = 0; n = 0; });

  window.addEventListener("resize", () => { resize(SCALE); draw(time()); });
  resize(SCALE); draw(T0);

  /* Кадр в полном разрешении — из него режутся 6 осколков интро */
  api.snapshot = function () {
    try {
      resize(1); draw(T0);
      const url = canvas.toDataURL("image/jpeg", 0.88);
      resize(SCALE); draw(T0);
      return url;
    } catch (e) { return null; }
  };
  api.start = function () {
    if (running) return;
    const R = window.NXT_CFG && window.NXT_CFG.intro_ms && window.NXT_CFG.intro_ms.ramp;
    if (R) RAMP = R / 1000;
    running = true; startAt = performance.now();
    kick();
  };

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) kick(); }).observe(canvas);
  }
  document.addEventListener("visibilitychange", kick);
};
