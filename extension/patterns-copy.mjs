import {isRTL} from './locale-settings.mjs'

// A row refers to a distinct game, even when it contains several positions.
// Phrases are aligned with the mistake keys in recap.mjs, never by display rank.
const topics=['loose','danger','check','trade','center','save','pressure','king','other']
const aliases={en_US:'en',en_GB:'en',en_AU:'en',es_419:'es',pt_PT:'pt_BR',zh_CN:'zh'}
const details={
  zh:{
    labels:['涉及局数','最近','此前','独立答对','例子'],
    quick:n=>'练这 '+n+' 局',
    all:n=>'全部 '+n+' 题',
    headline:(s,n,total)=>total===1?'这局里，'+s:total+' 局里有 '+n+' 局，'+s,
    names:['有棋子会被白吃','你给了对手将杀机会','你漏看了对手的将军','吃子或换子有更好的选择','你错过了抢占中心或空间的机会','有棋子需要及时保护','你还有进攻机会','王的位置值得再看一眼','有些走法值得再看一眼'],
    tips:[
      '先看哪枚棋子没人保护。对手吃了它，你能吃回来吗？',
      '先找对手能将军的地方，再看王能往哪儿躲。',
      '走之前，看看对手下一步能用什么棋子将军。',
      '先把双方吃回去的几步想完，再看谁换得划算。',
      '看看中间四格，哪匹马或哪枚兵能多管住一格？',
      '找到正被攻击的棋子。谁能过来保护它？',
      '找找对手落单的棋子。能边出子边进攻吗？',
      '看看王身边的空格。哪一格对手还管不到？',
      '先站在对手这边想一想，下一步最想走什么？'
    ]
  },
  zh_TW:{
    labels:['涉及局數','最近','先前','獨立答對','例子'],
    quick:n=>'練這 '+n+' 局',
    all:n=>'全部 '+n+' 題',
    headline:(s,n,total)=>total===1?'這局裡，'+s:total+' 局裡有 '+n+' 局，'+s,
    names:['有棋子會被白吃','你給了對手將死的機會','你漏看了對手的將軍','吃子或換子有更好的選擇','你錯過了搶占中心或空間的機會','有棋子需要及時保護','你還有進攻機會','王的位置值得再看一眼','有些走法值得再看一眼'],
    tips:[
      '先看哪枚棋子沒人保護。對手吃了它，你能吃回來嗎？',
      '先找對手能將軍的地方，再看王能往哪裡躲。',
      '下之前，看看對手下一步能用什麼棋子將軍。',
      '先想完雙方怎麼吃回去，再算算誰換得划算。',
      '看看中間四格，哪匹馬或哪個兵能多控制一格？',
      '找到正被攻擊的棋子。誰能過來保護它？',
      '找找對手落單的棋子。能一邊出子一邊進攻嗎？',
      '看看王身邊的空格。哪一格對手還沒控制？',
      '換個角度想，你是對手的話，下一步會怎麼走？'
    ]
  },
  en:{
    labels:['Games affected','Recent','Earlier','Solved unaided','Example'],
    quick:n=>'Practice '+n+(n===1?' game':' games'),
    all:n=>'All '+n+(n===1?' puzzle':' puzzles'),
    headline:(s,n,total)=>total===1?'In this game, '+s:'In '+n+' of '+total+' games, '+s,
    names:['a piece was free to take','you gave your opponent a chance to mate','you missed a possible check against you','you had a better capture or trade','you missed a chance to gain space or control the center','a piece needed protection','you had a chance to attack','your king had a better square','a move is worth another look'],
    tips:[
      'Which piece has no defender? If they take it, can you take back?',
      'Find their next check. Where could your king escape?',
      'Before you move, look for every check your opponent could give.',
      'Play out the recaptures in your head. Who comes out ahead?',
      'Which knight or pawn could cover another central square?',
      'Find the piece under attack. Who could come to its aid?',
      'Can you bring a piece into play and attack a target at the same time?',
      'Check the squares around your king. Which ones are safe?',
      'Switch sides in your head. What would you play against your move?'
    ]
  },
  es:{
    labels:['Partidas afectadas','Recientes','Anteriores','Sin ayuda','Ejemplo'],
    quick:n=>'Practicar '+n+(n===1?' partida':' partidas'),
    all:n=>n===1?'1 ejercicio':'Los '+n+' ejercicios',
    headline:(s,n,total)=>total===1?'En esta partida '+s:'En '+n+' de '+total+' partidas '+s,
    names:['una pieza se podía perder gratis','diste al rival la opción de dar mate','pasaste por alto un jaque del rival','había una captura o un cambio mejor','podías ganar espacio o controlar mejor el centro','una pieza necesitaba protección','tenías una opción de ataque','había una casilla mejor para tu rey','hay una jugada que vale la pena revisar'],
    tips:[
      'Busca una pieza sin defensa. Si te la capturan, ¿puedes recapturar?',
      'Busca el próximo jaque del rival. ¿Por dónde podría escapar tu rey?',
      'Antes de mover, ¿con qué piezas podría darte jaque el rival?',
      'Imagina las capturas hasta el final. ¿Quién sale ganando?',
      '¿Qué caballo o peón podría controlar otra casilla central?',
      'Localiza la pieza atacada. ¿Quién podría defenderla?',
      '¿Puedes desarrollar una pieza y atacar a la vez?',
      'Mira alrededor de tu rey. ¿Qué casillas son seguras?',
      'Ponte en el lugar de tu rival. ¿Cómo responderías a tu jugada?'
    ]
  },
  fr:{
    labels:['Parties concernées','Récentes','Précédentes','Sans aide','Exemple'],
    quick:n=>n===1?'Travailler 1 partie':'Travailler '+n+' parties',
    all:n=>n===1?'1 exercice':'Les '+n+' exercices',
    headline:(s,n,total)=>total===1?'Dans cette partie, '+s:'Dans '+n+(n===1?' partie sur ':' parties sur ')+total+', '+s,
    names:['une pièce était en prise sans contrepartie','le mat était possible pour l’adversaire','un échec adverse vous a échappé','une meilleure prise ou un meilleur échange était possible','vous pouviez gagner de l’espace ou contrôler le centre','une pièce avait besoin de protection','vous pouviez lancer une attaque','votre roi pouvait être mieux placé','un coup mérite un second regard'],
    tips:[
      'Quelle pièce est sans défense ? Si elle est prise, pouvez-vous reprendre ?',
      'Cherchez le prochain échec adverse. Où votre roi peut-il fuir ?',
      'Avant de jouer, repérez les pièces adverses qui pourraient faire échec.',
      'Imaginez les reprises jusqu’au bout. Qui y gagne ?',
      'Quel cavalier ou pion pourrait contrôler une case centrale de plus ?',
      'Repérez la pièce attaquée. Qui pourrait la défendre ?',
      'Pouvez-vous développer une pièce tout en attaquant ?',
      'Regardez autour de votre roi. Quelles cases sont sûres ?',
      'Changez de camp un instant. Que répondriez-vous à votre coup ?'
    ]
  },
  de:{
    labels:['Betroffene Partien','Zuletzt','Zuvor','Ohne Hilfe gelöst','Beispiel'],
    quick:n=>n+(n===1?' Partie üben':' Partien üben'),
    all:n=>n===1?'1 Aufgabe':'Alle '+n+' Aufgaben',
    headline:(s,n,total)=>(total===1?'In dieser Partie ':'In '+n+' von '+total+' Partien ')+s,
    names:['konnte dein Gegner eine Figur gratis schlagen','hatte dein Gegner eine Mattchance','hast du ein mögliches Schach übersehen','gab es einen besseren Schlagzug oder Abtausch','konntest du Raum gewinnen oder das Zentrum besser kontrollieren','brauchte eine Figur Deckung','hattest du eine Angriffschance','konnte dein König besser stehen','lohnt sich ein zweiter Blick auf einen Zug'],
    tips:[
      'Welche Figur ist ungedeckt? Kannst du zurückschlagen, wenn sie fällt?',
      'Suche das nächste Schach deines Gegners. Wohin kann dein König fliehen?',
      'Prüfe vor deinem Zug, welche gegnerischen Figuren Schach geben könnten.',
      'Spiele den Abtausch im Kopf zu Ende. Wer gewinnt Material?',
      'Welcher Springer oder Bauer könnte ein weiteres Zentrumsfeld decken?',
      'Suche die angegriffene Figur. Wer kann sie decken?',
      'Kannst du eine Figur entwickeln und gleichzeitig angreifen?',
      'Prüfe die Felder um deinen König. Welche Felder sind sicher?',
      'Wechsle in Gedanken die Seiten. Wie würdest du auf deinen Zug antworten?'
    ]
  },
  pt_BR:{
    labels:['Partidas afetadas','Recentes','Anteriores','Sem ajuda','Exemplo'],
    quick:n=>'Treinar '+n+(n===1?' partida':' partidas'),
    all:n=>n===1?'1 exercício':'Os '+n+' exercícios',
    headline:(s,n,total)=>total===1?'Nesta partida, '+s:'Em '+n+' de '+total+' partidas, '+s,
    names:['uma peça podia ser capturada de graça','o adversário teve a chance de dar mate','um xeque do adversário passou despercebido','havia uma captura ou troca melhor','era possível ganhar espaço ou controlar melhor o centro','uma peça precisava de proteção','havia uma oportunidade de ataque','o rei podia ficar mais bem colocado','um lance merece outra análise'],
    tips:[
      'Que peça está sem defesa? Se o adversário a capturar, é possível recapturar?',
      'Procure o próximo xeque do adversário. Por onde o rei pode escapar?',
      'Antes de jogar, veja que peças do adversário podem dar xeque.',
      'Imagine todas as trocas. Quem fica em vantagem?',
      'Que cavalo ou peão pode controlar mais uma casa central?',
      'Encontre a peça atacada. Quem pode defendê-la?',
      'É possível desenvolver uma peça e atacar ao mesmo tempo?',
      'Olhe em volta do rei. Que casas são seguras?',
      'Troque de lado por um instante. Como responderia a esse lance?'
    ]
  },
  ja:{
    labels:['該当する対局数','直近','それ以前','ヒントなしで正解','例'],
    quick:n=>'この'+n+'局を練習',
    all:n=>'全'+n+'問',
    headline:(s,n,total)=>(total===1?'この対局では、':total+'局中'+n+'局で、')+s,
    names:['駒をただで取られる場面がありました','相手にメイトのチャンスがありました','相手のチェックを見落としました','もっとよい駒の取り方や交換がありました','中央やスペースを確保するチャンスがありました','守りが必要な駒がありました','攻めるチャンスがありました','キングの位置を改善できました','見直したい手がありました'],
    tips:[
      '守られていない駒を探しましょう。取られたら取り返せますか？',
      '次に相手がチェックしたら、キングはどこに逃げられますか？',
      '指す前に、相手がどの駒でチェックできるか確認しましょう。',
      '駒を取り合った後、どちらが得か考えてみましょう。',
      'ナイトかポーンで中央のマスをもう一つ押さえられますか？',
      '狙われている駒を、どの駒で守れますか？',
      '駒を展開しながら、相手の駒を狙えますか？',
      'キングの周りで、安全なマスを探しましょう。',
      '相手の立場なら、今考えている手にどう応じますか？'
    ]
  },
  ko:{
    labels:['해당 대국 수','최근','이전','힌트 없이 정답','예시'],
    quick:n=>'이 '+n+'판 연습하기',
    all:n=>'전체 '+n+'문제',
    headline:(s,n,total)=>(total===1?'이번 대국에서 ':total+'판 중 '+n+'판에서 ')+s,
    names:['기물을 공짜로 잃을 수 있었어요','상대에게 체크메이트 기회를 줬어요','상대의 체크를 놓쳤어요','더 나은 잡기나 교환이 있었어요','공간을 넓히거나 중앙을 장악할 기회가 있었어요','기물을 지켜야 했어요','공격할 기회가 있었어요','킹을 더 좋은 자리에 둘 수 있었어요','다시 살펴볼 수가 있었어요'],
    tips:[
      '아무도 지키지 않는 기물을 찾아보세요. 상대가 잡으면 되잡을 수 있나요?',
      '상대가 다음 수에 체크하면 킹은 어디로 피할 수 있을까요?',
      '두기 전에 상대가 어떤 기물로 체크할 수 있는지 살펴보세요.',
      '서로 잡고 나면 어느 쪽이 이득인지 따져 보세요.',
      '나이트나 폰으로 중앙 한 칸을 더 지킬 수 있을까요?',
      '공격받는 기물을 찾아보세요. 어떤 기물이 지켜 줄 수 있을까요?',
      '기물을 전개하면서 동시에 공격할 수 있을까요?',
      '킹 주변에서 상대가 공격하지 않는 칸을 찾아보세요.',
      '상대 입장이라면 지금 생각한 수에 어떻게 대응할까요?'
    ]
  }
}

