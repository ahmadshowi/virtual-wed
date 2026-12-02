import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/** Daun runcing sedikit melipat di tengah; pangkal di titik nol, memanjang ke +Y (panjang 1) */
export function leafGeometry() {
  const rows = 5
  const pos = []
  const index = []
  for (let r = 0; r <= rows; r++) {
    const t = r / rows
    const w = Math.sin(Math.PI * Math.pow(t, 0.8)) * 0.17
    const bend = t * t * 0.18
    pos.push(-w, t, bend + w * 0.35, 0, t, bend, w, t, bend + w * 0.35)
    if (r < rows) {
      const a = r * 3
      index.push(a, a + 1, a + 3, a + 1, a + 4, a + 3, a + 1, a + 2, a + 4, a + 2, a + 5, a + 4)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

/** Mawar sederhana: tiga lingkar kelopak melengkung, jari-jari ± 1 */
export function blossomGeometry() {
  const parts = []
  const petal = (tilt, scale, angle, lift) => {
    const g = new THREE.SphereGeometry(1, 7, 4, -0.75, 1.5, 0.35, 1.25)
    g.scale(scale * 0.8, scale, scale * 0.8)
    g.translate(0, -scale * 0.35, 0)
    g.rotateX(tilt)
    g.rotateY(angle)
    g.translate(0, lift, 0)
    parts.push(g)
  }
  for (let i = 0; i < 6; i++) petal(0.55, 0.95, (i / 6) * Math.PI * 2, 0)
  for (let i = 0; i < 5; i++) petal(0.3, 0.72, (i / 5) * Math.PI * 2 + 0.4, 0.14)
  for (let i = 0; i < 4; i++) petal(0.1, 0.46, (i / 4) * Math.PI * 2 + 0.2, 0.26)
  const g = mergeGeometries(parts)
  parts.forEach((p) => p.dispose())
  return g
}

export const LEAF_COLORS = ['#56633f', '#6b7650', '#465336', '#7f8864']
export const BLOSSOM_COLORS = ['#f6f1e6', '#efe6d6', '#f3ebe0']

/** Acak yang selalu sama di setiap kunjungan */
export function seeded(seed) {
  return () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
}
