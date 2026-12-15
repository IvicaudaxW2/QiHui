import { en, tr, localizePage, statusMessage, pieceName, sideName, resultName, band } from './language.mjs'
import { setupSound, silence, playSound } from './sound.mjs'
import { questionTitle } from './english.mjs'
import {
  gameName,
  overview,
  journal,
  clearMate,
  attachPlayer,
  point,
  glide,
  shatter,
  lesson,
  themeText,
  choice,
  tellMove,
} from './player.mjs'
const sites = globalThis.qiSites
const site = sites.select(location.search, localStorage, navigator.language)
const storageKey = (name) => sites.key(site, name)
const international = site === 'global'
const siteName = international ? 'duolingo.com' : 'duolingo.cn'
if (!localStorage.getItem('qh.site')) {
  localStorage.setItem('qh.site', sites.select('', localStorage, navigator.language))
}
if (!localStorage.getItem('qh.lang')) localStorage.setItem('qh.lang', en ? 'en' : 'zh')
localizePage()
setupSound(document.getElementById('sound'), tr)
if (!localStorage.getItem(storageKey('archive'))) document.getElementById('guide').open = true
let viewing = false
function paintPlayback(fen, step, first, g) {
  if (first) black = g.side === 'b'
  game = new Chess(fen)
  marked = step ? [step.from, step.to] : []
  sel = null
  draw()
}
function usePlayback(yes) {
  cancelStudy()
  viewing = yes
  $('study').classList.toggle('playingView', yes)
  show('viewer', yes)
  show('tasks', !yes)
  show('transport', yes)
  show('again', !yes)
  if (!yes) {
    player.leave()
    $('board').dataset.tone = 'actual'
  }
}
function sourceOf(q) {
  return batch?.games?.find((g) => q?.id?.startsWith(g.key + '/'))
}
function candidates(g) {
  return g.model === 'level-1' ? g.errors : []
}
import { Chess, samples, coords, notation, names, parsePgn, readResults } from './core.mjs'
import { piece } from './art.mjs'
const $ = (id) => document.getElementById(id)
const on = (id, fn) => ($(id).onclick = fn)
const show = (id, yes) => ($(id).hidden = !yes)
const txt = (id, t) => ($(id).textContent = id === 'status' ? statusMessage(t) : t)
const make = (tag, label) => {
  const a = document.createElement(tag)
  a.textContent = label
  return a
}
const save = (key, v) => localStorage.setItem(storageKey(key), JSON.stringify(v))
const get = (key, d) => JSON.parse(localStorage.getItem(storageKey(key)) || 'null') ?? d
let own = get('own', []),
  log = get('log', {}),
  list = [],
  cur,
  game,
  black,
  sel,
  marked = [],
  done,
  assisted,
  controller
