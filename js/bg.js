/* =========================================================
   Живой фон главного экрана: медленно текущий мрамор (WebGL)
   Палитра: тёмный камень + прожилки #CD853F / #8B4513
   ========================================================= */
(function () {
  "use strict";
  const canvas = document.getElementById("bg");
  if (!canvas) return;
  const gl = canvas.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power" });
  if (!gl) { canvas.classList.add("bg--fallback"); return; }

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
      for (int i = 0; i < 5; i++){ v += a * noise(p); p = r * p * 2.02; a *= 0.5; }
      return v;
    }

    void main(){
      vec2 uv = gl_FragCoord.xy / res.y;
      vec2 c = gl_FragCoord.xy / res - 0.5;
      float tt = t * 0.035;

      // текучая деформация пространства
      vec2 q = vec2(fbm(uv * 1.3 + vec2(0.0, tt)), fbm(uv * 1.3 + vec2(5.2, -tt)));
      vec2 r = vec2(fbm(uv * 1.6 + 3.0 * q + vec2(1.7, 9.2) + tt * 0.6 + m * 0.15),
                    fbm(uv * 1.6 + 3.0 * q + vec2(8.3, 2.8) - tt * 0.4));
      float f = fbm(uv * 1.4 + 3.5 * r);

      // прожилки: тонкие светлые линии
      float veins = abs(sin((uv.x * 2.2 + uv.y * 1.1 + 4.0 * f) * 3.14159));
      float thin = pow(1.0 - veins, 18.0);
      float soft = pow(1.0 - veins, 4.0);

      vec3 base  = mix(vec3(0.055, 0.035, 0.024), vec3(0.16, 0.095, 0.05), f);
      vec3 brown = vec3(0.545, 0.271, 0.075);   // #8B4513
      vec3 peru  = vec3(0.804, 0.522, 0.247);   // #CD853F
      vec3 col = base;
      col = mix(col, brown, soft * 0.35);
      col = mix(col, peru, thin * 0.85);
      col += vec3(0.95, 0.8, 0.6) * pow(thin, 3.0) * 0.25;

      // мягкий свет сверху и виньетка — текст читается в центре
      col *= 0.82 + 0.35 * smoothstep(0.9, -0.2, length(c * vec2(1.0, 1.4) - vec2(0.0, 0.25)));
      col *= 1.0 - 0.55 * dot(c, c) * 1.6;
      col = mix(col, col * 0.62, smoothstep(0.35, 0.0, abs(c.y)) * 0.55);

      gl_FragColor = vec4(col, 1.0);
    }`;

  function sh(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  let prog;
  try {
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, vert));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, frag));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error("link");
  } catch (e) { canvas.classList.add("bg--fallback"); return; }
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const uRes = gl.getUniformLocation(prog, "res");
  const uT = gl.getUniformLocation(prog, "t");
  const uM = gl.getUniformLocation(prog, "m");

  // рендерим в пониженном разрешении: фон мягкий, а телефону легче
  const SCALE = window.matchMedia("(max-width: 820px)").matches ? 0.45 : 0.6;
  function resize() {
    const w = Math.max(1, Math.round(canvas.clientWidth * SCALE));
    const h = Math.max(1, Math.round(canvas.clientHeight * SCALE));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w; canvas.height = h;
      gl.viewport(0, 0, w, h);
      gl.uniform2f(uRes, w, h);
    }
  }
  window.addEventListener("resize", resize);
  resize();

  // лёгкая реакция на курсор
  let mx = 0, my = 0, tx = 0, ty = 0;
  window.addEventListener("pointermove", e => {
    tx = e.clientX / innerWidth - 0.5; ty = e.clientY / innerHeight - 0.5;
  }, { passive: true });

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let visible = true, raf = 0;
  const t0 = performance.now() - 20000;  // начинаем не с нуля — рисунок уже «разошёлся»

  function frame(now) {
    raf = 0;
    mx += (tx - mx) * 0.03; my += (ty - my) * 0.03;
    gl.uniform1f(uT, (now - t0) / 1000);
    gl.uniform2f(uM, mx, my);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!reduce && visible && !document.hidden) raf = requestAnimationFrame(frame);
  }
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) kick(); }).observe(canvas);
  }
  document.addEventListener("visibilitychange", kick);
  kick();
})();
