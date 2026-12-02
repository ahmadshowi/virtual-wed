/**
 * Kompres ulang tekstur besar di GLB ke JPEG (pakai `sips` bawaan macOS).
 * Tekstur PNG yang punya alpha (rambut, bulu mata) dibiarkan.
 *
 *   node tools/compress_textures.mjs input.glb output.glb [kualitas=80]
 */
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { execFileSync } from 'child_process'

const [inp, out, quality = '80'] = process.argv.slice(2)
if (!out) {
  console.log('Pemakaian: node tools/compress_textures.mjs <input.glb> <output.glb> [kualitas]')
  process.exit(1)
}
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
const doc = await io.read(inp)
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tex-'))
doc.getRoot().listTextures().forEach((t, k) => {
  const img = t.getImage()
  if (img.byteLength < 200 * 1024) return
  const ext = t.getMimeType() === 'image/png' ? 'png' : 'jpg'
  const a = path.join(dir, `${k}.${ext}`)
  fs.writeFileSync(a, img)
  if (ext === 'png' && /hasAlpha: yes/.test(execFileSync('sips', ['-g', 'hasAlpha', a]).toString())) return
  const b = path.join(dir, `${k}-o.jpg`)
  execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', quality, a, '--out', b], { stdio: 'ignore' })
  const nb = fs.readFileSync(b)
  if (nb.byteLength < img.byteLength) {
    t.setImage(nb).setMimeType('image/jpeg')
    console.log(`tekstur ${k}: ${Math.round(img.byteLength / 1024)} KB → ${Math.round(nb.byteLength / 1024)} KB`)
  }
})
fs.rmSync(dir, { recursive: true, force: true })
await io.write(out, doc)
console.log('Tersimpan:', out)
