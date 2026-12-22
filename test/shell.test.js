import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL(`../app/${path}`, import.meta.url), 'utf8')

test('the worker keeps every module the app is made of, or it would not open without a signal', () => {
  const needed = new Set()
  const visit = (name) => {
    if (needed.has(name)) return
    needed.add(name)
    for (const [, one] of read(name).matchAll(/(?:from|import)\s*\(?\s*'\.\/([\w-]+\.js)'/g)) visit(one)
  }
  visit('main.js')
  const worker = read('sw.js')
  assert.deepEqual([...needed].filter((name) => !worker.includes(`'/${name}'`)), [])
})
