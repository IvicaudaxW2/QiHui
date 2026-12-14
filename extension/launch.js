importScripts('sites.js')
const openBook = (suffix = '') => chrome.tabs.create({ url: chrome.runtime.getURL('index.html') + suffix })
chrome.action.onClicked.addListener(() => openBook('#auto'))
chrome.runtime.onMessage.addListener((msg, sender) => {
  const site = qiSites.identify(sender.url)
  if (
    sender.id !== chrome.runtime.id ||
    msg?.type !== 'review' ||
    sender.frameId !== 0 ||
    !Number.isInteger(sender.tab?.id) ||
    sender.tab.id <= 0 ||
    !site
  )
    return
  // Opening from a site uses that site for this tab, without switching the toolbar default.
  openBook('?site=' + site + '#sync=' + sender.tab.id)
})
