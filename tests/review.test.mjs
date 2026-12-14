import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
import { coords, parsePgn, samples, Chess } from '../extension/core.mjs'
import { analyze, collect, replay } from '../extension/sync.mjs'
import { clipPlan, choice, reviewRows } from '../extension/player.mjs'
import { coachEN, starEN } from '../extension/english.mjs'
import { personal } from '../extension/judge.mjs'

// Hand-constructed miniature games, no platform data.
const example = (idx, side, result, pgn) => ({
  key: String(idx).padStart(64, '0'),
  idx,
  side,
  result,
  moves: parsePgn(pgn).map(coords),
})
const miniatures = () => [
  example(1, 'w', '赢', '1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. a3 a6 5. Qxf7# 1-0'),
  example(2, 'b', '赢', '1. f3 e5 2. g4 Qh4# 0-1'),
  example(3, 'w', '输', '1. f4 e6 2. g4 Qh4# 0-1'),
]
class LocalWorker {
  constructor(file) {
    const script = fileURLToPath(new URL('../extension/' + file, import.meta.url))
    this.child = spawn(process.execPath, [script], { windowsHide: true })
    this.child.on('error', () => this.onerror?.())
    this.child.once('exit', (code) => {
      if (code) this.onerror?.()
    })
    createInterface({ input: this.child.stdout }).on('line', (data) => this.onmessage?.({ data }))
  }
  postMessage(line) {
    this.child.stdin.write(line + '\n')
  }
  terminate() {
    this.child.stdin.end('quit\n')
  }
}

test('replay checks both colors and rejects an inconsistent result', () => {
  const games = miniatures()
  for (const game of games) {
    const board = replay(game)
    assert(board.isCheckmate())
    assert.deepEqual(board.history({ verbose: true }).map(coords), game.moves)
  }
  assert.throws(() => replay({ ...games[1], result: '输' }))
  assert.throws(() => replay({ ...games[0], moves: [...games[0].moves, 'a6a5'] }))
  for (const q of samples) assert(choice(Chess, q).san)
})

test('inserting a game reuses the older game and updates its displayed number', async () => {
  const [a, b] = miniatures()
  const prior = { ...b, idx: 1, checked: 1, errors: [{ idx: 1 }] }
  const send = async (msg) =>
    msg.type === 'list'
      ? { count: 2, entries: [a, b].map((g) => ({ ...g, complete: true, listedMoves: g.moves })) }
      : { game: a }
  const batch = await collect(
    send,
    () => {},
    new AbortController().signal,
    () => {},
    [prior],
  )
  assert.equal(batch.downloads, 1)
  assert.equal(batch.reused, 1)
  assert.equal(batch.games[1].errors[0].idx, 2)
  assert.equal(prior.errors[0].idx, 1)
})

test('thresholds adjust to skill and remain finite on an empty history', () => {
  const skill = (ok) => personal({ sum: { n: 30, ok }, by: {} }, 'opening')
  assert(skill(1).cut > skill(29).cut)
  assert(Number.isFinite(personal({ sum: { n: 0, ok: 0 }, by: {} }, 'new').rate))
})

test('local engine, mate, highlights, English coaching and the reply sequence', async () => {
  const games = miniatures()
  globalThis.Worker = LocalWorker
  try {
    await analyze(
      games,
      () => {},
      new AbortController().signal,
      () => {},
    )
  } finally {
    delete globalThis.Worker
  }
  for (const g of games) {
    const history = replay(g).history({ verbose: true })
    assert.equal(g.raw12.length, history.filter((m) => m.color === g.side).length)
    assert.equal(reviewRows(g, history, g.errors, Chess, coords).length, g.errors.length)
    for (const q of g.errors) {
      assert.equal(q.played, coords(history[q.i]))
      assert.notEqual(q.played, q.answer)
      assert(choice(Chess, q).san)
      assert(q.story.answer && q.story.mistake)
      const story = coachEN(q)
      assert.doesNotMatch([story.title, story.mistake, story.answer].join(), /undefined|[\u4e00-\u9fff]/)
    }
    for (const s of g.stars) {
      assert.equal(history[s.i].color, g.side)
      assert(!g.errors.some((q) => q.i === s.i))
      assert(starEN(s, history[s.i]).reason)
    }
  }
  assert(games[0].stars.some((s) => s.i === 8))
  assert(games[1].stars.some((s) => s.i === 3))
  const missed = games[0].errors.find((q) => q.i === 6)
  assert(missed.mate)
  assert.deepEqual(
    clipPlan(replay(games[0]).history({ verbose: true }), missed.i, true).map((f) => f.kind),
    ['before', 'error', 'reply', 'undoReply', 'rewind', 'reference'],
  )
})
test('icon dimensions and safe default for automatic sync', () => {
  const read = (f) => readFileSync(new URL('../extension/' + f, import.meta.url))
  const manifest = JSON.parse(read('manifest.json'))
  assert.deepEqual(manifest.action.default_icon, manifest.icons)
  for (const [size, file] of Object.entries(manifest.icons)) {
    const bytes = read(file)
    assert.equal(bytes.readUInt32BE(16), Number(size))
    assert.equal(bytes.readUInt32BE(20), Number(size))
  }
  assert(!/id="autoRefresh"[^>]+checked/.test(read('index.html').toString()))
})
