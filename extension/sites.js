// Shared by the isolated content script, the service worker and the extension page.
// Match exact HTTPS origins. Never infer the account from a user ID or a translated heading.
;(() => {
  const urls = Object.freeze({
    cn: 'https://www.duolingo.cn/chess-matches',
    global: 'https://www.duolingo.com/chess-matches',
  })
  const valid = (site) => Object.hasOwn(urls, site)
  function identify(href) {
    try {
      const url = new URL(href)
      if (url.username || url.password) return null
      const path = url.origin + url.pathname.replace(/\/$/, '')
      return Object.keys(urls).find((key) => urls[key] === path) ?? null
    } catch {
      return null
    }
  }
  function select(search, storage, locale) {
    const requested = new URLSearchParams(search).get('site')
    const last = storage.getItem('qh.site')
    if (requested==='pgn'||valid(requested)) return requested
    if (last==='pgn'||valid(last)) return last
    // Existing users always keep the old archive, including in English-language Chrome.
    const existing = ['archive', 'auto', 'historyTab', 'own', 'log', 'levelProgress', 'results', 'lang'].some(
      (key) => storage.getItem('qh.' + key) !== null,
    )
    return existing || !locale || /^zh\b/i.test(locale) ? 'cn' : 'global'
  }
  function key(site, name) {
    if (!valid(site)) throw Error('Unknown site')
    return (site === 'cn' ? 'qh.' : 'qh.global.') + name
  }
  globalThis.qiSites = Object.freeze({ urls, identify, select, key })
})()
