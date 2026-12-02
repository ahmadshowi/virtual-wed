import * as THREE from 'three'

/** Parameter gerak karakter (meter, detik) — dipakai pemain & pasangan */
export const WALK_SPEED = 1.7
export const RUN_SPEED = 4.2
export const ACCEL = 10 // seberapa cepat mencapai kecepatan target
export const TURN_SPEED = 10 // kecepatan karakter berputar ke arah gerak

/** Pilih animasi jalan/lari/diam berdasarkan kecepatan aktual */
export function playLocomotion(anim, speed) {
  if (speed < 0.2) anim.play('Idle', 1)
  else if (speed < (WALK_SPEED + RUN_SPEED) / 2) anim.play('Walk', THREE.MathUtils.clamp(speed / WALK_SPEED, 0.5, 1.4))
  else anim.play('Run', THREE.MathUtils.clamp(speed / RUN_SPEED, 0.7, 1.2))
}

/** Putar sudut `from` menuju `to` lewat jalur terpendek */
export function turnTowards(from, to, rate, dt) {
  const diff = Math.atan2(Math.sin(to - from), Math.cos(to - from))
  return from + diff * (1 - Math.exp(-rate * dt))
}
