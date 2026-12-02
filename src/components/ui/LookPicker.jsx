import { useStore, updateSettings } from '../../store'
import { SKINS, HAIRS, CLOTHES, HEADWEAR } from '../../data/looks'
import { personById } from '../../data/exhibition'

/** Atur penampilan karakter; hasilnya langsung terlihat di belakang kartu */
export default function LookPicker() {
  const look = useStore((s) => s.settings.look)
  const person = useStore((s) => s.settings.person)
  const kind = personById(person).character
  const hijab = kind === 'female' && look[5] === 1
  const set = (i, v) => updateSettings({ look: look.map((x, k) => (k === i ? v : x)) })

  const Swatches = ({ i, label, colors }) => (
    <fieldset className="look__row">
      <legend>{label}</legend>
      {colors.map((c, v) => (
        <button
          key={v}
          type="button"
          aria-label={v === 0 ? `${label}: bawaan` : `${label} ${v}`}
          aria-pressed={look[i] === v}
          className={`look__swatch ${look[i] === v ? 'is-on' : ''} ${v === 0 ? 'is-default' : ''}`}
          style={c ? { background: c } : undefined}
          onClick={() => set(i, v)}
        />
      ))}
    </fieldset>
  )
  const Choice = ({ i, label, options }) => (
    <fieldset className="look__row">
      <legend>{label}</legend>
      <div className="card__pick">
        {options.map((o, v) => (
          <button key={o} type="button" aria-pressed={look[i] === v} className={look[i] === v ? 'is-on' : ''} onClick={() => set(i, v)}>
            {o}
          </button>
        ))}
      </div>
    </fieldset>
  )

  return (
    <div className="look">
      <Swatches i={0} label="Kulit" colors={SKINS} />
      {!hijab && <Swatches i={1} label="Rambut" colors={HAIRS} />}
      <Swatches i={2} label={kind === 'male' ? 'Atasan' : 'Gaun'} colors={CLOTHES} />
      {(kind === 'male' || hijab) && <Swatches i={3} label={hijab ? 'Warna hijab' : 'Celana'} colors={CLOTHES} />}
      <Choice i={5} label="Tutup kepala" options={HEADWEAR[kind]} />
      {kind === 'male' && <Choice i={4} label="Kacamata" options={['Pakai', 'Tanpa']} />}
    </div>
  )
}
