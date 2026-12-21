// Copies the OCR engine, its Portuguese data and the fonts out of node_modules into public/,
// so that the app carries everything it needs and never goes online.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'

const modules = new URL('../node_modules/', import.meta.url)
const out = new URL('../public/', import.meta.url)
for (const dir of ['ocr/', 'fonts/']) mkdirSync(new URL(dir, out), { recursive: true })
const copy = (from, to) => copyFileSync(new URL(from, modules), new URL(to, out))

copy('tesseract.js/dist/worker.min.js', 'ocr/worker.js')
copy('tesseract.js-core/tesseract-core-simd-lstm.wasm.js', 'ocr/core-simd.js')
copy('tesseract.js-core/tesseract-core-lstm.wasm.js', 'ocr/core.js')
writeFileSync(new URL('ocr/por.bin', out), gunzipSync(readFileSync(new URL('@tesseract.js-data/por/4.0.0_best_int/por.traineddata.gz', modules))))

for (const [folder, name] of [['onest/400Regular', 'Onest_400Regular'], ['onest/500Medium', 'Onest_500Medium'], ['onest/600SemiBold', 'Onest_600SemiBold'],
  ['gabarito/600SemiBold', 'Gabarito_600SemiBold'], ['gabarito/700Bold', 'Gabarito_700Bold']]) {
  copy(`@expo-google-fonts/${folder}/${name}.ttf`, `fonts/${name}.ttf`)
}
