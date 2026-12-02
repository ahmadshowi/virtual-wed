/**
 * Gerakan ekspresi karakter. Klipnya dibuat oleh tools/retarget_animations.mjs.
 *  duration 0 = diputar terus sampai karakter bergerak / gerakan dipilih lagi.
 */
export const EMOTES = [{ id: 'Dance', label: 'Dansa', duration: 0 }]

export const emoteById = Object.fromEntries(EMOTES.map((e) => [e.id, e]))
