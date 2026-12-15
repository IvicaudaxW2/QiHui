import test from 'node:test'
import assert from 'node:assert/strict'
import { Chess } from '../extension/core.mjs'
import { readFileSync } from 'node:fs'
import { sampleRate, synthesize, landingKind, startTime } from '../extension/sound.mjs'

test('Board recordings and chimes have headroom, finite samples and silent edges', () => {
  for (const kind of ['move', 'take', 'castle', 'check', 'mate', 'correct', 'retry']) {
    let samples
    if (['move', 'take', 'castle', 'mate'].includes(kind)) {
      const wav = readFileSync(new URL('../extension/sounds/' + kind + '.wav', import.meta.url))
      assert.equal(wav.toString('ascii', 0, 4), 'RIFF')
      assert.equal(wav.readUInt32LE(24), sampleRate)
      assert.equal(wav.readUInt16LE(34), 16)
      samples = Float32Array.from(new Int16Array(wav.buffer, wav.byteOffset + 44, (wav.length - 44) / 2), x => x / 32768)
      const onset = samples.findIndex(v => Math.abs(v) > .02)
      assert.ok(onset >= 0 && onset < sampleRate * .003)
    } else samples = synthesize(kind)
    assert.ok(samples.length <= sampleRate * 1.1)
    assert.ok(samples.every(Number.isFinite))
    const peak = samples.reduce((max, v) => Math.max(max, Math.abs(v)), 0)
    assert.ok(peak >= .08 && peak < .98, kind + ' peak ' + peak)
    assert.ok(Math.abs(samples[0]) < .00001 && Math.abs(samples.at(-1)) < .00001)
  }
})

test('Target the output clock and fall back when its timestamp is stale', () => {
  const clock = { currentTime: 2, baseLatency: .01, outputLatency: .03,
    getOutputTimestamp: () => ({ contextTime: 1.91, performanceTime: 990 }) }
  assert.ok(Math.abs(startTime(clock, .2, 1000) - 2.12) < 1e-6)
  assert.ok(Math.abs(startTime(clock, .2, 1800) - 2.16) < 1e-6)
  assert.equal(startTime(clock, .02, 1000), 2)
})

test('One landing per move including castling, capture with mate and en passant', () => {
  const board = new Chess()
  for (const move of ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6'])
    assert.equal(landingKind(board.move(move)), 'move')
  assert.equal(landingKind(board.move('O-O')), 'castle')
  board.reset()
  for (const move of ['e4', 'a6', 'e5', 'd5']) board.move(move)
  assert.equal(landingKind(board.move('exd6')), 'take')
  board.reset()
  for (const move of ['e4', 'e5', 'Bc4', 'Nc6', 'Qh5', 'Nf6']) board.move(move)
  assert.equal(landingKind(board.move('Qxf7#')), 'take')
})
