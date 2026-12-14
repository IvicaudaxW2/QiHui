const openBook = (suffix = '') => chrome.tabs.create({ url: chrome.runtime.getURL('index.html') + suffix })
chrome.action.onClicked.addListener(() => openBook('#auto'))
chrome.runtime.onMessage.addListener((msg, sender) => {
  if (
    sender.id === chrome.runtime.id &&
    msg?.type === 'review' &&
    sender.frameId === 0 &&
    sender.tab?.id &&
    /^https:\/\/www\.duolingo\.cn\/chess-matches(?:[/?#]|$)/.test(sender.url)
  )
    openBook('#sync=' + sender.tab.id)
})
