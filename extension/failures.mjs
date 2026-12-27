import {tr,statusMessage} from './language.mjs'
import {Unreadable,NotSaved} from './records.mjs'
export const damagedText=()=>tr('部分本机记录无法读取，原数据已保留。请先备份浏览器资料，暂勿卸载棋回。','Some local records are unreadable. Keep QiHui installed and back up your browser data first.')
export const settingsText=()=>tr('设置未保存。请检查浏览器的可用空间和存储权限，再试一次。','Settings were not saved. Check browser space and storage permissions, then try again.')
export function failureMessage(error,importing=false){
  if(error instanceof Unreadable)return damagedText()
  if(error instanceof NotSaved || error?.name==='QuotaExceededError'||error?.name==='SecurityError')
    return tr('未能保存到本机。检查可用空间和存储权限后重试，请勿卸载棋回。','Could not save locally. Check free space and storage permissions, then retry. Keep QiHui installed.')
  const s=String(error?.message||'')
  if(/超时|timed? ?out|timeout/i.test(s) && !s.includes('引擎'))
    return tr('读取对局超时，未更新。请稍后再试。','Game history timed out. No update was made. Try again later.')
  if(/Failed to fetch|NetworkError|network request failed/i.test(s))
    return tr('未能连接对战记录页。请检查网络和该页面能否打开，再重试。','Could not reach match history. Check your connection and open match history before retrying.')
  if(/多邻国返回 401|尚未登录|所选站点登录|无法连接对战记录/.test(s))
    return tr('未能读取对局。请在当前浏览器登录所选站点，打开对战记录后重试。','Could not read games. Sign in to the selected site in this browser, open match history and retry.')
  if(s.includes('多邻国返回 429'))
    return tr('站点暂时限制了请求，未更新。请稍后再试。','The site is limiting requests. No update was made. Try again later.')
  if(s.includes('多邻国返回 403'))
    return tr('站点拒绝了读取请求。请确认访问权限，暂勿重复同步。','The site denied access. Check your permission before syncing again.')
  if(/多邻国返回 5\d\d/.test(s))
    return tr('站点暂时无法提供对局。已保留原记录，请稍后再试。','The site is temporarily unavailable. Saved games were kept. Try again later.')
  if(/格式有变化|未返回棋谱数据|Unexpected token|not valid JSON|JSON\.parse|invalid json/i.test(s))
    return tr('无法识别站点返回的对局。请核对登录状态，若网页正常请检查棋回更新。','Unrecognized game data. Check sign-in. If the site works, check for a QiHui update.')
  if(/已保存的棋局|列表与详情|列表和详情|未校验通过|没有通过校验|识别到 0/.test(s))
    return tr('未取得可核对的完整棋谱，已保留原记录。请核对站点及对局是否已结束再试。','Could not verify complete scores. Saved games were kept. Check the site and that the games have ended before retrying.')
  if(/页面|记录页|列表|同步已关闭|已有任务/.test(s))
    return tr('读取已停止，原记录仍在。请确认同步设置，重新打开对战记录后再试。','Reading stopped. Saved games were kept. Check your sync settings and reopen match history before retrying.')
  if(/引擎|复盘|候选走法|走法复核/.test(s))
    return tr('本机分析未完成。请检查扩展文件是否齐全，再重试。','Local analysis did not finish. Check that the extension files are complete, then try again.')
  if(importing && /PGN|标准初始局面|单局棋谱|完整棋谱/.test(s))
    return enImport(s)
  return importing
    ?tr('导入未完成。请检查单局 PGN 和本机引擎文件后重试。','Import failed. Check the single-game PGN and local engine files, then retry.')
    :tr('检查未完成。请核对对战记录和本机扩展文件后重试。','Check incomplete. Verify match history and local extension files before retrying.')
}
function enImport(s){
  return tr(s,statusMessage(s.includes('完整棋谱')?'单局棋谱':s))
}
