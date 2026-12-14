import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { createHash, webcrypto } from 'node:crypto'
import { collect } from '../extension/sync.mjs'

// Synthetic history on both domains. No account, browser profile or network.
const source = (name) => readFileSync(new URL('../extension/' + name, import.meta.url), 'utf8')
const { qiSites: sites } = runInNewContext(source('sites.js') + '\n;globalThis', { URL, URLSearchParams })
const extensionUrl = 'chrome-extension://fixture/index.html'
const sender = { id: 'self', url: extensionUrl + '?site=global#sync=4' }
const base = '/chess/1/100/matches'
const moves = ['f2f3', 'e7e5', 'g2g4', 'd8h4']
function reader(site) {
  let receive, button
  const requests = []
  const location = new URL(sites.urls[site])
  const row = { matchId: 'demo', outcome: 'BLACK', playerColor: 'BLACK', isFinished: true }
  const game = { ...row, moveHistory: moves }
  const fixture = {
    location,
    URL,
    crypto: webcrypto,
    TextEncoder,
    AbortSignal,
    document: {
      body: {
        append(el) {
          button = el
        },
      },
      createElement: () => ({ style: {} }),
    },
    MutationObserver: class {
      observe() {}
    },
    performance: { getEntriesByType: () => [{ name: location.origin + base + '?recent=1' }] },
    chrome: {
      runtime: {
        id: 'self',
        getURL: () => extensionUrl,
        onMessage: {
          addListener: (fn) => {
            receive = fn
          },
        },
      },
    },
    fetch: async (path, options) => {
      assert.equal(options.mode, 'same-origin')
      assert.equal(options.redirect, 'error')
      assert([base + '?matchesLimit=100', base + '/demo'].includes(path))
      requests.push(path)
      return {
        ok: true,
        headers: { get: () => 'application/json' },
        json: async () => (path.includes('?') ? { matchHistory: [row] } : { match: game }),
      }
    },
  }
  runInNewContext(source('sites.js') + '\n' + source('history-reader.js'), fixture)
  const send = (msg) =>
    new Promise((resolve) => {
      if (!receive({ site, ...msg }, sender, resolve)) resolve(null)
    })
  return { send, requests, button, location, row, game }
}
test('only two HTTPS match pages are eligible, including localized UI without Chinese text', () => {
  const manifest = JSON.parse(source('manifest.json'))
  assert.deepEqual(
    manifest.content_scripts[0].matches,
    Object.values(sites.urls).map((s) => s + '*'),
  )
  assert.deepEqual(manifest.content_scripts[0].js, ['sites.js', 'history-reader.js'])
  for (const [site, url] of Object.entries(sites.urls)) {
    assert.equal(sites.identify(url + '/?x=1#test'), site)
    assert.equal(reader(site).button.hidden, false)
    for (const bad of [
      url + '/game',
      url + '-other',
      url.replace('https', 'http'),
      url.replace('www.', ''),
      url.replace('/chess', '.example.org/chess'),
    ])
      assert.equal(sites.identify(bad), null)
  }
})
test('new defaults follow browser locale and legacy China preferences survive', () => {
  const pick = (data = {}, lang = 'en-US', query = '') =>
    sites.select(query, { getItem: (k) => data[k] ?? null }, lang)
  assert.equal(pick(), 'global')
  assert.equal(pick({}, 'zh-CN'), 'cn')
  assert.equal(pick({ 'qh.lang': 'en' }), 'cn')
  assert.equal(pick({ 'qh.archive': '{}' }), 'cn')
  assert.equal(pick({ 'qh.site': 'global' }, 'zh-TW'), 'global')
  assert.equal(pick({ 'qh.site': 'cn' }, 'zh-CN', '?site=global'), 'global')
  for (const name of [
    'archive',
    'auto',
    'log',
    'own',
    'levelProgress',
    'historyTab',
    'session',
    'results',
    'refresh',
  ]) {
    assert.equal(sites.key('cn', name), 'qh.' + name)
    assert.notEqual(sites.key('global', name), sites.key('cn', name))
  }
  assert.throws(() => sites.key('invalid', 'archive'))
})
test('same account and match numbers never share cache keys, game and result are verified', async () => {
  const read = async (handler, past = []) =>
    collect(
      handler.send,
      () => {},
      new AbortController().signal,
      () => {},
      past,
    )
  const cn = reader('cn'),
    global = reader('global')
  const a = await read(cn)
  assert.equal(
    a.games[0].key,
    createHash('sha256')
      .update(base + '/demo')
      .digest('hex'),
  )
  assert.equal(await global.send({ type: 'list', site: 'cn' }), null)
  assert.equal(await global.send({ type: 'ready', site: 'cn' }), null)
  assert.equal(global.requests.length, 0)
  const b = await read(global, a.games)
  assert.equal(b.downloads, 1)
  assert.notEqual(a.games[0].key, b.games[0].key)
  assert.deepEqual(b.games[0].moves, moves)
  assert.equal(b.games[0].result, '赢')
  assert.equal(b.games[0].side, 'b')
  const c = await read(global, b.games)
  assert.equal(c.reused, 1)
  assert.equal(c.downloads, 0)
  assert.equal(global.requests.length, 3)
})
test('reader stops on changed page, unfinished games and conflicting results', async () => {
  const r = reader('global')
  await r.send({ type: 'list' })
  r.game.outcome = 'WHITE'
  assert.match((await r.send({ type: 'game', i: 0 })).error, /胜负/)
  r.row.isFinished = false
  assert.match((await r.send({ type: 'game', i: 0 })).skip, /未结束/)
  r.location.pathname = '/learn'
  assert.equal((await r.send({ type: 'ready' })).ready, false)
  assert.match((await r.send({ type: 'list' })).error, /重新打开/)
  assert.equal(r.requests.length, 2)
})
test('launcher derives site from top-level sender, never from message payload', () => {
  let click, receive
  const opened = []
  runInNewContext(source('sites.js') + '\n' + source('launch.js'), {
    URL,
    importScripts: () => {},
    chrome: {
      runtime: {
        id: 'self',
        getURL: () => extensionUrl,
        onMessage: {
          addListener: (f) => {
            receive = f
          },
        },
      },
      tabs: { create: ({ url }) => opened.push(url) },
      action: {
        onClicked: {
          addListener: (f) => {
            click = f
          },
        },
      },
    },
  })
  click()
  for (const [url, frameId] of [
    [sites.urls.global, 0],
    [sites.urls.cn, 0],
    [sites.urls.global, 1],
    [sites.urls.cn + '-other', 0],
  ])
    receive({ type: 'review', site: 'cn' }, { id: 'self', url, frameId, tab: { id: 4 } })
  assert.deepEqual(
    opened,
    ['#auto', '?site=global#sync=4', '?site=cn#sync=4'].map((x) => extensionUrl + x),
  )
})
