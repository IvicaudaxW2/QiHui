// Google Chrome Web Store, User Data FAQ §10, in-product disclosure and consent.
// https://developer.chrome.com/docs/webstore/program-policies/user-data-faq
// Data scope follows history-reader.js. Consent applies per site, not per login.
const notices={
 zh:{
  lang:'zh-CN',
  heading:host=>'检查时，棋回会连接 '+host+'，读取当前登录账号最近的对局记录，最多 100 条。',
  use:'棋回读取账号和对局编号，生成摘要来区分棋库、排除重复。已结束对局的执棋颜色、走法和结果用于复盘和练习。棋库在本机加密保存，使用同一浏览器个人资料的人可以查看。',
  scope:'请只在平台允许时同步自己的棋局。换账号前请关闭同步。',
  global:'国际站仅用模拟数据验证。',
  consent:'我同意棋回按上述方式读取和使用我的对局数据。',
  control:'自动检查可选。取消上方的同意即可停止同步，已保存的棋局会保留。',
  privacy:'隐私政策 ↗',terms:'站点条款 ↗'
 },
 zh_TW:{
  lang:'zh-TW',
  heading:host=>'每次檢查會連線至 '+host+'，讀取目前登入帳號最近最多 100 筆對局紀錄。',
  use:'棋回讀取帳號和對局編號，產生摘要來區分棋庫、排除重複。已結束對局的執棋顏色、走法和結果用於複盤和練習。棋庫加密儲存在本機，使用同一瀏覽器設定檔的人可以查看。',
  scope:'請只在平台允許時同步自己的棋局。切換帳號前請先關閉同步。',
  global:'國際站僅以模擬資料驗證。',
  consent:'我同意棋回以上述方式讀取和使用我的對局資料。',
  control:'可另行開啟自動檢查。取消勾選上方的同意即可停止同步，已儲存的棋局會保留。',
  privacy:'隱私權政策 ↗',terms:'網站條款 ↗'
 },
 en:{
  lang:'en',
  heading:host=>'Each check contacts '+host+' for up to 100 recent games from the signed-in account.',
  use:'QiHui reads and hashes account and game IDs to separate libraries and avoid duplicates. It uses your color, moves and results from completed games for review and practice. Libraries are encrypted in this browser. Anyone using this profile can view them.',
  scope:'Sync only your own games with the site’s permission. Turn off sync before switching accounts.',
  global:'International sync was tested with simulated data only.',
  consent:'I agree to let QiHui read and use my game data as described above.',
  control:'Automatic checks are optional. Uncheck the consent box above to stop syncing. Saved games stay on this device.',
  privacy:'Privacy policy ↗',terms:'Site terms ↗'
 },
 es:{
  lang:'es',
  heading:host=>'En cada consulta, QiHui se conecta a '+host+' para leer hasta 100 partidas recientes de la cuenta que tiene la sesión abierta.',
  use:'QiHui usa huellas de los identificadores de cuenta y partida para separar las bibliotecas y evitar duplicados. Usa tu color, las jugadas y los resultados de partidas terminadas para el análisis y la práctica. Los datos se cifran en este navegador. Cualquiera que use este perfil puede verlos.',
  scope:'Sincroniza solo tus partidas con permiso del sitio. Desactiva la sincronización antes de cambiar de cuenta.',
  global:'La sincronización internacional solo se probó con datos simulados.',
  consent:'Acepto que QiHui lea y use mis datos de juego como se indica arriba.',
  control:'Las consultas automáticas son opcionales. Desmarca la casilla de consentimiento para dejar de sincronizar. Las partidas guardadas se conservan.',
  privacy:'Política de privacidad ↗',terms:'Condiciones del sitio ↗'
 }
}

export function mountSyncConsent(site,lang,doc=document){
 const byId=id=>doc.getElementById(id)
 const box=byId('globalOpt'),control=byId('syncControl')
 const offline=site!=='cn'&&site!=='global'
 box.hidden=control.hidden=true
 if(offline)return
 const notice=lang==='es_419'?notices.es:Object.hasOwn(notices,lang)?notices[lang]:notices.en
 const host=site==='cn'?'duolingo.cn':'duolingo.com'
 box.lang=control.lang=notice.lang
 byId('globalWarning').textContent=notice.heading(host)
 byId('syncUse').textContent=notice.use
 byId('syncScope').textContent=notice.scope+(site==='global'?' '+notice.global:'')
 byId('syncPrivacy').textContent=notice.privacy
 byId('terms').href='https://www.'+host+'/terms'+(site==='global'?'?wantsPlainInfo=1':'')
 byId('terms').textContent=notice.terms
 byId('globalConsent').textContent=notice.consent
 control.textContent=notice.control
 box.hidden=control.hidden=false
}
