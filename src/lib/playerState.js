import * as THREE from 'three'

/**
 * Status pemain yang dibagikan antar sistem 3D (lampu sorot, galeri, pasangan)
 * tanpa melalui React — dibaca/ditulis setiap frame.
 */
export const playerState = {
  position: new THREE.Vector3(),
  speed: 0,
  /** arah hadap karakter (radian, model menghadap -Z pada 0) */
  facing: 0,
  /** arah pandang kamera di bidang XZ (ternormalisasi) */
  viewDir: new THREE.Vector3(0, 0, -1),
  /** dudukan pemain (lib/seats) saat sedang duduk / menuju duduk, selain itu null */
  seat: null,
  /** emote yang sedang diputar pemain: { name, id } — id naik setiap emote baru */
  emote: null,
}
