/**
 * Mesin titik: setiap titik punya posisi dan kecepatan sendiri, ditarik pegas ke bentuk yang aktif.
 * Simulasi di CPU (beberapa ribu titik); WebGL tanpa pustaka, satu panggilan untuk titik dan
 * satu untuk jejak gerak.
 */
const VERT = `
attribute vec2 p;
attribute float s;
attribute vec3 c;
uniform vec2 res;
uniform float dpr;
varying vec3 col;
varying float radius;
void main() {
  col = c;
  radius = s * dpr;
  gl_Position = vec4(p.x / res.x * 2.0 - 1.0, 1.0 - p.y / res.y * 2.0, 0.0, 1.0);
  gl_PointSize = radius + 1.5;
}`
const FRAG = `
precision mediump float;
varying vec3 col;
varying float radius;
void main() {
  if (radius < 0.05) discard;
  float d = length(gl_PointCoord - 0.5) * (radius + 1.5);
  float alpha = clamp(radius * 0.5 - d + 0.5, 0.0, 1.0);
  gl_FragColor = vec4(col * alpha, alpha);
}`
const LINE_VERT = `
attribute vec2 p;
attribute vec4 c;
uniform vec2 res;
varying vec4 col;
void main() {
  col = c;
  gl_Position = vec4(p.x / res.x * 2.0 - 1.0, 1.0 - p.y / res.y * 2.0, 0.0, 1.0);
}`
const LINE_FRAG = `
precision mediump float;
varying vec4 col;
void main() { gl_FragColor = vec4(col.rgb * col.a, col.a); }`
const STRIDE = 6 // x, y, ukuran, r, g, b
const STEP = 1 / 60

