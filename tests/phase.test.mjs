import test from 'node:test'
import assert from 'node:assert/strict'
import { Chess, coords } from '../extension/core.mjs'
import { buckets } from '../extension/recap.mjs'

// Synthetic game. Both kings castle. 20...Rxa7 removes the fifth remaining
// non-pawn piece (excluding kings), then 25...h1=B adds a bishop.
const board = new Chess()
const history = ('e4 e5 Nf3 Nc6 Bc4 Bc5 O-O Nf6 Nc3 O-O Nxe5 Nxe5 Bxf7+ Kxf7 g4 Nfxg4 ' +
  'Qxg4 Nxg4 h4 Nxf2 Rxf2+ Bxf2+ Kxf2 Qxh4+ Kf1 Qxe4 Nxe4 h5 b4 b6 a4 d6 Nxd6+ cxd6 ' +
  'a5 bxa5 Rxa5 h4 Rxa7+ Rxa7 d3 d5 d4 h3 b5 g5 Bxg5 h2 c4 h1=B cxd5 Bxd5')
  .split(' ').map(m => board.move(m))
const moves = history.map(coords)
const mistake = (i, band = '失误') => ({i, fen:history[i].before, played:moves[i], band, theme:'漏防无保护棋子'})
const entries = g => g.errors
const plies = set => set.rows.flatMap(row => row.cases.map(item => item.q.i))

test('opening includes both turns on move ten and excludes White on move eleven', () => {
  const games = [
    {key:'white', side:'w', moves, errors:[mistake(18),mistake(20)]},
    {key:'black', side:'b', moves, errors:[mistake(19),mistake(21)]}
  ]
  assert.deepEqual(plies(buckets(games,entries,'opening')[1]), [18,19])
  assert.deepEqual(plies(buckets(games,entries,'middlegame')[1]), [20,21])
  assert.equal(buckets(games,entries,'endgame')[1].count, 0)
})

test('the simplifying capture belongs to the phase before it, including highlights without FEN', () => {
  const games = [
    {key:'white', side:'w', moves, stars:[{i:38},{i:40}], errors:[mistake(42,'收尾机会')]},
    {key:'black', side:'b', moves, stars:[{i:41}], errors:[mistake(39),mistake(43)]}
  ]
  assert.deepEqual(buckets(games,entries,'middlegame').map(plies), [[38],[39],[]])
  assert.deepEqual(buckets(games,entries,'endgame').map(plies), [[40,41],[43],[42]])
  assert.deepEqual(buckets(games,entries).map(plies), [[38,40,41],[39,43],[42]])
})

test('phase drills retain the original exercises and count distinct games separately', () => {
  const a = mistake(40), b = mistake(42,'值得留意'), c = mistake(44)
  const games = [
    {key:'a', side:'w', moves, errors:[mistake(0),a,b]},
    {key:'b', side:'w', moves, errors:[mistake(22),c]},
    {key:'c', side:'w', moves, errors:[mistake(4)]}
  ]
  const set = buckets(games,entries,'endgame')[1]
  assert.equal(set.count, 3)
  assert.equal(set.rows.length, 1)
  const [row] = set.rows
  assert.equal(row.gameCount, 2)
  assert.equal(row.key, 'loose')
  for (const [i,q] of [a,b,c].entries()) assert.equal(row.cases[i].q,q)
  assert.deepEqual(buckets(games,entries), buckets(games,entries,'all'))
  assert.equal(buckets(games,entries)[1].count, 6)
})

test('a late promotion cannot send an endgame back to the middlegame', () => {
  const games = [{key:'a', side:'w', moves, stars:[{i:48}], errors:[mistake(50)]}]
  assert.deepEqual(buckets(games,entries,'middlegame').map(plies), [[],[],[]])
  assert.deepEqual(buckets(games,entries,'endgame').map(plies), [[48],[50],[]])
})
