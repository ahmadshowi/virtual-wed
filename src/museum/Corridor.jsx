import { useEffect, useMemo, useState } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { CORRIDOR, corridorPanels } from '../data/museumLayout'
import { TOTAL } from '../lib/days'
import { playerState } from '../lib/playerState'
import { seeded } from '../lib/flora'

const ZONES = corridorPanels.length
const SIGN = { w: 3.6, h: 1.2, y: 2.05 } // bidang tulisan lampu (meter)

const VERT = `
attribute float seed;
attribute float zone;
attribute vec3 target;
uniform float time;
uniform vec3 player;
uniform float scale;
uniform float mixes[${ZONES}];
varying float glow;
void main() {
  // Lampu milik sebuah tulisan terbang ke tempatnya saat tamu mendekat, berangkat tidak serempak
  float m = zone < 0.0 ? 0.0 : mixes[int(zone)];
  float k = clamp(m * 1.7 - seed * 0.7, 0.0, 1.0);
  k = k * k * (3.0 - 2.0 * k);
  vec3 p = mix(position, target, k);
  p.y += sin(k * 3.14159) * (0.25 + seed * 0.35);
  p.x += sin(time * 1.3 + seed * 30.0) * 0.012 * k;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  float d = distance(p.xz, player.xz);
  float near = exp(-d * d / 2.6) * (1.0 - k);
  float wave = 0.5 + 0.5 * sin(position.z * 1.1 - time * 1.4);
  float twinkle = 0.78 + 0.22 * sin(time * (1.2 + seed * 2.0) + seed * 40.0);
  glow = mix((0.38 + 0.35 * wave + 1.1 * near) * twinkle, 1.7, k);
  gl_PointSize = scale * mix(0.55 + 0.6 * near + seed * 0.35, 0.95, k) / -mv.z;
  gl_Position = projectionMatrix * mv;
}`
const FRAG = `
varying float glow;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float core = smoothstep(0.32, 0.0, r);
  float halo = smoothstep(1.0, 0.0, r) * 0.35;
  float a = (core + halo) * glow;
  if (a < 0.01) discard;
  gl_FragColor = vec4(vec3(1.0, 0.78, 0.5) * a, a);
}`

/** Titik-titik di dalam tulisan, dalam koordinat bidang tanda (x ke kanan, y ke atas) */
function letterSpots(lines, n) {
  const W = 1200
  const H = Math.round((W * SIGN.h) / SIGN.w)
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const ctx = c.getContext('2d', { willReadFrequently: true })
  ctx.font = '100px Marcellus'
  const widest = Math.max(...lines.map((l) => ctx.measureText(l).width))
  const fs = Math.min((W * 0.96 * 100) / widest, (H * 0.92) / (lines.length * 1.05))
  ctx.font = `${fs}px Marcellus`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  lines.forEach((l, i) => ctx.fillText(l, W / 2, H / 2 + (i - (lines.length - 1) / 2) * fs * 1.05))
  const data = ctx.getImageData(0, 0, W, H).data
  const collect = (p) => {
    const out = []
    for (let x = p / 2; x < W; x += p) for (let y = p / 2; y < H; y += p) if (data[(Math.floor(y) * W + Math.floor(x)) * 4 + 3] > 120) out.push([x, y])
    return out
  }
  let lo = 1
  let hi = 60
  for (let k = 0; k < 16; k++) {
    const mid = (lo + hi) / 2
    if (collect(mid).length >= n) lo = mid
    else hi = mid
  }
  const spots = collect(lo)
  return Array.from({ length: n }, (_, i) => {
    const [x, y] = spots[Math.floor((i / n) * spots.length)]
    return [(x / W - 0.5) * SIGN.w, (0.5 - y / H) * SIGN.h]
  })
}

/**
 * Lorong masuk: 3.542 bola lampu menggantung, satu untuk setiap hari bersama (sama dengan titik di
 * undangan). Saat tamu mendekat, lampu di bagian itu terbang menyusun tulisan pendek — sambutan,
 * nama mempelai, jam akad & resepsi — lalu kembali menggantung setelah dilewati.
 */
