// Copies the on-device photo reader (Tesseract) into public/ocr so the app never
// depends on a third party CDN. Runs automatically before dev and build.
import { cpSync, mkdirSync } from 'node:fs'
mkdirSync('public/ocr', { recursive: true })
cpSync('node_modules/tesseract.js/dist/worker.min.js', 'public/ocr/worker.min.js')
for (const f of ['tesseract-core-lstm.wasm.js', 'tesseract-core-simd-lstm.wasm.js', 'tesseract-core-relaxedsimd-lstm.wasm.js'])
  cpSync(`node_modules/tesseract.js-core/${f}`, `public/ocr/${f}`)
cpSync('node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz', 'public/ocr/eng.traineddata.gz')
