import {spanish} from './spanish.mjs'
// The archive uses stable Chinese labels. Only the presentation changes with language.
const storage = globalThis.localStorage
const locale = globalThis.navigator?.language
const existing = ['archive', 'own', 'auto', 'log', 'levelProgress', 'results'].some(
  (name) => storage?.getItem('qh.' + name) != null,
)
import {choose,isRTL,tag,loadMessages} from './locale-settings.mjs'
import {translator} from './locale-text.mjs'
export const lang=choose(storage?.getItem('qh.lang'),locale,!storage||existing)
export const en=lang!=='zh'
const catalog=await loadMessages(lang)
const spanishMode=lang==='es'||lang==='es_419'
const display=spanishMode?text=>catalog[text]??spanish(text):catalog?translator(catalog,lang==='pt_PT'?'pt_BR':lang):text=>text
// Older archives can contain a possessive referring to the wrong side.
export const translate=text=>{
  if(typeof text!=='string')return text
  const corrected=text.replace(/They can move your /g,'They can move their ')
    .replace(/They can take the (\w+) with your /g,'They can take the $1 with their ')
  if(!spanishMode&&(!catalog||!catalog['The engine sees mate against you within']))
    return display(corrected.replace(/within (\d+) move\(s\)/g,(_,n)=>'in '+n+' move'+(n==='1'?'':'s')).replace(/\b1 review points\b/g,'1 review point'))
  return display(corrected)
}
export const tr = (zh,english) => en ? translate(english) : zh
export const pieceName = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' }
export const sideName = (s) => (s === 'w' ? 'White' : 'Black')
export const resultName = (r) => ({ 赢: 'Win', 输: 'Loss', 和: 'Draw', '?':'Unknown' })[r]
export const band = (s) =>
  en ? { 值得留意:'Worth a look', 收尾机会: 'Faster finish', 失误: 'Mistake', 明显失误: 'Blunder' }[s] || 'Practice' : s
export const kindName = (k) =>
  en
    ? {
        一步将杀: 'Mate in one',
        应对将军: 'Escaping check',
        吃子选择: 'Captures',
        主动将军: 'Giving check',
        开局调动: 'Development',
        攻守调动: 'Maneuvering',
      }[k] || 'Position'
    : k

