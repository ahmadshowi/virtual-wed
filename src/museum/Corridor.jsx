import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import { CORRIDOR } from '../data/museumLayout'
import { TOTAL } from '../lib/days'
import { playerState } from '../lib/playerState'
import { seeded } from '../lib/flora'
import { FONT_BODY } from '../components/gallery/galleryShared'

const VERT = `
attribute float seed;
uniform float time;
uniform vec3 player;
uniform float scale;
varying float glow;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  float d = distance(position.xz, player.xz);
  // Lampu menyala lebih terang di sekitar tamu, gelombang pelan menyusuri lorong
  float near = exp(-d * d / 2.6);
  float wave = 0.5 + 0.5 * sin(position.z * 1.1 - time * 1.4);
  float twinkle = 0.78 + 0.22 * sin(time * (1.2 + seed * 2.0) + seed * 40.0);
  glow = (0.38 + 0.35 * wave + 1.1 * near) * twinkle;
  gl_PointSize = scale * (0.55 + 0.6 * near + seed * 0.35) / -mv.z;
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

/**
 * Lorong masuk: 3.542 bola lampu menggantung (satu untuk setiap hari bersama, sama dengan titik
 * di undangan).
 */
export default function Corridor() {
  const { geo, wires } = useMemo(() => {
    const rnd = seeded(91)
    const pos = new Float32Array(TOTAL * 3)
    const seed = new Float32Array(TOTAL)
    const wire = []
    const w = CORRIDOR.maxX - CORRIDOR.minX - 0.3
    const len = CORRIDOR.maxZ - CORRIDOR.minZ - 0.6
    for (let i = 0; i < TOTAL; i++) {
      // Hari-hari berurutan dari ujung masuk ke arah pelaminan
      const z = CORRIDOR.maxZ - 0.3 - (i / TOTAL) * len + (rnd() - 0.5) * 0.25
      const x = CORRIDOR.minX + 0.15 + rnd() * w
      const y = CORRIDOR.height - 0.12 - Math.pow(rnd(), 1.6) * 1.05
      pos.set([x, y, z], i * 3)
      seed[i] = rnd()
      if (i % 3 === 0) wire.push(x, y, z, x, CORRIDOR.height, z)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 1))
    const lines = new THREE.BufferGeometry()
    lines.setAttribute('position', new THREE.Float32BufferAttribute(wire, 3))
    return { geo: g, wires: lines }
  }, [])
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        uniforms: { time: { value: 0 }, player: { value: new THREE.Vector3() }, scale: { value: 60 } },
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
      mat.dispose()
    },
    [geo, wires, mat],
  )
  useFrame((state) => {
    mat.uniforms.time.value = state.clock.elapsedTime
    mat.uniforms.player.value.copy(playerState.position)
    mat.uniforms.scale.value = 60 * state.gl.getPixelRatio() * (state.size.height / 900)
  })

  return (
    <group>
      <lineSegments geometry={wires}>
        <lineBasicMaterial color="#3a2a20" transparent opacity={0.35} />
      </lineSegments>
      <points geometry={geo} material={mat} frustumCulled={false} />
      <Text font={FONT_BODY} fontSize={0.07} color="#7a6650" anchorX="center" position={[0, 0.012, 27.2]} rotation-x={-Math.PI / 2}>
        {`${TOTAL.toLocaleString('id-ID')} lampu, satu untuk setiap hari kami`}
      </Text>
    </group>
  )
}