export function createDots(canvas, n) {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true })
  if (!gl) return null
  const compile = (type, src) => {
    const sh = gl.createShader(type)
    gl.shaderSource(sh, src)
    gl.compileShader(sh)
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh))
    return sh
  }
  const link = (vs, fs, names) => {
    const pr = gl.createProgram()
    gl.attachShader(pr, compile(gl.VERTEX_SHADER, vs))
    gl.attachShader(pr, compile(gl.FRAGMENT_SHADER, fs))
    names.forEach((name, k) => gl.bindAttribLocation(pr, k, name))
    gl.linkProgram(pr)
    return pr
  }
  const prog = link(VERT, FRAG, ['p', 's', 'c'])
  const lineProg = link(LINE_VERT, LINE_FRAG, ['p', 'c'])
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  const data = new Float32Array(n * STRIDE)
  const buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW)
  const trail = new Float32Array(n * 12)
  const trailBuffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, trailBuffer)
  gl.bufferData(gl.ARRAY_BUFFER, trail.byteLength, gl.DYNAMIC_DRAW)
  const uRes = gl.getUniformLocation(prog, 'res')
  const uDpr = gl.getUniformLocation(prog, 'dpr')
  const uLineRes = gl.getUniformLocation(lineProg, 'res')
  const bind = (layout, stride) => {
    for (let k = 0; k < 3; k++) k < layout.length ? gl.enableVertexAttribArray(k) : gl.disableVertexAttribArray(k)
    layout.forEach(([size, at], k) => gl.vertexAttribPointer(k, size, gl.FLOAT, false, stride * 4, at * 4))
  }

  const vel = new Float32Array(n * 2)
  const seed = Float32Array.from({ length: n }, (_, i) => {
    const v = Math.sin(i * 127.1) * 43758.5453
    return v - Math.floor(v)
  })
  let scenes = []
  let w = 1
  let h = 1
  let waves = []
  let born = false
  const st = { progress: 0, fill: 1, reveal: 0, pointer: null, tilt: [0, 0], tiltTo: [0, 0], override: null, gravityUntil: 0, time: 0, still: false, lite: false, compact: false, ms: 0, frames: 0 }
  const A = [0, 0, 0, 0, 0, 0]
  const B = [0, 0, 0, 0, 0, 0]

  /** Siapkan rotasi sebuah bentuk untuk langkah ini */
  function aim(sc) {
    if (!sc) return
    const spin = sc.spin ? (st.still ? 0.6 : st.time * 0.45) : 0
    const ay = sc.flat ? 0 : st.tilt[0] + spin
    const ax = sc.flat ? 0 : st.tilt[1]
    sc.ca = Math.cos(ay)
    sc.sa = Math.sin(ay)
    sc.cb = Math.cos(ax)
    sc.sb = Math.sin(ax)
  }

  /** Titik ke-i pada sebuah bentuk: x, y, ukuran, warna (diputar lalu diproyeksikan) */
  function sample(sc, i, out) {
    let x = sc.pos[i * 2]
    let y = sc.pos[i * 2 + 1]
    let s = sc.size[i]
    let shade = 1
    if (!sc.flat) {
      const dx = x - sc.cx
      const dy = y - sc.cy
      const z0 = sc.z ? sc.z[i] : 0
      const x1 = dx * sc.ca + z0 * sc.sa
      const z1 = z0 * sc.ca - dx * sc.sa
      const y1 = dy * sc.cb - z1 * sc.sb
      const z2 = dy * sc.sb + z1 * sc.cb
      const f = 1000 / (1000 + z2)
      x = sc.cx + x1 * f
      y = sc.cy + y1 * f
      s *= f
      if (sc.spin) shade = Math.max(0.25, Math.min(1, 0.6 - z2 / (sc.depth * 2.2)))
    }
    out[0] = x
    out[1] = y
    out[2] = s
    for (let k = 0; k < 3; k++) out[3 + k] = sc.col[i * 3 + k] * shade + (sc.fog ? sc.fog[k] * (1 - shade) : 0)
    if (sc.fills && i > st.fill * (n - 1)) {
      out[2] *= 0.34
      out[3] = 0.82
      out[4] = 0.72
      out[5] = 0.73
    }
    return out
  }

  function step(dt, first, last) {
    const now = st.time
    const p = Math.max(0, Math.min(scenes.length - 1, st.progress))
    const i0 = Math.min(Math.floor(p), Math.max(0, scenes.length - 2))
    const t = p - i0
    const falling = now < st.gravityUntil
    aim(scenes[i0])
    aim(scenes[i0 + 1])
    aim(st.override)
    waves = waves.filter((v) => now - v.t < 1.4)
    for (let i = first; i < last; i++) {
      const k = i * STRIDE
      const sd = seed[i]
      let moving = 0
      if (st.override) sample(st.override, i, A)
      else {
        // Tiap titik berangkat pada saat yang sedikit berbeda
        let m = t <= 0 ? 0 : (st.compact ? Math.max(0, Math.min(1, t * 1.3 - sd * 0.3)) : Math.max(0, Math.min(1, t * 1.6 - sd * 0.6)))
        m = m * m * (3 - 2 * m)
        sample(scenes[i0], i, A)
        moving = m * (1 - m) * 4
        if (m > 0 && scenes[i0 + 1]) {
          sample(scenes[i0 + 1], i, B)
          for (let q = 0; q < 6; q++) A[q] += (B[q] - A[q]) * m
        }
      }
      const shown = i < st.reveal
      const flow = moving
      let tx = A[0]
      let ty = A[1]
      const ts = shown ? A[2] : 0
      if (!st.still && !st.lite) {
        tx += Math.sin(now * 0.9 + ty * 0.021) * 1.1
        ty += Math.cos(now * 1.1 + tx * 0.017) * 1.1
      }
      let x = data[k]
      let y = data[k + 1]
      let vx = vel[i * 2]
      let vy = vel[i * 2 + 1]
      if (st.still) {
        x = tx
        y = ty
      } else if (falling && shown) {
        vy += 1700 * dt
        x += vx * dt
        y += vy * dt
        const floor = h - 10 - sd * Math.min(150, h * 0.16)
        if (y > floor) {
          y = floor
          vy *= -0.42 - sd * 0.2
          vx *= 0.86
        }
        if (x < 4 || x > w - 4) vx *= -0.7
        x = Math.max(4, Math.min(w - 4, x))
      } else if (shown) {
        const stiff = st.compact ? 95 + sd * 40 : 62 + sd * 58
        vx += (tx - x) * stiff * dt
        vy += (ty - y) * stiff * dt
        if (flow > 0.02 && !st.compact) {
          // Medan aliran: titik yang sedang berpindah terbawa arus, bukan garis lurus
          const a = Math.sin(x * 0.0062 + now * 1.3 + sd) * Math.cos(y * 0.0071 - now) * 6.2832
          const f = flow * (1500 + sd * 2300) * dt
          vx += Math.cos(a) * f
          vy += Math.sin(a) * f
        }
        if (st.pointer) {
          const dx = x - st.pointer[0]
          const dy = y - st.pointer[1]
          const d2 = dx * dx + dy * dy
          if (d2 < 8100) {
            const d = Math.sqrt(d2) || 1
            const f = ((90 - d) / 90) * 5200 * dt
            vx += (dx / d) * f
            vy += (dy / d) * f
          }
        }
        for (const v of waves) {
          const dx = x - v.x
          const dy = y - v.y
          const d = Math.hypot(dx, dy) || 1
          const ring = (now - v.t) * 1500
          if (Math.abs(d - ring) < 90) {
            const f = v.power * (0.5 + sd) * dt * Math.max(0.15, 1 - d / 1400)
            vx += (dx / d) * f
            vy += (dy / d) * f - f * 0.25
          }
        }
        const drag = Math.exp(-(9 + sd * 4) * dt)
        vx *= drag
        vy *= drag
        x += vx * dt
        y += vy * dt
      }
      data[k] = x
      data[k + 1] = y
      const speed = Math.hypot(vx, vy)
      const tail = speed > 60 && shown && !st.still && !st.lite && !st.compact ? Math.min(0.045, 70 / speed) : 0
      const q0 = i * 12
      trail[q0] = x
      trail[q0 + 1] = y
      trail[q0 + 6] = x - vx * tail
      trail[q0 + 7] = y - vy * tail
      trail[q0 + 5] = Math.min(0.55, speed / 1400)
      trail[q0 + 11] = 0
      vel[i * 2] = vx
      vel[i * 2 + 1] = vy
      const ease = st.still ? 1 : 1 - Math.exp(-8 * dt)
      data[k + 2] += (ts - data[k + 2]) * ease
      for (let q = 3; q < 6; q++) {
        data[k + q] += (A[q] - data[k + q]) * ease
        trail[q0 + q - 1] = trail[q0 + q + 5] = data[k + q]
      }
    }
  }

  return {
    state: st,
    resize(width, height) {
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      w = width
      h = height
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.useProgram(lineProg)
      gl.uniform2f(uLineRes, w, h)
      gl.useProgram(prog)
      gl.uniform2f(uRes, w, h)
      gl.uniform1f(uDpr, dpr)
    },
    setScenes(list) {
      scenes = list
      if (born) return
      born = true
      // Awal: semua hari menunggu di bawah layar
      for (let i = 0; i < n; i++) {
        data[i * STRIDE] = w * (0.1 + seed[i] * 0.8)
        data[i * STRIDE + 1] = h + 40 + seed[(i * 7) % n] * 160
      }
    },
    setScene(i, sc) {
      scenes[i] = sc
    },
    wave: (x, y, power = 26000) => waves.push({ x, y, power, t: st.time }),
    advance(dt) {
      if (!scenes.length) return
      const start = performance.now()
      // Perangkat lambat: matikan gerak napas & jejak, satu langkah per frame
      st.lite = st.lite ? st.ms > 4 : st.ms > 10
      dt = Math.min(dt, 0.05)
      const steps = Math.max(1, Math.min(st.still || st.lite ? 1 : 3, Math.round(dt / STEP)))
      for (let k = 0; k < 2; k++) st.tilt[k] += (st.tiltTo[k] - st.tilt[k]) * (1 - Math.exp(-5 * dt))
      for (let k = 0; k < steps; k++) {
        st.time += dt / steps
        step(dt / steps, 0, n)
      }
      if (gl.isContextLost()) return
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.useProgram(lineProg)
      gl.bindBuffer(gl.ARRAY_BUFFER, trailBuffer)
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, trail)
      bind([[2, 0], [4, 2]], 6)
      gl.drawArrays(gl.LINES, 0, n * 2)
      gl.useProgram(prog)
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data)
      bind([[2, 0], [1, 2], [3, 3]], STRIDE)
      gl.drawArrays(gl.POINTS, 0, n)
      st.ms += (performance.now() - start - st.ms) * 0.1
      st.frames++
    },
    nearest(x, y, limit) {
      let best = -1
      let bestD = limit * limit
      for (let i = 0; i < n; i++) {
        const d = (data[i * STRIDE] - x) ** 2 + (data[i * STRIDE + 1] - y) ** 2
        if (d < bestD) {
          bestD = d
          best = i
        }
      }
      return best
    },
    dispose: () => gl.getExtension('WEBGL_lose_context')?.loseContext(),
  }
}