const due = (q) => !log[q.id]?.due || log[q.id].due <= Date.now()
const files = 'abcdefgh'
const at = (i, b) => files[b ? 7 - (i % 8) : i % 8] + (b ? 1 + (i >> 3) : 8 - (i >> 3))
function draw() {
  const board = $('board')
  board.replaceChildren()
  const dest = sel ? game.moves({ square: sel, verbose: true }).map((m) => m.to) : []
  for (let i = 0; i < 64; i++) {
    const sq = at(i, black),
      p = game.get(sq),
      b = make('button', '')
    b.className = 'square ' + ((i + (i >> 3)) % 2 ? 'dark' : 'light')
    if (sq === sel || marked.includes(sq)) b.classList.add('lit')
    if (dest.includes(sq)) b.classList.add(p ? 'capture' : 'target')
    b.setAttribute(
      'aria-label',
      sq +
        (p
          ? en
            ? ' ' + sideName(p.color) + ' ' + pieceName[p.type]
            : (p.color === 'w' ? ' 白' : ' 黑') + names[p.type]
          : ''),
    )
    if (p) b.innerHTML = piece(p.type, p.color === 'w')
    b.dataset.cell = sq
    b.onclick = () => pick(sq)
    b.disabled = viewing
    board.append(b)
  }
}
function record(success) {
  const prev = log[cur.id] || { streak: 0, errors: 0 }
  const streak = success ? prev.streak + 1 : 0
  const days = [0, 1, 3, 7, 14][Math.min(4, streak)]
  log[cur.id] = { streak, errors: prev.errors + Number(!success), due: Date.now() + days * 86400000 }
  save('log', log)
  renderList()
}
function feedback(title, note, type = '') {
  const e = $('feedback')
  e.className = 'training ' + type
  e.replaceChildren(make('b', title), make('div', note))
}
let studyMotion = []
function cancelStudy() {
  silence()
  clearMate()
  for (const a of studyMotion) a.cancel()
  studyMotion = []
}
async function finish(uci, reveal) {
  if (done || viewing || !cur) return
  const q = cur,
    m = choice(Chess, q, uci)
  done = true
  sel = null
  marked = []
  draw()
  $('board').dataset.tone = 'reference'
  $('coach').dataset.tone = 'reference'
  feedback(
    reveal ? tr('看看这一步', 'Look at this move') : tr('走对了', 'Correct'),
    uci === q.answer ? lesson(Chess, q).answer : tr('对方的王无路可逃了！', 'Checkmate!'),
    'good',
  )
  if (!assisted) record(!reveal)
  show('hint', false)
  show('answer', false)
  show('next', true)
  studyMotion = glide(m, false)
  try {
    await Promise.all(studyMotion.map((a) => a.finished))
  } catch {
    return
  }
  if (viewing || cur !== q || !done) return
  studyMotion = []
  game = new Chess(m.after)
  marked = [m.from, m.to]
  draw()
  shatter(m, Chess)
  if (!reveal) playSound('correct', m.san.endsWith('#') ? .65 : .16)
  const guard = lesson(Chess, q).guard
  if (guard && uci === q.answer) point(guard)
  $('board')
    .querySelector('[data-cell="' + m.to + '"]')
    .classList.add('arrived')
}
function pick(sq) {
  if (viewing || done || !cur) return
  if (game.get(sq)?.color === cur.side) {
    sel = sel === sq ? null : sq
    draw()
    return
  }
  if (!sel) return
  let valid = game.moves({ square: sel, verbose: true }).filter((m) => m.to === sq)
  if (!valid.length) {
    playSound('retry')
    feedback(
      tr('这一步不符合棋规', 'Illegal move'),
      tr('可走的位置已用圆点或圆圈标出。', 'Dots and rings mark legal destinations.'),
    )
    return
  }
  if (valid.length > 1) {
    const c = en
      ? { q: 'q', r: 'r', b: 'b', n: 'n' }[
          prompt('Promote to queen (q), rook (r), bishop (b) or knight (n)?', 'q')?.toLowerCase()
        ]
      : { 后: 'q', 车: 'r', 象: 'b', 马: 'n' }[prompt('兵走到底了，想换成后、车、象还是马？', '后')]
    valid = valid.filter((m) => m.promotion === c)
    if (!valid.length) return
  }
  const move = valid[0],
    uci = coords(move)
  if (uci === cur.answer || move.san.endsWith('#')) return finish(uci, false)
  playSound('retry')
  if (!assisted) record(false)
  assisted = true
  feedback(
    tr('再试一次', 'Try again'),
    uci === cur.played
      ? tr('这和原对局的走法一样。试着换个思路。', 'That was your original move. Look for an alternative.')
      : tr('这步可以走。再找找看，还有别的办法吗？', 'That move is legal. Can you find another option?'),
    'bad',
  )
  sel = null
  draw()
}
function reset() {
  if (!cur) return
  cancelStudy()
  $('board').dataset.tone = 'actual'
  $('coach').dataset.tone = 'actual'
  game = new Chess(cur.fen)
  done = false
  assisted = false
  sel = null
  marked = []
  txt('turn', cur.side === 'w' ? tr('你走白棋', 'White to move') : tr('你走黑棋', 'Black to move'))
  $('turn').className = cur.side
  txt('sequence', tr('第 ', 'Puzzle ') + (list.indexOf(cur) + 1) + ' / ' + list.length + tr(' 题', ''))
  feedback(
    cur.band ? band(cur.band) + ' · ' + questionTitle(cur) : themeText(cur.theme || cur.title),
    lesson(Chess, cur).tip,
  )
  show('hint', true)
  show('answer', true)
  show('next', false)
  draw()
  renderList()
}
function openQ(q) {
  cancelStudy()
  $('queue').open = false
  show('again', !!q)
  for (const id of ['solo', 'seeGame']) show(id, !!q)
  cur = q
  black = q?.side === 'b'
  for (const id of ['solo', 'seeGame']) show(id, !!sourceOf(cur))
  if (q) {
    reset()
    return
  }
  $('board').replaceChildren(make('strong', tr('暂无练习题', 'No puzzles here yet')))
  for (const id of ['turn', 'origin', 'sequence', 'progress']) txt(id, '')
  for (const id of ['hint', 'answer', 'next']) show(id, false)
  feedback(
    tr('可以先练示例题', 'Try the examples'),
    tr(
      '在「我的总结」同步棋局后，引擎会筛选练习题。',
      'Sync from Review or import a PGN to generate puzzles.',
    ),
  )
  renderList()
}
function group(kind) {
  $('group').value = kind
  list = kind === 'demo' ? samples : kind === 'due' ? own.filter(due) : own
  openQ(list[0])
}
function renderList() {
  const box = $('items')
  box.replaceChildren()
  txt(
    'progress',
    list.length
      ? list.filter((q) => log[q.id]?.streak).length + tr(' 题已独立答对', ' solved without help')
      : '',
  )
  for (const [i, q] of list.entries()) {
    const b = make('button', '')
    b.className = q === cur ? 'current' : ''
    const state = log[q.id],
      symbol = state?.streak ? '✓' : state ? '↺' : String(i + 1)
    b.append(
      make('span', symbol),
      make(
        'b',
        q.band
          ? (en
              ? (q.idx === '导入' ? 'PGN' : 'Game ' + q.idx) + ' · Move ' + q.num
              : '第 ' + q.idx + ' 局 · ' + q.num + ' 回合') +
              ' · ' +
              questionTitle(q)
          : themeText(q.theme || q.title),
      ),
      make(
        'small',
        state?.streak
          ? tr('已答对', 'Solved')
          : state
            ? tr('待巩固', 'Review')
            : q.side === 'w'
              ? tr('白方', 'White')
              : tr('黑方', 'Black'),
      ),
    )
    b.onclick = () => openQ(q)
    box.append(b)
  }
  const themes = {}
  for (const q of own) themes[q.theme] = (themes[q.theme] || 0) + 1
  if (en) {
    txt(
      'summary',
      own.length
        ? 'Personal set · ' +
            Object.entries(themes)
              .map(([t, n]) => themeText(t) + ' × ' + n)
              .join(', ') +
            '. Solve without hints to review after 1, 3, 7 and 14 days.'
        : 'Sync a game or import a PGN to practice your own positions.',
    )
  } else {
    txt(
      'summary',
      own.length
        ? '个人题库 · ' +
            Object.entries(themes)
              .map(([t, n]) => themeText(t) + ' ' + n + ' 题')
              .join('，') +
            '。独立答对后间隔 1、3、7、14 天复习。'
        : '在「我的总结」里同步棋局后，这里会出现你的个人练习题。',
    )
  }
}
on('hint', () => {
  if (!cur || done) return
  if (!assisted) record(false)
  assisted = true
  sel = null
  draw()
  point(cur.answer.slice(0, 2))
  feedback(tr('给你一个提示', 'Hint'), lesson(Chess, cur).hint)
})
on('answer', () => finish(cur.answer, true))
on('again', reset)
on('next', () => {
  if ($('group').value === 'due') group('due')
  else openQ(list[(list.indexOf(cur) + 1) % list.length])
})
$('group').onchange = () => group($('group').value)
function tab(history) {
  usePlayback(false)
  $('watch').classList.remove('on')
  show('cloud', false)
  $('review').classList.remove('on')
  show('study', !history)
  show('records', history)
  $('history').classList.toggle('on', history)
  $('practice').classList.toggle('on', !history)
  if (!history) return
  const row = get('results', ''),
    box = $('overview')
  box.replaceChildren()
  if (!row) {
    box.append(make('p', '还没有战绩，先录入一组对战记录。'))
    return
  }
  const counts = ['赢', '输', '和'].map((c) => row.split(c).length - 1)
  box.append(make('h2', row.length + ' 局　' + counts[0] + ' 胜　' + counts[1] + ' 负　' + counts[2] + ' 和'))
  const strip = make('div', '')
  strip.className = 'strip'
  Array.from(row).forEach((v, i) => {
    const s = make('span', v)
    s.className = 'res' + v
    s.title = '列表第 ' + (i + 1) + ' 局'
    strip.append(s)
  })
  box.append(
    strip,
    make(
      'p',
      '胜率 ' + ((100 * counts[0]) / row.length).toFixed(1) + '%　·　按录入顺序排列，仅统计选中的记录。',
    ),
  )
}
on('practice', () => tab(false))
on('history', () => tab(true))
on('goStudy', () => tab(false))
let stats = false
function count() {
  const s = readResults($('results').value)
  txt('count', '识别到 ' + s.length + ' 局')
  $('save').disabled = !s.length || s.length > 500
}
function modal(isStats, rows = '') {
  player.stop()
  stats = isStats
  txt('modalTitle', stats ? '录入战绩' : tr('导入棋谱', 'Import PGN'))
  txt('status', '')
  for (const id of ['sideLine', 'pgnPanel', 'testPgn']) show(id, !stats)
  show('resultsPanel', stats)
  $('results').value = rows
  $('pgn').value = ''
  $('pgnFile').value = ''
  txt('save', stats ? '保存战绩' : tr('分析棋谱', 'Analyze'))
  $('save').disabled = false
  if (stats) count()
  $('modal').showModal()
}
on('edit', () => modal(true, get('results', '')))
on('add', () => modal(false))
on('close', () => $('modal').close())
$('modal').onclose = () => controller?.abort()
$('results').oninput = count
const testLine = '1. f3 e5 2. g4 Qh4# 0-1'
on('testPgn', () => {
  $('pgn').value = testLine
  $('side').value = 'w'
  txt('status', tr('自编测试局。生成的题只放在示例题中。', 'Example game. Puzzles go into Examples.'))
})
$('pgnFile').onchange = async (e) => {
  const f = e.target.files[0]
  if (!f) return
  if (f.size > 100000) {
    txt('status', tr('请选择小于 100 KB 的单局文件。', 'Choose one game under 100 KB.'))
    return
  }
  $('pgn').value = await f.text()
  txt('status', '')
}
on('save', async () => {
  if (stats) {
    save('results', readResults($('results').value))
    tab(true)
    $('modal').close()
    return
  }
  const ctl = new AbortController()
  controller = ctl
  try {
    $('save').disabled = true
    const pgn = $('pgn').value.trim(),
      test = pgn === testLine
    const moves = parsePgn(pgn),
      side = $('side').value,
      end = new Chess(moves.at(-1).after)
    if (moves[0].before !== new Chess().fen()) throw Error('本版支持从标准初始局面开始的完整棋谱。')
    const g = {
      key: 'pgn',
      idx: 1,
      side,
      moves: moves.map(coords),
      result: end.isCheckmate() ? (end.turn() === side ? '输' : '赢') : '和',
    }
    const past = (batch?.games || [])
      .filter((x) => x.raw12 && x.moves.join() !== g.moves.join())
      .map((x) => ({ ...x }))
    await analyze(
      [...past, g],
      (s) => txt('status', s),
      ctl.signal,
      () => {},
    )
    const result = g.errors.map((q) => ({
      ...q,
      source: tr('导入棋谱', 'Import PGN'),
      idx: '导入',
      id: q.id.slice(4),
    }))

    if (ctl.signal.aborted) return
    if (!result.length) {
      txt(
        'status',
        tr(
          '本次未找到满足筛选条件的明显失误，不代表没有问题。',
          'No moves met the practice threshold. Other improvements may still be possible.',
        ),
      )
      return
    }
    if (test) {
      for (const q of result) {
        q.id = 'test.' + q.id
        q.source = '测试棋谱'
      }
      const unique = result.filter((q) => !samples.some((v) => v.id === q.id))
      samples.unshift(...unique)
      group('demo')
      openQ(samples.find((q) => q.id === result[0].id))
    } else {
      const next = [...result, ...own.filter((q) => !result.some((v) => v.id === q.id))]
      save('own', next)
      own = next
      group('own')
    }
    tab(false)
    $('modal').close()
  } catch (e) {
    if (!ctl.signal.aborted) txt('status', e.message)
  } finally {
    if (controller === ctl) {
      $('save').disabled = false
      controller = null
    }
  }
})
function selectedResults() {
  if (location.hash.startsWith('#results=')) {
    const row = new URLSearchParams(location.hash.slice(1)).get('results')
    history.replaceState(null, '', location.pathname + '?site=' + site)
    tab(true)
    modal(true, readResults(row))
  }
}
window.addEventListener('storage', (e) => {
  if (e.key === storageKey('results') && !$('records').hidden) tab(true)
})

