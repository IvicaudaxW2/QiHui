import test from 'node:test'
import assert from 'node:assert/strict'
import { Chess } from '../extension/core.mjs'
import { readBook } from '../extension/pgn-book.mjs'
import { replay } from '../extension/sync.mjs'

// Hand-built examples only. No account data or saved games.
const mate = '1. f3 e5 2. g4 Qh4#'
const fail = reason => ({ games: [], skipped: [{ index: 1, reason }], duplicates: 0 })

test('split only on mainline markers, ignoring tags, comments, NAGs and nested variations', async () => {
  const text = '\uFEFF[Event "Example ] 0-1"] [White "Private Name"]\r\n[Result "1-0"]\r\n\r\n' +
    '1.e4! $1 { 0-1\n[Event "fake"] } (1. d4 (1. c4 *) 1... d5 1/2-1/2) e5 ; *\r\n' +
    '2.Nf3 Nc6 1-0 {end} 1.d4 d5 1/2-1/2\n1.c4 e5 *'
  const { games, skipped, duplicates } = await readBook(text, 'b')
  assert.deepEqual(skipped, [])
  assert.equal(duplicates, 0)
  assert.deepEqual(games.map(g => [g.idx, g.result, g.moves]), [
    [1, '输', ['e2e4', 'e7e5', 'g1f3', 'b8c6']],
    [2, '和', ['d2d4', 'd7d5']],
    [3, '?', ['c2c4', 'e7e5']],
  ])
  for (const g of games) {
    assert.equal(g.side, 'b')
    assert.equal(g.source, 'pgn')
    assert.match(g.key, /^[a-f0-9]{64}$/)
    assert.deepEqual(Object.keys(g).sort(), ['idx','key','moves','result','side','source'])
  }
  assert.doesNotMatch(JSON.stringify(games), /Private|Example|fake|Event/)
})

test('infer mate, keep resignation, distinguish unknown and reject inconsistent results', async () => {
  const { games, skipped } = await readBook(
    mate + ' *\n[Result "1-0"]\n1.e4 c5\n[Result "0-1"]\n1.d4 e6 1-0\n' +
    mate + ' 1/2-1/2\n[Result "1-0"]\n' + mate + '\n[Event "last"]\n1.c4', 'w')
  assert.deepEqual(games.map(g => g.result), ['输','赢','?'])
  assert.deepEqual(skipped, [3, 4, 5].map(index => ({ index, reason: 'conflict' })))
  assert.equal(replay(games[0]).isCheckmate(), true)
  assert.equal((await readBook(mate, 'b')).games[0].result, '赢')
  assert.deepEqual(await readBook('[Result "other"]\n1.e4', 'b'), fail('invalid'))
})

test('only import standard chess, skipping malformed games without losing valid neighbors', async () => {
  const { games, skipped } = await readBook([
    '1.d4 d5 *', '[SetUp "1"]\n[FEN "4k3/8/8/8/8/8/8/4K3 w - - 0 1"]\n1.Ke2 *',
    '1.e4 e4 *', '[Variant "Chess960"]\n1.c4 *', '[SetUp "1"]\n1.b4 *',
    '1.e4 -- *', '[FEN "' + new Chess().fen() + '"]\n1.c4 e5 *',
    '1.e4 e5 1.d4 d5 *', '1.f4 (1.e4',
  ].join('\n'), 'w')
  assert.deepEqual(games.map(g => g.moves), [['d2d4','d7d5'], ['c2c4','e7e5']])
  assert.deepEqual(skipped, [
    {index:2,reason:'start'}, {index:3,reason:'invalid'}, {index:4,reason:'start'},
    {index:5,reason:'start'}, {index:6,reason:'invalid'}, {index:8,reason:'invalid'},
    {index:9,reason:'invalid'},
  ])
})

test('do not join separate move-one fragments even when the second move would be legal for Black', async () => {
  assert.deepEqual(await readBook('1.e4\n\n1.d5 *', 'w'), fail('invalid'))
  const { games } = await readBook('1.e4 1...d5 *', 'w')
  assert.deepEqual(games[0].moves, ['e2e4','d7d5'])
})

test('deduplicate normalized moves and side within the file and against different archive keys', async () => {
  const { games, duplicates } = await readBook('1.e4 e5 *\n1. e4 {notes} 1... e5 *', 'w')
  assert.equal(games.length, 1)
  assert.equal(duplicates, 1)
  const prior = [{ ...games[0], key: 'a'.repeat(64), source: 'other' }]
  const again = await readBook('[Event "Changed"]\n1.e4 e5 1-0', 'w')
  assert.equal(again.games[0].key, games[0].key)
  assert.deepEqual(await readBook('1. e4 e5 *', 'w', prior), {games:[],skipped:[],duplicates:1})
  const opposite = await readBook('1.e4 e5 *', 'b', prior)
  assert.notEqual(opposite.games[0].key, games[0].key)
})

test('order by complete dates and keep file order for undated games', async () => {
  const { games } = await readBook(
    '[Date "2024.01.01"]\n1.e4 *\n[Date "2024.02.01"]\n1.d4 *\n[Date "2024.02.01"]\n1.c4 *', 'w')
  assert.deepEqual(games.map(g => [g.moves[0], g.idx]), [['d2d4',1],['c2c4',2],['e2e4',3]])
  const mixed = await readBook('[Date "????.??.??"]\n1.e4 *\n[Date "2024.02.01"]\n1.d4 *', 'w')
  assert.deepEqual(mixed.games.map(g => g.moves[0]), ['e2e4','d2d4'])
})

test('reject invalid input and limit file size by UTF-8 bytes before parsing', async () => {
  for (const text of [null, '', '  ', '{nothing}', '[Event "empty"]', 'illegal *', '1.e4 {unfinished'])
    assert.deepEqual(await readBook(text, 'w'), fail('invalid'))
  assert.deepEqual(await readBook('1.e4 *', 'white'), fail('invalid'))
  assert.deepEqual(await readBook('1.e4 {' + '棋'.repeat(350000) + '} *', 'w'), fail('limit'))
  assert.equal((await readBook('1.e4 *'.padEnd(1024 * 1024), 'w')).games.length, 1)
})

test('bound work to 100 input games including duplicates, and 500 mainline plies each', async () => {
  const many = await readBook('1.e4 *\n'.repeat(100) + '1.d4 *', 'w')
  assert.equal(many.games.length, 1)
  assert.equal(many.duplicates, 99)
  assert.deepEqual(many.skipped, [{index:101,reason:'limit'}])
  const line = 'Nf3 Nf6 Ng1 Ng8 '.repeat(125)
  const long = await readBook(line + ' e4 *\n' + line + '*\n1.c4 *', 'w')
  assert.deepEqual(long.skipped, [{index:1,reason:'limit'}])
  assert.deepEqual(long.games.map(g => g.moves.length), [500,1])
})