// Compact catalogs use the same local prompts as the existing board and drills.
// The caller may pass translate directly or use recap's translating text nodes.
const boardTips={
  loose:'Find the unprotected piece.',
  check:'Look for their next check. Who can help your king?',
  trade:'Before you capture, check which piece can recapture.',
  center:'Try to control the center.',
  other:'Check for threats and captures before you move.'
}
const checksByTopic=['danger','save','pressure','king']
// These four checks have no specific equivalent in the compact board catalogs.
// Keep the prompts in the same order: danger, save, pressure, king.
const checks={
  it:['Dopo lo scacco, dove può fuggire il re?','Chi può difendere il pezzo attaccato?','Puoi sviluppare un pezzo con una minaccia?','Quali case vicine al re sono sicure?'],
  nl:['Waar kan je koning heen na schaak?','Wie kan het aangevallen stuk dekken?','Kun je een stuk ontwikkelen met een dreiging?','Welke velden naast je koning zijn veilig?'],
  sv:['Vart kan kungen fly efter en schack?','Vem kan försvara den hotade pjäsen?','Kan du utveckla en pjäs med ett hot?','Vilka rutor intill kungen är säkra?'],
  da:['Hvor kan kongen flygte efter en skak?','Hvem kan dække den angrebne brik?','Kan du udvikle en brik med en trussel?','Hvilke felter ved kongen er sikre?'],
  no:['Hvor kan kongen flykte etter en sjakk?','Hvem kan dekke den angrepne brikken?','Kan du utvikle en brikke med en trussel?','Hvilke felt ved kongen er trygge?'],
  fi:['Minne kuningas pääsee pakoon shakin jälkeen?','Mikä nappula voi suojata uhattua nappulaa?','Voitko kehittää nappulan ja samalla uhata?','Mitkä ruudut kuninkaan vieressä ovat turvallisia?'],
  pl:['Dokąd król może uciec po szachu?','Kto może obronić atakowaną figurę?','Czy możesz rozwinąć figurę z groźbą?','Które pola obok króla są bezpieczne?'],
  cs:['Kam může král po šachu utéct?','Kdo může krýt napadenou figuru?','Můžeš vyvinout figuru a zároveň hrozit?','Která pole vedle krále jsou bezpečná?'],
  hu:['Sakk után hová menekülhet a király?','Ki tudja védeni a megtámadott bábut?','Tudsz úgy fejlődni, hogy közben támadsz?','Mely mezők biztonságosak a király mellett?'],
  ro:['Unde poate fugi regele după șah?','Cine poate apăra piesa atacată?','Poți dezvolta o piesă cu o amenințare?','Ce câmpuri de lângă rege sunt sigure?'],
  el:['Πού μπορεί να ξεφύγει ο βασιλιάς μετά το σαχ;','Ποιο κομμάτι μπορεί να υπερασπιστεί αυτό που απειλείται;','Μπορείς να αναπτύξεις ένα κομμάτι με απειλή;','Ποια τετράγωνα δίπλα στον βασιλιά είναι ασφαλή;'],
  ru:['Куда может уйти король после шаха?','Кто может защитить фигуру под боем?','Можно ли развить фигуру с угрозой?','Какие поля рядом с королём безопасны?'],
  uk:['Куди може відійти король після шаху?','Хто може захистити фігуру під ударом?','Чи можна розвинути фігуру із загрозою?','Які поля біля короля безпечні?'],
  tr:['Şah çekilirse şahın nereye kaçabilir?','Tehdit altındaki taşı kim koruyabilir?','Bir taşı geliştirirken tehdit yaratabilir misin?','Şahın yanındaki hangi kareler güvenli?'],
  id:['Saat diskak, ke mana raja bisa lari?','Siapa yang bisa melindungi buah yang diserang?','Bisakah kamu mengembangkan buah sambil menyerang?','Petak mana di dekat raja yang aman?'],
  ms:['Jika raja terkena syah, ke mana ia boleh lari?','Siapa boleh melindungi buah yang diserang?','Bolehkah kamu menggerakkan buah sambil menyerang?','Petak mana di sebelah raja yang selamat?'],
  vi:['Nếu bị chiếu, vua có thể chạy đi đâu?','Quân nào có thể bảo vệ quân đang bị tấn công?','Bạn có thể vừa phát triển quân vừa tấn công không?','Ô nào cạnh vua an toàn?'],
  th:['ถ้าโดนรุก คิงจะหนีไปไหนได้บ้าง?','ตัวไหนช่วยป้องกันตัวที่ถูกโจมตีได้บ้าง?','พัฒนาตัวหมากพร้อมกับโจมตีได้ไหม?','ช่องไหนข้างคิงปลอดภัยบ้าง?'],
  hi:['शह मिलने पर राजा कहाँ बच सकता है?','हमले में आए मोहरे को कौन बचा सकता है?','क्या कोई मोहरा निकालते हुए हमला कर सकते हो?','राजा के पास कौन से खाने सुरक्षित हैं?'],
  ar:['إلى أين يهرب الملك بعد الكش؟','من يستطيع حماية القطعة المهددة؟','هل يمكنك تطوير قطعة مع تهديد الخصم؟','ما المربعات الآمنة بجوار الملك؟'],
  he:['לאן המלך יכול לברוח אחרי שח?','מי יכול להגן על הכלי המותקף?','אפשר לפתח כלי וליצור איום באותו מסע?','אילו משבצות ליד המלך בטוחות?'],
  fa:['پس از کیش، شاه به کجا می‌تواند فرار کند؟','کدام مهره می‌تواند از مهرهٔ زیر حمله دفاع کند؟','می‌توانی هم‌زمان مهره‌ای را گسترش بدهی و حمله کنی؟','کدام خانه‌های کنار شاه امن هستند؟'],
  bn:['কিস্তি এলে রাজা কোথায় পালাতে পারে?','আক্রান্ত ঘুঁটিকে কে রক্ষা করতে পারে?','ঘুঁটি বের করার সঙ্গে সঙ্গে আক্রমণ করা যায় কি?','রাজার পাশের কোন ঘরগুলো নিরাপদ?'],
  fil:['Saan makakatakas ang hari kapag na-check?','Aling piyesa ang makakapagtanggol sa inaatake?','Makakapaglabas ka ba ng piyesa habang umaatake?','Aling mga kahon sa tabi ng hari ang ligtas?'],
  am:['ቼክ ሲሰጥ ንጉሡ ወዴት ሊሸሽ ይችላል?','ጥቃት የደረሰበትን የትኛው ሊከላከል ይችላል?','የትኛውን የተቃዋሚ የቼዝ ቁራጭ ማጥቃት ይቻላል?','ከንጉሡ አጠገብ የትኞቹ ቦታዎች ደህና ናቸው?'],
  bg:['Къде може да избяга царят след шах?','Кой може да защити нападнатата фигура?','Можеш ли да развиеш фигура със заплаха?','Кои полета до царя са безопасни?'],
  ca:['On pot fugir el rei després de l’escac?','Qui pot defensar la peça atacada?','Pots desenvolupar una peça i atacar alhora?','Quines caselles al costat del rei són segures?'],
  et:['Kuhu saab kuningas tule eest põgeneda?','Kes saab kaitsta rünnatud malendit?','Kas saad malendi arendamisega luua ohu?','Millised väljad kuninga kõrval on ohutud?'],
  gu:['શાહ મળે તો રાજા ક્યાં જઈ શકે?','હુમલા હેઠળના મહોરાને કોણ બચાવી શકે?','મહોરું બહાર કાઢતાં જ હુમલો કરી શકાય?','રાજાની બાજુનાં કયાં ખાનાં સુરક્ષિત છે?'],
  hr:['Kamo kralj može pobjeći nakon šaha?','Tko može braniti napadnutu figuru?','Možeš li razviti figuru uz prijetnju?','Koja su polja pokraj kralja sigurna?'],
  kn:['ಚೆಕ್ ಬಂದರೆ ರಾಜ ಎಲ್ಲಿಗೆ ತಪ್ಪಿಸಿಕೊಳ್ಳಬಹುದು?','ದಾಳಿಗೊಳಗಾದ ಕಾಯನ್ನು ಯಾರು ರಕ್ಷಿಸಬಹುದು?','ಕಾಯನ್ನು ಆಟಕ್ಕೆ ತರುತ್ತಲೇ ದಾಳಿ ಮಾಡಬಹುದೇ?','ರಾಜನ ಪಕ್ಕದ ಯಾವ ಚೌಕಗಳು ಸುರಕ್ಷಿತ?'],
  lt:['Kur karalius gali pasitraukti po šacho?','Kas gali apginti puolamą figūrą?','Ar gali išvesti figūrą kartu sukuriant grėsmę?','Kurie laukeliai šalia karaliaus saugūs?'],
  lv:['Kur karalis var atkāpties pēc šaha?','Kas var aizstāvēt apdraudēto figūru?','Vai vari attīstīt figūru un reizē uzbrukt?','Kuri lauciņi blakus karalim ir droši?'],
  ml:['ചെക്ക് വന്നാൽ രാജാവിന് എവിടേക്ക് മാറാം?','ആക്രമണം നേരിടുന്ന കരുവിനെ ആര് സംരക്ഷിക്കും?','ഒരു കരുവിനെ ഇറക്കുമ്പോൾ തന്നെ ആക്രമിക്കാമോ?','രാജാവിനടുത്തുള്ള ഏതൊക്കെ കളങ്ങൾ സുരക്ഷിതമാണ്?'],
  mr:['शह मिळाल्यावर राजा कुठे जाऊ शकतो?','हल्ला झालेल्या सोंगटीला कोण वाचवू शकते?','सोंगटी बाहेर काढतानाच हल्ला करता येईल का?','राजाजवळचे कोणते चौकोन सुरक्षित आहेत?'],
  sk:['Kam môže kráľ ujsť po šachu?','Kto môže kryť napadnutú figúrku?','Môžeš vyvinúť figúrku s hrozbou?','Ktoré polia vedľa kráľa sú bezpečné?'],
  sl:['Kam lahko kralj pobegne po šahu?','Kdo lahko brani napadeno figuro?','Lahko razviješ figuro in hkrati napadeš?','Katera polja ob kralju so varna?'],
  sr:['Куда краљ може да побегне после шаха?','Ко може да брани нападнуту фигуру?','Можеш ли да развијеш фигуру уз претњу?','Која поља поред краља су безбедна?'],
  sw:['Mfalme akishambuliwa anaweza kukimbilia wapi?','Kipi kinaweza kulinda kipande kinachoshambuliwa?','Unaweza kuingiza kipande mchezoni huku ukishambulia?','Ni miraba ipi karibu na mfalme iliyo salama?'],
  ta:['செக் வந்தால் ராஜா எங்கே தப்பிக்கலாம்?','தாக்கப்படும் காயை யாரால் பாதுகாக்க முடியும்?','காயை நகர்த்தும்போதே தாக்க முடியுமா?','ராஜாவைச் சுற்றி எந்தக் கட்டங்கள் பாதுகாப்பானவை?'],
  te:['చెక్ వస్తే రాజు ఎక్కడికి తప్పించుకోగలడు?','దాడికి గురైన పావును ఎవరు కాపాడగలరు?','పావును ముందుకు తెస్తూనే దాడి చేయగలరా?','రాజు పక్కన ఏ గడులు సురక్షితం?']
}