import { replay, tally, collect, analyze } from './sync.mjs'
let batch = get('archive', null),
  running = null
const dashboard = () => {
  usePlayback(false)
  $('watch').classList.remove('on')
  show('study', false)
  show('records', false)
  show('cloud', true)
  $('review').classList.add('on')
  $('practice').classList.remove('on')
  renderReport()
}
function latestGame(games) {
  const host = $('verifiedLatest'),
    g = games[0]
  host.replaceChildren()
  host.hidden = !g
  if (!g) return
  const b = replay(g),
    moves = b.history({ verbose: true }),
    last = moves.at(-1),
    facts = make('div', '')
  const intro = gameName(g, games)
  const end = b.isCheckmate()
    ? tellMove(last, g.side)
    : b.isStalemate()
      ? tr('终局为逼和。', 'Stalemate.')
      : tr(
          '胜负来自对局详情，棋盘上未出现将杀或逼和。',
          'Result from the match record. No mate or stalemate on the board.',
        )
  facts.append(
    make('strong', intro),
    make('small', end + tr('　列表按从新到旧排列。', ' Newest games first.')),
  )
  const buttons = make('div', '')
  buttons.id = 'verifiedActions'
  for (const [label, action] of [
    [tr('看最新一局', 'Watch latest game'), 'whole'],
    [
      b.isCheckmate() ? tr('看最后的将杀', 'Watch checkmate') : tr('看结尾', 'Watch ending'),
      { range: true, start: Math.max(0, moves.length - 3), stop: moves.length },
    ],
  ]) {
    const button = make('button', label)
    button.onclick = () => player.visit(g, null, action)
    buttons.append(button)
  }
  host.append(facts, buttons)
}

