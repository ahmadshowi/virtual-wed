import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import italicUrl from '@fontsource/cormorant-garamond/files/cormorant-garamond-latin-400-italic.woff2?url'
import romanUrl from '@fontsource/cormorant-garamond/files/cormorant-garamond-latin-500-normal.woff2?url'
import { corridorBanners, BANNER } from '../data/museumLayout'
import { photos } from '../data/photos'
import { exhibition } from '../data/exhibition'
import { wedding, longDate, timeRange } from '../data/wedding'
import { radialTexture } from '../lib/geometry'
import { seeded } from '../lib/flora'

/**
 * Lorong: kain tipis yang menjuntai dari plafon, dicetak foto & tulisan (seperti galeri foto
 * di kain pada dekorasi pernikahan). Kain bergoyang pelan; lilin menyala di kakinya.
 * Isi kain digambar sekali ke canvas → satu tekstur per kain.
 */
export default function Banners() {
  const fonts = useFonts()
  return (
    <group>
      {fonts && corridorBanners.map((b, i) => <Banner key={b.id} banner={b} phase={i * 1.7} />)}
      <BannerCandles />
    </group>
  )
}

/* ---------------------------- huruf ---------------------------- */

const SERIF_I = 'BannerItalic'
const SERIF = 'BannerRoman'
let fontsReady = null
function loadFonts() {
  if (!fontsReady) {
    const faces = [new FontFace(SERIF_I, `url(${italicUrl})`, { style: 'normal' }), new FontFace(SERIF, `url(${romanUrl})`)]
    fontsReady = Promise.all(faces.map((f) => f.load().then((ff) => document.fonts.add(ff)))).catch(() => null)
  }
  return fontsReady
}
function useFonts() {
  const [ok, setOk] = useState(false)
  useEffect(() => {
    let live = true
    loadFonts().then(() => live && setOk(true))
    return () => {
      live = false
    }
  }, [])
  return ok
}

/* ---------------------------- isi kain ---------------------------- */

const W = 640
const H = Math.round((W * BANNER.h) / BANNER.w)
const INK = 'rgba(58, 46, 34, 0.92)'
const SOFT = 'rgba(78, 62, 46, 0.95)'
const people = exhibition.people

/** Pecah teks menjadi baris sesuai lebar */
function wrap(ctx, text, max) {
  const out = []
  for (const para of String(text).split('\n')) {
    let line = ''
    for (const word of para.split(' ')) {
      const test = line ? `${line} ${word}` : word
      if (ctx.measureText(test).width > max && line) {
        out.push(line)
        line = word
      } else line = test
    }
    out.push(line)
  }
  return out
}

/** Tulis paragraf rata tengah mulai `y`; mengembalikan y sesudahnya */
function para(ctx, text, y, { size, font = SERIF_I, color = INK, max = W - 150, lead = 1.32, spacing = 0 }) {
  ctx.font = `${size}px ${font}`
  ctx.fillStyle = color
  ctx.letterSpacing = `${spacing}px`
  for (const l of wrap(ctx, text, max)) {
    ctx.fillText(l, W / 2, y)
    y += size * lead
  }
  ctx.letterSpacing = '0px'
  return y
}

/** Latar kain tipis: putih gading tembus cahaya, serat vertikal halus, tepi bawah sedikit pudar */
function fabric(ctx, seed) {
  const rnd = seeded(seed)
  ctx.clearRect(0, 0, W, H)
  const g = ctx.createLinearGradient(0, 0, 0, H)
  g.addColorStop(0, 'rgba(252, 249, 243, 0.74)')
  g.addColorStop(0.85, 'rgba(250, 246, 238, 0.66)')
  g.addColorStop(1, 'rgba(250, 246, 238, 0.42)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)
  for (let i = 0; i < 140; i++) {
    ctx.fillStyle = `rgba(${rnd() > 0.5 ? '255,255,255' : '214,204,188'}, ${0.04 + rnd() * 0.06})`
    ctx.fillRect(rnd() * W, 0, 1 + rnd() * 3, H)
  }
}

function drawPhoto(ctx, img, line) {
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  // kutipan di atas foto, seperti contoh dekorasi
  let y = para(ctx, line, 250, { size: 44, lead: 1.25, max: W - 170 })
  const pw = W - 90
  const ph = Math.round(pw * 1.3)
  const top = Math.max(y + 30, 400)
  if (img) {
    // potong tengah agar mengisi bidang foto
    const r = Math.max(pw / img.width, ph / img.height)
    const sw = pw / r
    const sh = ph / r
    ctx.globalAlpha = 0.93
    ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, 45, top, pw, ph)
    ctx.globalAlpha = 1
    // tinta di kain: sedikit pudar & hangat
    ctx.fillStyle = 'rgba(250, 240, 225, 0.12)'
    ctx.fillRect(45, top, pw, ph)
  }
  y = top + ph + 90
  para(ctx, people.map((p) => p.name).join(' & '), y, { size: 30, font: SERIF, color: SOFT, spacing: 6 })
}

