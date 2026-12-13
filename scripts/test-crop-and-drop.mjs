import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
const between = (start, end) => {
  const from = source.indexOf(start), to = source.indexOf(end, from + start.length)
  assert.ok(from >= 0 && to > from, `Missing ${start}`)
  return source.slice(from, to)
}
const definitions = [
  between('    function cropPixels(', '\n    function drawCover('),
  between('    function drawCover(', '\n    /**\n     * Paint one layout'),
  between('    function bitmapWidth(', '\n    function releaseImage('),
  between('    function drawObscuredAnnotation(', '\n    function drawAnnotation('),
  between('    function drawAnnotation(', '\n    function AnnotationOverlay('),
].join('\n')
const context = vm.createContext({ clamp: (x, min, max) => Math.max(min, Math.min(max, x)), roundRectPath() {} })
vm.runInContext(`${definitions}\nthis.cropPixels = cropPixels; this.drawCover = drawCover`, context)
const bitmap = { width: 1000, height: 800 }
const prior = { left: .2, top: .25, right: .7, bottom: .75 }
const rect = context.cropPixels(bitmap, prior)
assert.deepEqual({ ...rect }, { x: 200, y: 200, width: 500, height: 400 })
const full = context.cropPixels(bitmap, { left: 0, top: 0, right: 1, bottom: 1 })
assert.deepEqual({ ...full }, { x: 0, y: 0, width: 1000, height: 800 })
let args
const ctx = { save() {}, clip() {}, restore() {}, drawImage(...value) { args = value } }
context.drawCover(ctx, { bitmap, crop: prior, width: rect.width, height: rect.height, zoom: 1 }, { x: 0, y: 0, width: 500, height: 400 }, 0)
assert.deepEqual(args, [bitmap, 200, 200, 500, 400, 0, 0, 500, 400])
const transforms = []
const annotated = {
  save() {}, restore() {}, clip() {}, beginPath() {}, rect() {}, drawImage() {}, stroke() {},
  translate(...value) { transforms.push(['translate', ...value]) },
  scale(...value) { transforms.push(['scale', ...value]) },
  moveTo(...value) { transforms.push(['moveTo', ...value]) }, lineTo() {},
}
context.drawCover(annotated, { bitmap, crop: prior, width: 500, height: 400, zoom: 2, annotations: [{ tool: 'line', color: '#f00', width: 3, points: [{ x: 250, y: 240 }, { x: 300, y: 280 }] }] }, { x: 0, y: 0, width: 500, height: 400 }, 0)
assert.deepEqual(transforms, [['translate', -250, -200], ['scale', 2, 2], ['translate', -200, -200], ['moveTo', 250, 240]])
const layers = []
context.document = { createElement(name) {
  assert.equal(name, 'canvas')
  const calls = []
  const layer = { width: 0, height: 0, calls, getContext() { return this.ctx } }
  layer.ctx = { drawImage(...args) { calls.push(['drawImage', this.globalCompositeOperation, this.filter, ...args]) }, beginPath() {}, moveTo() {}, lineTo() {}, stroke() { calls.push(['stroke']) } }
  layers.push(layer)
  return layer
} }
const obscuredContext = { ...annotated, drawImage(...value) { transforms.push(['obscured', ...value]) } }
for (const tool of ['mosaic', 'blur']) {
  layers.length = 0
  context.drawCover(obscuredContext, { bitmap, crop: prior, width: 500, height: 400, zoom: 1, annotations: [{ tool, width: 30, points: [{ x: 250, y: 240 }, { x: 300, y: 280 }] }] }, { x: 0, y: 0, width: 500, height: 400 }, 0)
  assert.ok(layers.some((layer) => layer.calls.some((call) => call[0] === 'stroke')), `${tool} draws a brush mask`)
  assert.ok(layers.some((layer) => layer.calls.some((call) => call[0] === 'drawImage' && call[1] === 'destination-in')), `${tool} applies the full mask`)
  if (tool === 'blur') assert.ok(layers.some((layer) => layer.calls.some((call) => call[0] === 'drawImage' && String(call[2]).startsWith('blur('))))
  else assert.equal(layers.length, 3)
}

const routeCode = between('      // File drags are claimed', '\n      const removeItem')
const listeners = new Map(), added = [], over = []
let cleanup
const host = {
  addEventListener(name, listener, capture) { assert.equal(capture, true); listeners.set(name, listener) },
  removeEventListener(name, listener, capture) { assert.equal(capture, true); assert.equal(listeners.get(name), listener); listeners.delete(name) },
}
vm.runInNewContext(routeCode, { window: host, addFiles: (files) => added.push(files), setDragOver: (value) => over.push(value), useEffect: (setup) => { cleanup = setup() } })
function event(type, types, files = []) {
  return { type, dataTransfer: { types, files }, prevented: false, stopped: false, preventDefault() { this.prevented = true }, stopImmediatePropagation() { this.stopped = true } }
}
const external = event('dragenter', ['Files'])
listeners.get('dragenter')(external)
assert.equal(external.prevented, true)
assert.equal(external.stopped, true)
const drop = event('drop', ['Files'], ['picture.png'])
listeners.get('drop')(drop)
assert.equal(drop.stopped, true)
assert.deepEqual(added, [['picture.png']])
assert.deepEqual(over, [true, false])
const internal = event('dragover', ['application/x-dsh-image-merge-index'])
listeners.get('dragover')(internal)
assert.equal(internal.stopped, false)
cleanup()
assert.equal(listeners.size, 0)
console.log('Crop restoration, rendering, file-drop routing, internal drag, and listener cleanup passed.')
