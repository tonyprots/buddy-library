import assert from 'node:assert/strict'
import { test } from 'node:test'
import { runtimeFixture } from './support/runtime-fixture.mjs'

const rect = (left, top, right, bottom) => ({ left, top, right, bottom, width: right - left, height: bottom - top })

/** Две карточки в ряд и строка текста над ними — раскладка деки, где блоки идут во всю ширину. */
function fixture(layout, { gutter = 14, textGap = 28 } = {}) {
  const f = runtimeFixture(1, { layout }), Node = f.host.constructor, style = globalThis.getComputedStyle,
    cards = [rect(300, 470, 500, 640), rect(500 + gutter, 470, 700 + gutter, 640)].map(box => {
      const card = new Node('div'); card.closest = () => null; card.getBoundingClientRect = () => box; return card
    }),
    line = textGap == null ? [] : [rect(64, 470 - textGap - 17, 830, 470 - textGap)]
  let pending = line.length
  f.slide.querySelectorAll = selector => selector === '*' ? cards : []
  globalThis.getComputedStyle = node => cards.includes(node)
    ? { backgroundColor: 'rgb(242,242,246)', borderTopWidth: '0', borderTopLeftRadius: '18' } : style(node)
  globalThis.document.createTreeWalker = () => { pending = line.length; return { nextNode: () => pending-- > 0 ? { nodeValue: 'Lede', parentElement: new Node('p') } : null } }
  globalThis.document.createRange = () => ({ selectNodeContents() {}, getClientRects: () => line })
  f.raw.rescan()
  return f
}
const wallXs = f => f.raw.W.walls.map(w => w.x).sort((a, b) => a - b)

test('обычный режим не лезет в зазор 14 px и под строку текста над карточками', () => {
  const f = fixture(undefined)
  try {
    assert.equal(f.raw.W.ob.length, 1, 'Строка над карточками попала в препятствия')
    assert.equal(f.raw.W.plats.length, 0, 'Над карточками нет 52 px без текста')
    assert.equal(f.raw.W.walls.length, 0)
  } finally { f.close() }
})

test('обычный режим без текста сверху отвергает только кромки в зазоре 14 px', () => {
  const f = fixture(undefined, { textGap: null })
  try { assert.deepEqual(wallXs(f), [300, 714]) } finally { f.close() }
})

test('dense открывает зазор 14 px и площадки под строкой текста в 28 px', () => {
  const f = fixture('dense')
  try {
    assert.equal(f.raw.W.plats.length, 2)
    assert.deepEqual(wallXs(f), [300, 500, 514, 714])
    f.raw.B.x = 420
    assert.ok(f.raw.MAKE.climb(), 'Лазанье находит стену')
    assert.equal(f.raw.availability('climb'), null)
  } finally { f.close() }
})

test('dense по-прежнему не лезет в зазор 12 px', () => {
  const f = fixture('dense', { gutter: 12 })
  try { assert.deepEqual(wallXs(f), [300, 712]) } finally { f.close() }
})

test('dense не ставит бадди на блок, к которому текст подходит ближе 24 px', () => {
  const f = fixture('dense', { textGap: 12 })
  try {
    assert.equal(f.raw.W.plats.length, 0)
    assert.equal(f.raw.W.walls.length, 0)
  } finally { f.close() }
})