let chosenKey = null
function selectGame(g) {
  chosenKey = g?.key || null
}
function selectedGame() {
  return batch?.games?.find((g) => g.key === chosenKey) || batch?.games?.[0]
}
function renderReport() {
  const box = $('report'),
    archive = $('archive')
  box.replaceChildren()
  archive.hidden = true
  const games = batch?.games || [],
    analyzed = games.filter((g) => g.model === 'level-1')
  latestGame(games)
  show('resume', !running && (!!get('levelProgress', null) || analyzed.length < games.length))
  show('cancel', !!running)
  show(
    'goBook',
    analyzed.some((g) => g.errors.length),
  )
  $('watch').disabled = !games.length
  if (!batch) return
  if (!games.length || analyzed.length < games.length)
    box.append(
      make(
        'p',
        en
          ? 'Analyzed ' + analyzed.length + ' / ' + games.length
          : '共 ' + games.length + ' 局，已分析 ' + analyzed.length + ' 局',
      ),
    )
  if (batch.skips.length)
    box.append(
      make(
        'p',
        en
          ? 'Skipped games · ' + batch.skips.map(([i, t]) => i + ' ' + statusMessage(t)).join(', ')
          : '未纳入　' + batch.skips.map(([i, t]) => '第 ' + i + ' 局 ' + t).join('，'),
      ),
    )
  if (!games.length) return
  archive.hidden = false
  const entries = candidates
  let ready = false
  const prepare = () => {
    if (ready) return
    ready = true
    journal({
      host: $('journal'),
      games,
      entries,
      replay,
      Chess,
      coords,
      visit: player.visit,
      selectGame,
      focus: selectedGame()?.idx,
    })
  }
  overview({ games, entries, replay, Chess, coords, piece, prepare, visit: player.visit })
}
let reportChanged = false
function checkpoint() {
  if (batch.games.some((g) => !g.raw12 || g.model !== 'level-1')) {
    save('levelProgress', batch)
    return
  }
  save('archive', batch)
  localStorage.removeItem(storageKey('levelProgress'))
  const imported = own.filter((q) => !q.source.startsWith('实战 · '))
  const next = [...batch.games.flatMap((g) => candidates(g)), ...imported]
  save('own', next)
  own = next
  reportChanged = true
}
const tell = (t) => {
  txt('message', statusMessage(t))
  document.title = tr('棋回 · ', 'QiHui · ') + statusMessage(t).slice(0, 100)
}
$('site').value = site
$('site').onchange = () => {
  const next = $('site').value
  if (running || !Object.hasOwn(sites.urls, next) || next === site) return
  localStorage.setItem('qh.site', next)
  location.replace('index.html?site=' + next)
}
$('historyLink').href = sites.urls[site]
show('globalOpt', international)
txt(
  'globalWarning',
  tr(
    '国际站同步仍在测试。多邻国条款限制自动采集。没有明确许可时，请使用「其他棋谱」导入有权使用的 PGN。',
    'International sync is experimental. Duolingo restricts automated collection. Without permission, use Import PGN for games you have the right to analyze.',
  ),
)
txt(
  'globalConsent',
  tr('我有权同步本人在国际站已结束的对局', 'I have permission to sync my completed games on duolingo.com.'),
)
const canSync = () => !international || get('permitted', false) === true
function updateControls() {
  const allowed = canSync()
  $('allowGlobal').checked = international && allowed
  $('site').disabled = !!running
  $('allowGlobal').disabled = !!running
  $('pull').disabled = $('refreshAll').disabled = !!running || !allowed
  $('autoRefresh').disabled = !allowed
  $('autoRefresh').checked = allowed && get('auto', false) === true
}
$('allowGlobal').onchange = () => {
  if (!international || running) return
  save('permitted', $('allowGlobal').checked)
  if (!canSync()) save('auto', false)
  updateControls()
  tell(
    canSync()
      ? tr('可以手动检查国际站对局。', 'Ready to check duolingo.com.')
      : tr(
          '国际站同步已关闭，已有记录仍保存在本机。',
          'International sync is off. Your saved games remain on this device.',
        ),
  )
}
window.addEventListener('storage', (e) => {
  if (e.key === storageKey('permitted') || e.key === storageKey('auto') || e.key === null) {
    if (!canSync() && running) running.abort()
    updateControls()
  }
})
updateControls()
if ($('autoRefresh').checked)
  txt(
    'message',
    tr(
      '打开棋回时自动检查新对局。讲解由棋回在本机生成。',
      'Checks for new games when opened. Coaching is generated locally.',
    ),
  )
