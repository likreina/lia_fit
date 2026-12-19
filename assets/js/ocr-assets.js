// The browser and the build share the list so an offline package never omits a CPU variant.
export const OCR_ASSETS = [
  'tesseract.min.js', 'worker.min.js',
  'tesseract-core-lstm.wasm.js', 'tesseract-core-simd-lstm.wasm.js',
  'tesseract-core-relaxedsimd-lstm.wasm.js', 'rus.traineddata.gz', 'eng.traineddata.gz',
];