export default function Corridor() {
  const [fontReady, setFontReady] = useState(false)
  useEffect(() => {
    let alive = true
    Promise.race([document.fonts.load('80px Marcellus', 'Aa0'), new Promise((r) => setTimeout(r, 2000))]).then(() => alive && setFontReady(true))
    return () => (alive = false)
  }, [])

  const { geo, wires } = useMemo(() => {
    const rnd = seeded(91)
    const pos = new Float32Array(TOTAL * 3)
    const seed = new Float32Array(TOTAL)
    const zone = new Float32Array(TOTAL).fill(-1)
    const target = new Float32Array(TOTAL * 3)
    const w = CORRIDOR.maxX - CORRIDOR.minX - 0.3
    const len = CORRIDOR.maxZ - CORRIDOR.minZ - 0.6
    for (let i = 0; i < TOTAL; i++) {
      // Hari-hari berurutan dari ujung masuk ke arah pelaminan
      const z = CORRIDOR.maxZ - 0.3 - (i / TOTAL) * len + (rnd() - 0.5) * 0.25
      const x = CORRIDOR.minX + 0.15 + rnd() * w
      const y = CORRIDOR.height - 0.12 - Math.pow(rnd(), 1.6) * 1.05
      pos.set([x, y, z], i * 3)
      target.set([x, y, z], i * 3)
      seed[i] = rnd()
    }
    // Tiap tulisan memakai lampu yang menggantung di sekitarnya
    if (fontReady) {
      corridorPanels.forEach((panel, zi) => {
        const own = []
        for (let i = 0; i < TOTAL; i++) if (Math.abs(pos[i * 3 + 2] - panel.z) < 1.75) own.push(i)
        own.sort((a, b) => pos[a * 3] - pos[b * 3])
        const spots = letterSpots(panel.sign, own.length).sort((a, b) => a[0] - b[0])
        own.forEach((i, k) => {
          zone[i] = zi
          target.set([spots[k][0], SIGN.y + spots[k][1], panel.z], i * 3)
        })
      })
    }
    // Kabel hanya untuk lampu yang tetap menggantung
    const wire = []
    for (let i = 0; i < TOTAL; i += 3) if (zone[i] < 0) wire.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], pos[i * 3], CORRIDOR.height, pos[i * 3 + 2])
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 1))
    g.setAttribute('zone', new THREE.BufferAttribute(zone, 1))
    g.setAttribute('target', new THREE.BufferAttribute(target, 3))
    const lines = new THREE.BufferGeometry()
    lines.setAttribute('position', new THREE.Float32BufferAttribute(wire, 3))
    return { geo: g, wires: lines }
  }, [fontReady])
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        uniforms: { time: { value: 0 }, player: { value: new THREE.Vector3() }, scale: { value: 60 }, mixes: { value: new Array(ZONES).fill(0) } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [],
  )
  useEffect(
    () => () => {
      geo.dispose()
      wires.dispose()
    },
    [geo, wires],
  )
  useEffect(() => () => mat.dispose(), [mat])

  const smooth = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)
  }
  useFrame((state, dt) => {
    const u = mat.uniforms
    u.time.value = state.clock.elapsedTime
    u.player.value.copy(playerState.position)
    u.scale.value = 60 * state.gl.getPixelRatio() * (state.size.height / 900)
    // Tulisan tersusun saat tamu 2–9 m di depannya, lalu bubar saat dilewati
    const k = 1 - Math.exp(-2.6 * Math.min(dt, 0.1))
    corridorPanels.forEach((panel, i) => {
      const d = playerState.position.z - panel.z
      const want = smooth(10, 6.5, d) * smooth(0.6, 1.8, d)
      u.mixes.value[i] += (want - u.mixes.value[i]) * k
    })
  })

  return (
    <group>
      <lineSegments geometry={wires}>
        <lineBasicMaterial color="#3a2a20" transparent opacity={0.35} />
      </lineSegments>
      <points geometry={geo} material={mat} frustumCulled={false} />
    </group>
  )
}