function drawText(ctx, b) {
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  const names = people.map((p) => p.name)
  let y = H * 0.24
  if (b.kind === 'welcome') {
    y = para(ctx, 'SELAMAT DATANG', y, { size: 34, font: SERIF, color: SOFT, spacing: 10 })
    y = para(ctx, 'di hari bahagia kami', y + 40, { size: 62 })
    y = para(ctx, wedding.opening, y + 90, { size: 42, lead: 1.4, color: SOFT })
    para(ctx, names.join('  &  '), H * 0.8, { size: 46 })
  } else if (b.kind === 'couple') {
    y = para(ctx, 'Made of love,', y, { size: 46, color: SOFT })
    y = para(ctx, 'made to love', y, { size: 46, color: SOFT })
    y += 120
    for (const [i, p] of people.entries()) {
      if (i) y = para(ctx, '&', y + 10, { size: 70, color: SOFT })
      y = para(ctx, p.name, y + 40, { size: 120, lead: 1.1 })
      y = para(ctx, wedding.couple[p.id].parents, y + 10, { size: 32, font: SERIF, color: SOFT, lead: 1.35 })
      y += 40
    }
  } else if (b.kind === 'events') {
    y = para(ctx, 'SAVE THE DATE', H * 0.16, { size: 32, font: SERIF, color: SOFT, spacing: 10 })
    for (const [i, e] of wedding.events.entries()) {
      if (i) {
        ctx.fillStyle = 'rgba(150, 125, 90, 0.5)'
        ctx.fillRect(W / 2 - 40, y + 40, 80, 2)
        y += 70
      }
      y = para(ctx, e.title, y + 100, { size: 96 })
      y = para(ctx, longDate(e.start), y + 40, { size: 44, font: SERIF, color: SOFT, spacing: 2 })
      y = para(ctx, timeRange(e), y + 6, { size: 44, font: SERIF, color: SOFT, spacing: 2 })
      y = para(ctx, e.venue, y + 40, { size: 50 })
    }
  } else if (b.kind === 'event') {
    const e = wedding.events[b.event]
    if (!e) return drawText(ctx, { kind: 'quote' })
    y = para(ctx, e.title, y + 60, { size: 96 })
    y = para(ctx, longDate(e.start), y + 80, { size: 40, font: SERIF, color: SOFT, spacing: 2 })
    y = para(ctx, timeRange(e), y + 6, { size: 40, font: SERIF, color: SOFT, spacing: 2 })
    y = para(ctx, e.venue, y + 110, { size: 52 })
    para(ctx, e.address, y + 16, { size: 36, color: SOFT, lead: 1.35 })
  } else if (b.kind === 'quote') {
    y = para(ctx, 'Semua hal terasa', y + 80, { size: 66 })
    y = para(ctx, 'lebih baik bersamamu,', y, { size: 66 })
    y = para(ctx, 'dan selalu lebih baik', y + 60, { size: 66 })
    para(ctx, 'sejak ada kamu.', y, { size: 66 })
  } else {
    y = para(ctx, wedding.closing, y + 40, { size: 54, lead: 1.35 })
    y = para(ctx, 'Silakan masuk,', y + 160, { size: 48, color: SOFT })
    y = para(ctx, 'mempelai menunggu di pelaminan.', y, { size: 48, color: SOFT })
    para(ctx, names.join('  &  '), H * 0.8, { size: 46 })
  }
}

function makeTexture(b, done) {
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const ctx = c.getContext('2d')
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  fabric(ctx, b.z * 10)
  if (b.photo) {
    const p = photos.find((x) => x.id === b.photo)
    const img = new Image()
    img.onload = () => {
      drawPhoto(ctx, img, b.line)
      tex.needsUpdate = true
      done?.()
    }
    img.src = p?.thumb || p?.src
    drawPhoto(ctx, null, b.line)
  } else drawText(ctx, b)
  tex.needsUpdate = true
  return tex
}

/* ---------------------------- kain ---------------------------- */