$('autoRefresh').onchange = () => {
  const enabled = canSync() && $('autoRefresh').checked
  if (enabled) localStorage.setItem('qh.site', site)
  save('auto', enabled)
  tell(
    enabled
      ? tr('下次打开棋回时会检查新对局。', 'QiHui will check for games next time you open it.')
      : tr('已关闭自动检查。', 'Automatic checks are off.'),
  )
}
on('refreshAll', () => pull(null, false, true))
async function pull(tabId, onlyAnalysis = false, full = false) {
  if (running || (!onlyAnalysis && !canSync())) return
  return navigator.locks.request(storageKey('refresh'), { ifAvailable: true }, async (lock) => {
    if (!lock)
      return tell(
        tr(
          '另一个棋回窗口正在同步，仍可使用现有记录。',
          'Another QiHui window is syncing. Your saved games remain available.',
        ),
      )
    await refresh(tabId, onlyAnalysis, full)
  })
}
function syncSummary(games, reused, analyzed) {
  const done = games.filter((g) => Array.isArray(g.errors)).length
  const head = games[0]
  if (en)
    return (
      games.length +
      (games.length === 1 ? ' game · Reused ' : ' games · Reused ') +
      reused +
      ' · Analyzed ' +
      analyzed +
      ' · Skipped ' +
      batch.skips.length +
      (head ? ' · Latest · ' + sideName(head.side) + ' · ' + resultName(head.result) : '')
    )
  const detail = head
    ? ' · 最新一局执' + (head.side === 'b' ? '黑' : '白') + head.result + ' ' + head.moves.length + '个半回合'
    : ''
  const skipped = batch.skips.length ? ' · 跳过' + batch.skips.length : ''
  return (
    '共' +
    games.length +
    '局 · 复用' +
    reused +
    ' · 本次分析' +
    analyzed +
    ' · 已完成' +
    done +
    skipped +
    detail +
    ' · 合计' +
    games.reduce((n, g) => n + g.moves.length, 0) +
    '个半回合'
  )
}
async function refresh(tabId, onlyAnalysis, full) {
  if (running) return
  batch = get('levelProgress', null) ?? get('archive', batch)
  own = get('own', own)
  const ctl = new AbortController()
  running = ctl
  updateControls()
  $('language').disabled = true
  show('cancel', true)
  show('resume', false)
  reportChanged = false
  try {
    if (!onlyAnalysis) {
      if (!canSync()) return
      tell(tr('正在连接 ', 'Connecting to ') + siteName + '…')
      if (!tabId) {
        const prev = get('historyTab', null)
        if (Number.isInteger(prev)) {
          try {
            const ack = await chrome.tabs.sendMessage(prev, { type: 'ready', site }, { frameId: 0 })
            if (ack?.ready && ack.site === site) tabId = prev
          } catch {}
        }
      }
      if (!tabId) {
        const t = await chrome.tabs.create({ url: sites.urls[site], active: false })
        tabId = t.id
      }
      const send = async (msg) => {
        let res
        for (let i = 0; i < 150; i++) {
          ctl.signal.throwIfAborted()
          if (!canSync()) throw Error(tr('同步已关闭。', 'Sync is off.'))
          try {
            res = await chrome.tabs.sendMessage(tabId, { ...msg, site }, { frameId: 0 })
            break
          } catch {
            if (msg.type !== 'list') break
            if (i % 10 === 9)
              tell(
                en
                  ? 'Waiting for match history…'
                  : '等待 ' + siteName + ' 对战记录页加载 · ' + Math.round((i + 1) / 2) + ' 秒',
              )
            await new Promise((r) => setTimeout(r, 500))
          }
        }
        if (!res) throw Error('无法连接对战记录，请在同一浏览器登录后重新同步。')
        if (res.error) throw Error(res.error)
        return res
      }
      save('historyTab', tabId)
      const past = new Map((batch?.games || []).map((g) => [g.key, g]))
      const update = (data) => {
        for (const g of data.games) {
          const old = past.get(g.key)
          if (
            !g.errors &&
            old?.raw12 &&
            old.result === g.result &&
            old.moves.join(' ') === g.moves.join(' ') &&
            g.side === old.side
          ) {
            g.raw12 = old.raw12
            g.skillCounts = old.skillCounts
            g.model = old.model
            g.stars = old.stars
            g.errors = old.errors?.map((q) => ({ ...q, idx: g.idx, source: '实战 · 第 ' + g.idx + ' 局' }))
          }
        }
        batch = data
      }
      const prior = batch?.games ?? []
      const result = await collect(send, tell, ctl.signal, update, full ? [] : prior)
      if (
        !get('levelProgress', null) &&
        result.downloads === 0 &&
        prior.length === result.games.length &&
        prior.every(
          (g, i) =>
            g.key === result.games[i].key &&
            g.idx === result.games[i].idx &&
            g.model === 'level-1' &&
            g.raw12,
        ) &&
        !result.skips.length
      ) {
        batch.games = prior
        reportChanged = true
        tell(tr('已是最新 · ', 'Up to date · ') + syncSummary(prior, prior.length, 0))
        return
      }
      if (!batch.games.length)
        throw Error(
          '未校验通过 ' +
            batch.skips.length +
            ' 局，' +
            [...new Set(batch.skips.map((r) => r[1]))].join('、'),
        )
      checkpoint()
      localStorage.removeItem(storageKey('pending'))
    }
    const jobs = batch.games.filter((g) => !g.raw12).length
    const reused = onlyAnalysis ? batch.games.length - jobs : batch.reused
    await analyze(
      batch.games,
      (t) => tell(en ? statusMessage(t) : t + ' · 共' + batch.games.length + '局 · 复用棋谱' + reused + '局'),
      ctl.signal,
      checkpoint,
    )
    tell(
      tr('分析结束 · ', 'Analysis complete · ') +
        syncSummary(batch.games, reused, jobs) +
        tr('。参考走法来自 Stockfish 19 Lite，深度 12。', '. Stockfish 19 Lite, depth 12.'),
    )
  } catch (e) {
    batch = get('archive', null)
    reportChanged = true
    tell(
      ctl.signal.aborted
        ? tr('已停止。已完成的分析保存在本机。', 'Stopped. Completed work is saved on this device.')
        : e.message,
    )
  } finally {
    running = null
    $('language').disabled = false
    if (reportChanged) {
      reportChanged = false
      if (!$('cloud').hidden) renderReport()
    }
    updateControls()
    show('cancel', false)
    show('resume', !!get('levelProgress', null) || !!batch?.games.some((g) => g.model !== 'level-1'))
  }
}
let newer = false
window.addEventListener('storage', (e) => {
  if (e.key !== storageKey('archive') || running || !e.newValue) return
  const incoming = JSON.parse(e.newValue)
  if (!incoming?.games?.length) return
  if ($('cloud').hidden) {
    newer = true
    $('review').textContent = tr('我的总结 · 有更新', 'Review · Updated')
    return
  }
  const wasJournal = !$('perGamePanel').hidden
  batch = incoming
  own = get('own', own)
  renderReport()
  if (wasJournal) $('gameTab').onclick()
  tell(tr('对局记录已更新 · ', 'Games updated · ') + gameName(batch.games[0], batch.games))
})
window.addEventListener('storage', (e) => {
  if (e.key === storageKey('own') && e.newValue && !running) own = JSON.parse(e.newValue)
})
on('review', () => {
  if (newer) {
    batch = get('archive', batch)
    own = get('own', own)
    newer = false
    $('review').textContent = tr('我的总结', 'Review')
  }
  dashboard()
})
on('pull', () => pull())
on('cancel', () => running?.abort())
on('resume', () => pull(null, true))
on('goBook', () => {
  tab(false)
  group('own')
})
on('practice', () => {
  tab(false)
  group(own.length ? 'own' : 'demo')
})
const player = attachPlayer({
  selectGame,
  Chess,
  replay,
  coords,
  notation,
  library: () => batch?.games || [],
  entries: candidates,
  activate: () => {
    usePlayback(true)
    show('cloud', false)
    show('records', false)
    show('study', true)
    $('watch').classList.add('on')
    $('practice').classList.remove('on')
    $('review').classList.remove('on')
    window.scrollTo(0, 0)
  },
  paint: paintPlayback,
  practice: (q) => {
    tab(false)
    group('own')
    if (!list.some((o) => o.id === q.id)) list = [q, ...list]
    else list = list.map((o) => (o.id === q.id ? q : o))
    openQ(q)
  },
})
on('seeGame', () => player.open(sourceOf(cur), null, 'whole', true))
on('solo', () => player.open(sourceOf(cur), cur, 'clips', true))
on('watch', () => player.open(selectedGame(), null, 'whole'))
group(own.length ? 'own' : 'demo')
dashboard()
selectedResults()
const uiStateKey = storageKey('session')
function changeLanguage() {
  if (running || $('modal').open) return
  const scene = {
    selected: chosenKey,
    location: viewing
      ? 'watch'
      : !$('study').hidden
        ? 'practice'
        : !$('perGamePanel').hidden
          ? 'journal'
          : 'home',
    question: cur?.id,
    group: $('group').value,
    assisted,
    done,
    play: player.snapshot(),
    speed: $('rate').value,
    compare: $('compare').checked,
    chain: $('chain').checked,
  }
  sessionStorage.setItem(uiStateKey, JSON.stringify(scene))
  localStorage.setItem('qh.lang', en ? 'zh' : 'en')
  location.reload()
}
on('language', changeLanguage)
function restoreView() {
  const raw = sessionStorage.getItem(uiStateKey)
  if (!raw) return
  sessionStorage.removeItem(uiStateKey)
  const scene = JSON.parse(raw)
  chosenKey = scene.selected
  $('rate').value = scene.speed
  $('compare').checked = scene.compare
  if (scene.location === 'journal') $('gameTab').click()
  if (scene.location === 'watch' && selectedGame()) {
    player.restore(selectedGame(), scene.play)
    $('chain').checked = scene.chain
  } else if (scene.location === 'practice') {
    tab(false)
    group(scene.group)
    const q = list.find((x) => x.id === scene.question)
    if (q) {
      openQ(q)
      assisted = scene.assisted || scene.done
    }
  }
}
restoreView()

const sourceTab = Number(new URLSearchParams(location.hash.slice(1)).get('sync'))
if (Number.isSafeInteger(sourceTab) && sourceTab > 0) {
  history.replaceState(null, '', location.pathname + '?site=' + site)
  if (canSync()) pull(sourceTab)
} else if (location.hash === '#auto') {
  history.replaceState(null, '', location.pathname + '?site=' + site)
  if ($('autoRefresh').checked) pull()
}