// Practice, all puzzles, games affected, recent, earlier, solved unaided, example.
// Use independent labels and numeric counts to avoid inflecting standalone nouns.
const compact={
  it:['Allenati','Tutti gli esercizi','Partite coinvolte','Recenti','Precedenti','Senza aiuti','Esempio'],
  nl:['Oefenen','Alle opgaven','Betrokken partijen','Recent','Eerder','Zonder hulp','Voorbeeld'],
  sv:['Öva','Alla uppgifter','Berörda partier','Senaste','Tidigare','Utan hjälp','Exempel'],
  da:['Træn','Alle opgaver','Berørte partier','Seneste','Tidligere','Uden hjælp','Eksempel'],
  no:['Øv','Alle oppgaver','Berørte partier','Siste','Tidligere','Uten hjelp','Eksempel'],
  fi:['Harjoittele','Kaikki tehtävät','Kyseiset pelit','Viimeisimmät','Aiemmat','Ilman apua','Esimerkki'],
  pl:['Ćwicz','Wszystkie zadania','Partie z tym błędem','Ostatnie','Wcześniejsze','Bez pomocy','Przykład'],
  cs:['Procvičit','Všechny úlohy','Dotčené partie','Nedávné','Dřívější','Bez nápovědy','Příklad'],
  hu:['Gyakorlás','Minden feladat','Érintett játszmák','Legutóbb','Korábban','Segítség nélkül','Példa'],
  ro:['Exersează','Toate exercițiile','Partide vizate','Recente','Anterioare','Fără ajutor','Exemplu'],
  el:['Εξάσκηση','Όλες οι ασκήσεις','Σχετικές παρτίδες','Πρόσφατες','Προηγούμενες','Χωρίς βοήθεια','Παράδειγμα'],
  ru:['Тренироваться','Все задачи','Партии с этой ошибкой','Недавние','Предыдущие','Без подсказок','Пример'],
  uk:['Тренуватися','Усі задачі','Партії з цією помилкою','Нещодавні','Попередні','Без підказок','Приклад'],
  tr:['Çalış','Tüm sorular','İlgili oyunlar','Son','Önceki','Yardımsız','Örnek'],
  id:['Berlatih','Semua soal','Partai terkait','Terbaru','Sebelumnya','Tanpa bantuan','Contoh'],
  ms:['Berlatih','Semua soalan','Permainan berkaitan','Terkini','Terdahulu','Tanpa bantuan','Contoh'],
  vi:['Luyện tập','Tất cả bài tập','Số ván gặp lỗi','Gần đây','Trước đó','Tự giải đúng','Ví dụ'],
  th:['ฝึก','โจทย์ทั้งหมด','เกมที่พบข้อผิดพลาด','ล่าสุด','ก่อนหน้า','ตอบถูกโดยไม่ใช้คำใบ้','ตัวอย่าง'],
  hi:['अभ्यास करें','सभी पहेलियाँ','संबंधित बाज़ियाँ','हाल की','पहले की','बिना मदद के सही','उदाहरण'],
  ar:['تدرّب','كل التمارين','المباريات المعنية','الأخيرة','السابقة','دون مساعدة','مثال'],
  he:['תרגול','כל התרגילים','משחקים עם הטעות','אחרונים','קודמים','ללא עזרה','דוגמה'],
  fa:['تمرین','همهٔ تمرین‌ها','بازی‌های مرتبط','اخیر','قبلی','بدون کمک','نمونه'],
  bn:['অনুশীলন','সব ধাঁধা','সংশ্লিষ্ট খেলা','সাম্প্রতিক','আগের','নিজে সঠিক সমাধান','উদাহরণ'],
  fil:['Magsanay','Lahat ng palaisipan','Mga kaugnay na laro','Kamakailan','Dati','Walang tulong','Halimbawa'],
  am:['ተለማመድ','ሁሉም ልምምዶች','ተዛማጅ ጨዋታዎች','የቅርብ ጊዜ','የቀድሞ','ያለ እገዛ','ምሳሌ'],
  bg:['Упражнение','Всички задачи','Засегнати партии','Последни','Предишни','Без помощ','Пример'],
  ca:['Practica','Tots els exercicis','Partides afectades','Recents','Anteriors','Sense ajuda','Exemple'],
  et:['Harjuta','Kõik ülesanded','Seotud partiid','Viimased','Varasemad','Ilma abita','Näide'],
  gu:['અભ્યાસ કરો','બધા કોયડા','સંબંધિત રમતો','તાજેતરની','અગાઉની','મદદ વિના સાચા ઉકેલ','ઉદાહરણ'],
  hr:['Vježbaj','Svi zadaci','Povezane partije','Nedavne','Prethodne','Bez pomoći','Primjer'],
  kn:['ಅಭ್ಯಾಸ ಮಾಡಿ','ಎಲ್ಲಾ ಒಗಟುಗಳು','ಸಂಬಂಧಿತ ಆಟಗಳು','ಇತ್ತೀಚಿನ','ಹಿಂದಿನ','ಸಹಾಯವಿಲ್ಲದೆ ಸರಿ','ಉದಾಹರಣೆ'],
  lt:['Treniruotis','Visos užduotys','Susijusios partijos','Naujausios','Ankstesnės','Be pagalbos','Pavyzdys'],
  lv:['Trenēties','Visi uzdevumi','Saistītās partijas','Jaunākās','Iepriekšējās','Bez palīdzības','Piemērs'],
  ml:['പരിശീലിക്കുക','എല്ലാ ചോദ്യങ്ങളും','ബന്ധപ്പെട്ട കളികൾ','സമീപകാലത്ത്','മുമ്പ്','സഹായമില്ലാതെ ശരി','ഉദാഹരണം'],
  mr:['सराव करा','सर्व कोडी','संबंधित डाव','अलीकडील','आधीचे','मदतीशिवाय बरोबर','उदाहरण'],
  sk:['Precvičiť','Všetky úlohy','Dotknuté partie','Nedávne','Predchádzajúce','Bez pomoci','Príklad'],
  sl:['Vadi','Vse naloge','Povezane partije','Nedavne','Prejšnje','Brez pomoči','Primer'],
  sr:['Вежбај','Сви задаци','Повезане партије','Недавне','Претходне','Без помоћи','Пример'],
  sw:['Fanya mazoezi','Mazoezi yote','Michezo husika','Ya hivi karibuni','Ya awali','Bila msaada','Mfano'],
  ta:['பயிற்சி செய்','எல்லாப் புதிர்களும்','தொடர்புடைய ஆட்டங்கள்','சமீபத்தியவை','முந்தையவை','உதவியின்றிச் சரி','எடுத்துக்காட்டு'],
  te:['సాధన చేయండి','అన్ని పజిళ్లు','సంబంధిత ఆటలు','ఇటీవలి','గత','సహాయం లేకుండా సరైనవి','ఉదాహరణ']
}