function Banner({ banner: b, phase }) {
  const { mat, geo, tex } = useMemo(() => {
    const tex = makeTexture(b)
    const geo = new THREE.PlaneGeometry(BANNER.w, BANNER.h, 14, 32)
    // lipatan memanjang yang diam (kain tidak pernah rata)
    const p = geo.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i)
      const down = (BANNER.h / 2 - p.getY(i)) / BANNER.h
      p.setZ(i, Math.sin(x * 11 + phase) * 0.014 * (0.4 + down) + Math.sin(x * 4.3 + phase * 2) * 0.01)
    }
    geo.computeVertexNormals()
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      transparent: true,
      side: THREE.DoubleSide,
      roughness: 0.95,
      // kain tipis tertembus cahaya: tetap terang walau dari sisi yang gelap
      emissive: '#ffffff',
      emissiveMap: tex,
      emissiveIntensity: 0.32,
      depthWrite: false,
    })
    mat.userData.time = { value: 0 }
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.time = mat.userData.time
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\nuniform float time;`)
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float down = clamp((${(BANNER.h / 2).toFixed(3)} - position.y) / ${BANNER.h.toFixed(3)}, 0.0, 1.0);
          float sway = down * down;
          transformed.z += sin(time * 0.7 + ${phase.toFixed(2)} + position.y * 1.2) * 0.06 * sway;
          transformed.x += sin(time * 0.45 + ${(phase * 1.3).toFixed(2)}) * 0.025 * sway;`,
        )
    }
    return { mat, geo, tex }
  }, [b, phase])
  useEffect(
    () => () => {
      mat.dispose()
      geo.dispose()
      tex.dispose()
    },
    [mat, geo, tex],
  )
  useFrame(({ clock }) => (mat.userData.time.value = clock.elapsedTime))
  return (
    <group position={[b.x, BANNER.top, b.z]} rotation-y={b.rotY}>
      <mesh geometry={geo} material={mat} position-y={-BANNER.h / 2} renderOrder={2} />
      {/* batang gantung kuningan */}
      <mesh rotation-z={Math.PI / 2} position-y={0.01}>
        <cylinderGeometry args={[0.012, 0.012, BANNER.w + 0.08, 8]} />
        <meshStandardMaterial color="#b08d57" metalness={0.85} roughness={0.35} />
      </mesh>
    </group>
  )
}

/* ---------------------------- lilin ---------------------------- */

/** Lilin pilar di kaki tiap kain: beberapa tinggi berbeda, nyala berdenyut pelan */
function BannerCandles() {
  const wax = useRef()
  const flame = useRef()
  const spots = useMemo(() => {
    const rnd = seeded(11)
    const list = []
    for (const b of corridorBanners) {
      // di depan kain (arah normal), sedikit tersebar
      const nx = Math.sin(b.rotY)
      const nz = Math.cos(b.rotY)
      const n = 2 + Math.floor(rnd() * 2)
      for (let i = 0; i < n; i++) {
        const along = (rnd() - 0.5) * 0.7
        const out = 0.18 + rnd() * 0.16
        list.push([b.x + nx * out + Math.cos(b.rotY) * along, b.z + nz * out - Math.sin(b.rotY) * along, 0.12 + rnd() * 0.26, 0.04 + rnd() * 0.018])
      }
    }
    return list
  }, [])
  const res = useMemo(() => {
    const glowTex = radialTexture({ inner: 'rgba(255,190,110,1)', outer: 'rgba(255,170,90,0)' })
    return {
      cyl: new THREE.CylinderGeometry(1, 1, 1, 18),
      flameGeo: new THREE.SphereGeometry(1, 8, 8).scale(0.009, 0.024, 0.009),
      waxMat: new THREE.MeshStandardMaterial({ color: '#f1e6d0', roughness: 0.6, emissive: '#ffb265', emissiveIntensity: 0.22 }),
      flameMat: new THREE.MeshBasicMaterial({ color: '#ffd79a', toneMapped: false }),
      glowTex,
      glowMat: new THREE.PointsMaterial({ map: glowTex, size: 0.55, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
      glowGeo: new THREE.BufferGeometry().setFromPoints(spots.map(([x, z, h]) => new THREE.Vector3(x, h + 0.04, z))),
    }
  }, [spots])
  useEffect(() => () => Object.values(res).forEach((r) => r.dispose()), [res])
  useEffect(() => {
    const o = new THREE.Object3D()
    spots.forEach(([x, z, h, r], i) => {
      o.position.set(x, h / 2, z)
      o.scale.set(r, h, r)
      o.updateMatrix()
      wax.current.setMatrixAt(i, o.matrix)
      o.position.set(x, h + 0.028, z)
      o.scale.set(1, 1, 1)
      o.updateMatrix()
      flame.current.setMatrixAt(i, o.matrix)
    })
    wax.current.instanceMatrix.needsUpdate = true
    flame.current.instanceMatrix.needsUpdate = true
    wax.current.computeBoundingSphere()
    flame.current.computeBoundingSphere()
  }, [spots])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    res.glowMat.opacity = 0.38 + Math.sin(t * 2.1) * 0.03 + Math.sin(t * 5.3) * 0.02
  })
  return (
    <group>
      <instancedMesh ref={wax} args={[res.cyl, res.waxMat, spots.length]} castShadow />
      <instancedMesh ref={flame} args={[res.flameGeo, res.flameMat, spots.length]} />
      <points geometry={res.glowGeo} material={res.glowMat} frustumCulled={false} />
    </group>
  )
}
