import { useEffect, useRef, useState } from 'react'
import source from '../../lib/dots.js?raw'
import { TOTAL, describe, indexOf, number } from '../../lib/days'

const HELP = [
  ['tulis <teks>', 'susun titik jadi tulisan apa saja'],
  ['gravitasi', 'jatuhkan semua titik'],
  ['ledak', 'gelombang kejut dari tengah'],
  ['hari 2020-02-29', 'tanggal itu hari ke berapa'],
  ['status', 'kinerja mesin saat ini'],
  ['kode', 'sumber mesin titik yang sedang berjalan'],
]

/** Konsol kecil: perintahnya benar-benar menjalankan mesin titik */
export default function Console({ dots, guest }) {
  const [open, setOpen] = useState(false)
  const [lines, setLines] = useState([])
  const [value, setValue] = useState('')
  const [code, setCode] = useState(false)
  const input = useRef()
  const log = useRef()
  useEffect(() => {
    if (open) input.current?.focus()
  }, [open])
  useEffect(() => {
    // Chrome baru mengembalikan Promise dari scrollTo; jangan sampai jadi fungsi pembersih
    if (log.current) log.current.scrollTop = log.current.scrollHeight
  }, [lines])
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') code ? setCode(false) : setOpen(false)
      else if (e.key === '`' && !e.target.matches?.('input')) {
        e.preventDefault()
        setOpen((o) => !o)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [code])

  const run = (raw) => {
    const text = raw.trim()
    if (!text) return
    const [cmd, ...rest] = text.split(/\s+/)
    const arg = rest.join(' ')
    let out = ''
    if (cmd === 'tulis') {
      dots.current?.write(arg || guest)
      out = `menyusun ${number(TOTAL)} titik`
    } else if (cmd === 'gravitasi') {
      dots.current?.gravity()
      out = 'g = 1700 px/s²'
    } else if (cmd === 'ledak') {
      dots.current?.wave(window.innerWidth / 2, window.innerHeight / 2, 52000)
      out = 'gelombang dilepas'
    } else if (cmd === 'hari') {
      const i = indexOf(arg)
      out = Number.isFinite(i) && i >= 0 && i < TOTAL ? describe(i) : 'di luar rentang, pakai format 2020-02-29'
    } else if (cmd === 'status') {
      const s = dots.current?.stats()
      out = s ? `${number(TOTAL)} titik, 2 draw call, ${s.ms.toFixed(2)} ms per frame, ${Math.round(s.fps)} fps` : 'WebGL tidak tersedia'
    } else if (cmd === 'kode') {
      setCode(true)
      out = `dots.js, ${source.split('\n').length} baris`
    } else out = HELP.map(([c, d]) => `${c}  ${d}`).join('\n')
    setLines((l) => [...l.slice(-20), { in: text, out }])
    setValue('')
  }

  if (!open) {
    return (
      <button className="konsol-tombol" onClick={() => setOpen(true)} aria-label="Buka konsol" title="Konsol (`)">
        &gt;_
      </button>
    )
  }
  return (
    <>
      <div className="konsol" role="dialog" aria-label="Konsol">
        <div className="konsol__log" ref={log}>
          {lines.map((l, i) => (
            <p key={i}>
              <b>{guest}$</b> {l.in}
              {'\n'}
              {l.out}
            </p>
          ))}
        </div>
        <div className="konsol__saran">
          {[`tulis ${guest}`, 'gravitasi', 'ledak', 'status', 'kode'].map((c) => (
            <button key={c} onClick={() => run(c)}>
              {c}
            </button>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            run(value)
          }}
        >
          <label>
            <b>{guest}$</b>
            <input ref={input} value={value} onChange={(e) => setValue(e.target.value)} maxLength={80} autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="bantuan" aria-label="Perintah" />
          </label>
          <button type="button" onClick={() => setOpen(false)}>
            tutup
          </button>
        </form>
      </div>
      {code && (
        <div className="kode" role="dialog" aria-label="Kode sumber">
          <button onClick={() => setCode(false)} autoFocus>
            tutup
          </button>
          <pre>
            {source.split('\n').map((l, i) => (
              <code key={i} className={/^\s*(\/\/|\/?\*)/.test(l) ? 'is-comment' : ''}>
                {l}
                {'\n'}
              </code>
            ))}
          </pre>
        </div>
      )}
    </>
  )
}