// The link shows the whole backlog and the size of this one optional round.
// Each language controls the order of the total (%) and the action.
const threeDue={
  zh:'% 题到期 · 先复习 3 题',zh_TW:'% 題到期 · 先複習 3 題',en:'% due · Review 3',
  es:'% pendientes · Repasar 3',fr:'% à revoir · En faire 3',de:'% fällig · 3 wiederholen',
  pt_BR:'% pendentes · Revisar 3',pt_PT:'% pendentes · Rever 3',
  ja:'復習 % 問のうち 3 問に挑戦',ko:'복습할 %문제 중 3문제 풀기',
  it:'% da ripassare · Ripassane 3',nl:'% te gaan · Herhaal er 3',
  sv:'% kvar · Repetera 3',da:'% tilbage · Repetér 3',no:'% igjen · Repeter 3',
  fi:'% jäljellä · Kertaa 3',pl:'Do powtórki % · Powtórz 3',cs:'K opakování % · Zopakovat 3',
  hu:'% vár ismétlésre · 3 gyakorlása',ro:'% de recapitulat · Repetă 3',
  el:'% για επανάληψη · Λύσε 3',ru:'К повторению % · Повторить 3',
  uk:'До повторення % · Повторити 3',tr:'% soru bekliyor · 3 soru çöz',
  id:'% tersisa · Ulangi 3',ms:'% lagi · Ulang kaji 3',vi:'Còn % bài · Ôn 3 bài',
  th:'รอทบทวน % ข้อ · ทำ 3 ข้อ',hi:'% बाकी हैं · 3 दोहराएँ',
  ar:'% للمراجعة · راجع 3',he:'% לחזרה · לתרגל 3',fa:'% برای مرور · مرور 3 مورد',
  bn:'% বাকি · 3টি অনুশীলন করুন',fil:'% ang natitira · Balikan ang 3',
  am:'% ቀርተዋል · 3 ይከልሱ',bg:'% за преговор · Преговори 3',
  ca:'% pendents · Repassa’n 3',et:'% ootel · Korda 3',
  gu:'% બાકી · 3નો અભ્યાસ કરો',hr:'Za ponavljanje % · Ponovi 3',
  kn:'% ಬಾಕಿ · 3 ಅಭ್ಯಾಸ ಮಾಡಿ',lt:'Pakartoti liko % · Kartoti 3',
  lv:'Atlikuši % · Atkārtot 3',ml:'% ബാക്കി · 3 എണ്ണം പരിശീലിക്കുക',
  mr:'% बाकी · 3 सोडवा',sk:'Na opakovanie % · Zopakovať 3',
  sl:'Za ponovitev % · Ponovi 3',sr:'За понављање % · Понови 3',
  sw:'Zimebaki % · Rudia 3',ta:'மீதம் % · 3 பயிற்சி செய்யுங்கள்',
  te:'ఇంకా % ఉన్నాయి · 3 సాధన చేయండి'
}

