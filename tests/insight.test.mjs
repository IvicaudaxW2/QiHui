import test from 'node:test'
import assert from 'node:assert/strict'
import { Chess, coords } from '../extension/core.mjs'
import { insight } from '../extension/insight.mjs'
import { tellMove } from '../extension/player.mjs'

// Hand-built positions. No user games or third-party annotations.
function fixture(fen, moves, proposed, alternative) {
  const b = new Chess(fen)
  const hist = moves.map((m) => b.move(m))
  const g = {
    side: hist[0].color,
    errors: proposed ? [{ fen: hist[0].before, played: coords(hist[0]), answer: proposed[0] }] : [],
    raw12: [{ i: 0, options: proposed ? [{ pv: proposed }] : [], extra: { pv: alternative } }],
  }
  return insight(g, hist, 0, tellMove)
}

test('Distinguish a real reply, an alternate reply and a legal suggestion', () => {
  const lines = fixture(undefined, ['e4', 'e5'], ['d2d4','d7d5'], ['e2e4','c7c5'])
  assert.deepEqual(lines.map((l) => l.kind), ['actual', 'reply', 'better'])
  assert.equal(new Set(lines.map((l) => l.frames[0].fen)).size, 1)
  assert.deepEqual(lines.map((l) => coords(l.frames.at(-1).m)), ['e7e5','c7c5','d7d5'])
})

test('Never show an illegal variation or duplicate the actual reply', () => {
  const lines = fixture(undefined, ['e4', 'e5'], ['d2d4','d7d1'], ['e2e4','e7e5'])
  assert.deepEqual(lines.map((l) => l.kind), ['actual'])
  assert.deepEqual(insight({}, [], 0, tellMove), [])
})

test('Explain a cut defense only if removing the interposer restores the guard', () => {
  const lines = fixture('4r2k/5p2/8/8/R7/8/7K/2b1n3 b - - 0 1', ['f6', 'Re4'], ['c1d2'])
  assert.match(lines[0].frames[2].text, /切断/)
  assert.deepEqual(lines[0].frames[2].spots.sort(), ['e1','e8'])
  assert.match(lines[1].frames[1].text, /保护马/)
  const protectedLine = fixture('4r2k/5p2/8/8/R7/8/3b3K/4n3 b - - 0 1', ['f6','Re4'])
  assert.doesNotMatch(protectedLine[0].frames[2].text, /切断/)
})

test('Knight mate marks only adjacent pieces belonging to the trapped king', () => {
  const [line] = fixture('6rk/6pp/8/6N1/8/8/8/K7 w - - 0 1', ['Nf7#'])
  assert.match(line.frames[1].text, /将杀/)
  assert.deepEqual(line.frames[1].spots.sort(), ['g7','g8','h7'])
})

test('A check that immediately loses the queen should warn before praising an attack', () => {
  const [line] = fixture('4k3/8/8/8/8/8/3Q4/7K w - - 0 1', ['Qd7+', 'Kxd7'])
  assert.match(line.frames[1].text, /直接吃掉/)
  assert.doesNotMatch(line.frames[2].text, /吃回这枚王/)
})
