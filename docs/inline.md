# 逐局复盘里的小棋盘

每个片段都从该回合落子前的 FEN 开始。实战使用真实走法，建议走法仅使用起点及首着均吻合的本机推演。切换分支时会停止当前动画，回到相同的起点。将杀防守的分支来自 guardLeft 对合法应法的检查。所有内容在本机生成。

界面参考了 [Lichess 团队的 PGN Viewer](https://github.com/lichess-org/pgn-viewer) 和 [ChessPonder 复盘](https://www.chessponder.com/review.php)。本项目独立编写展示逻辑，没有引入这两款产品的程序或素材。棋子使用棋回原有的 art.mjs，动画采用 [MDN 介绍的 Element.animate](https://developer.mozilla.org/en-US/docs/Web/API/Element/animate)。复用 Jeff Hlywa 等维护的 [chess.js 1.4.0](https://github.com/jhlywa/chess.js/tree/v1.4.0) 验证落子，BSD-2-Clause 许可见 extension/vendor/chess-LICENSE.txt。

执行 node --test 可检查视角、易位、推演起点和结束位置。