export function patternCopy(locale,translate=s=>s){
  const id=Object.hasOwn(aliases,locale)?aliases[locale]:locale
  const batchLabel=Object.hasOwn(threeDue,locale)?threeDue[locale]:Object.hasOwn(threeDue,id)?threeDue[id]:threeDue.en
  const brief=Object.hasOwn(compact,id)?compact[id]:null
  const rich=Object.hasOwn(details,id)?details[id]:details.en
  const [spread,recent,previous,solved,example]=brief?brief.slice(2):rich.labels
  const number=s=>isRTL(id)?'\u2066'+s+'\u2069':s
  return {
    dueBatch:n=>batchLabel.replace('3',number('3')).replace('%',number(String(n))),
    headline(topic,n,total,label){
      const index=topics.indexOf(topic)
      if(!brief&&index!==-1&&n>0)return rich.headline(rich.names[index],n,total)
      const title=label||rich.names.at(-1)
      if(total===1&&n===1)return title
      return title+' · '+number(n+' / '+total)
    },
    tip(topic){
      if(!brief)return rich.tips.at(topics.indexOf(topic))
      const check=checksByTopic.indexOf(topic)
      if(check>=0)return checks[id][check]
      return translate(Object.hasOwn(boardTips,topic)?boardTips[topic]:boardTips.other)
    },
    quick:brief?n=>brief[0]+' · '+number(n):rich.quick,
    all:brief?n=>brief[1]+' · '+number(n):rich.all,
    spread,recent,previous,solved,example
  }
}