const labels = {
  关闭: 'Close',
  '棋回 · 我的关键回合': 'QiHui · Key moments',
  错题本: 'Practice',
  我的总结: 'Review',
  看回放: 'Replay',
  对战记录: 'Results',
  其他棋谱: 'Import PGN',
  检查新对局: 'Check for games',
  打开棋回时检查新对局: 'Check for games when I open QiHui',
  重新核对全部棋谱: 'Recheck all games',
  继续上次分析: 'Resume analysis',
  停止: 'Stop',
  练习我的错题: 'Practice my mistakes',
  总结范围: 'Review type',
  全局总结: 'Patterns',
  逐局总结: 'By game',
  选择对局: 'Select game',
  播放范围: 'Replay mode',
  错题片段: 'Key clips',
  整局: 'Full game',
  选题: 'Set',
  我的错题: 'My positions',
  到期复习: 'Due now',
  示例题: 'Examples',
  棋盘: 'Board',
  上一处错题: 'Previous clip',
  下一处错题: 'Next clip',
  '本局错题，选择编号开始回放': 'Select a clip number',
  分别演示这一处的走法: 'Compare lines',
  连播我的走法和对方回应: 'Play my move and the reply',
  实战回放: 'Played line',
  建议走法: 'Suggested move',
  跳到下一个亮点: 'Next highlight',
  '按走棋顺序排列的关键步，点击看这一步': 'Jump to a key move',
  跳到下一次错题: 'Next practice position',
  回放进度: 'Move timeline',
  上一步: 'Previous',
  下一步: 'Next',
  播放: 'Play',
  速度: 'Speed',
  慢速: 'Slow',
  常速: 'Normal',
  快速: 'Fast',
  很快: 'Faster',
  我来试试: 'Try it',
  回看错题: 'Replay clip',
  '✓ 建议走法': '✓ Suggested move',
  播放设置: 'Playback settings',
  选择错题片段: 'Choose a clip',
  实战后接着看建议: 'Show the suggested move after the reply',
  连播本局错题: 'Play all clips',
  回到开头: 'Restart',
  跳到最后: 'Go to end',
  重来: 'Retry',
  给点提示: 'Hint',
  看答案: 'Show answer',
  下一题: 'Next puzzle',
  只播这次错题: 'Replay this clip',
  回看整局: 'Replay game',
  换一道题: 'Choose another position',
  '棋回精选和建议来自本机分析。对局从新到旧排列，最上面是最新一局。':
    'Highlights and suggestions are generated locally. Newest games appear first.',
  录入战绩: 'Add results',
  '打开错题本　→': 'Practice →',
  导入棋谱: 'Import PGN',
  '粘贴走法，例如 1. e4 e5 2. Nf3 Nc6': 'Paste moves, e.g. 1. e4 e5 2. Nf3 Nc6',
  我执: 'My side',
  白棋: 'White',
  黑棋: 'Black',
  填入测试棋谱: 'Use an example',
  分析棋谱: 'Analyze game',
  '棋回 · 棋谱和练习保存在此浏览器 · 独立开发，与多邻国无关联':
    'QiHui · Stored in this browser · Independent project, unaffiliated with Duolingo',
  '选择一局标准 PGN 棋谱。Stockfish 19 Lite 在本机搜索 12 层，为你生成练习题。建议可能有遗漏。':
    'Use a single standard PGN. Stockfish 19 Lite searches to depth 12 on this device. It can miss good alternatives.',
  '怎样使用棋回？': 'How do I use QiHui?',
  第一次使用: 'Getting started',
  先试一道题: 'Try a puzzle',
  '在「练习」选择「示例题」。先点棋子，再点目标格。卡住时点「提示」。':
    'Open Practice and choose Examples. Select a piece and then its destination. Use Hint if you get stuck.',
  导入或同步: 'Import or sync',
  '「其他棋谱」可把自己的 PGN 转成练习题。要复盘多邻国对局，请在同一浏览器登录所选站点，再点「检查新对局」。':
    'Import PGN turns a game into exercises. To review Duolingo games, sign in to the selected site in this browser and select Check for games.',
  看一段实战: 'Watch a clip',
  '同步后打开「我的总结 → 逐局复盘」。点小棋盘回看实战。看到「建议走法」时，点它就能从同一局面看另一种走法。':
    'After syncing, open Review → By game. Click a board to replay a move. Select Suggestion where available to compare another line from the same position.',
  '只在你有权访问并且平台允许时同步本人已结束的对局。手动检查或开启自动检查会连接所选站点，最多读取最近 100 局。':
    'Sync only your own completed games where permitted. Manual and automatic checks contact the selected site and read up to 100 recent games.',
  '自动检查默认关闭。分析在本机完成，讲解由棋回生成。':
    'Automatic checks are off by default. QiHui analyzes and explains games locally.',
  对局来源: 'Game source',
  '中国站 · duolingo.cn': 'China · duolingo.cn',
  '国际站 · duolingo.com': 'International · duolingo.com',
  '打开对战记录 ↗': 'Open match history ↗',
  '服务条款 ↗': 'Terms ↗',
  选择语言: 'Language',
  中文: '中文',
}
export function localizePage() {
  const button = document.getElementById('language')
  button.textContent = (({zh:'中文',zh_TW:'繁中',pt_BR:'PT',ja:'日本語',ko:'한국어'})[lang]||lang.replace('_','-').toUpperCase())+' ▾'
  button.setAttribute('aria-label', tr('切换语言','Language'))
  document.documentElement.lang = tag(lang)
  document.documentElement.dir=isRTL(lang)?'rtl':'ltr'
  const word = document.getElementById('wordmark')
  word.hidden = !en
  document.getElementById('zhBrand').hidden = en
  if (!en) return
  const replace = (text) => text.replace(text.trim(), translate(labels[text.trim()] ?? text.trim()))
  const walker = document.createTreeWalker(document, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) {
    const node = walker.currentNode
    if (Object.hasOwn(labels, node.nodeValue.trim())) node.nodeValue = replace(node.nodeValue)
  }
  for (const element of document.querySelectorAll('[title],[aria-label],[placeholder],[alt]')) {
    for (const key of ['title', 'aria-label', 'placeholder', 'alt']) {
      const text = element.getAttribute(key)
      if (text && labels[text]) element.setAttribute(key, replace(text))
    }
  }
}
export const statusMessage=t=>translate(statusText(t))
function statusText(t) {
  if (!en || !/[\u4e00-\u9fff]/.test(t)) return t
  const numbers = t.match(/\d+/g) || []
  if (t.includes('正在读取新棋谱')) return 'Reading game ' + numbers[0] + '…'
  if (t.startsWith('已分析 '))
    return (
      'Analyzed ' +
      numbers[0] +
      '/' +
      numbers[1] +
      ' games · Game ' +
      numbers[2] +
      ' · Move ' +
      numbers[3] +
      '/' +
      numbers[4]
    )
  if (t.includes('正在按其余对局')) return 'Reviewing your decisions against the other games…'
  if (t.includes('所选站点登录')) return 'Open match history on the selected site, sign in, and try again.'
  if (t.includes('尚未登录') || t.includes('登录'))
    return 'Sign in to the selected Duolingo site in this browser and try again.'
  if (t.includes('PGN') || t.includes('标准初始局面') || t.includes('单局棋谱'))
    return 'Use one valid PGN game from the standard starting position, up to 500 plies.'
  if (t.includes('超时')) return 'The request timed out. Please try again.'
  if (t.includes('引擎')) return 'The local chess engine could not finish. Check the installation and retry.'
  if (t.includes('未结束')) return 'Game still in progress'
  if (t.includes('没有通过校验') || t.includes('识别到 0'))
    return 'No verified completed games found. Your previous games have been kept.'
  if (t.includes('列表') || t.includes('页面') || t.includes('记录页'))
    return 'Could not verify the game list. Open the match history page again and retry.'
  return 'This game could not be verified. Check the game data and try again.'
}
