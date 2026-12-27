# 棋回 · 落子动效预览

## 易位统计

在 `extension/judge.mjs` 中，逐回合检查己方的合法走法、实战走法和引擎首选。每局只保存三个布尔值。只要某个回合允许易位，就计入 `available`。实战易位计入 `castled`。某个回合首选易位但玩家走了别的棋，记入 `castlePick`。一局内多次出现同一信号只记一次。

`extension/recap.mjs` 中的 `castlingReport` 将有机会的对局分为已易位和未易位，再从未易位中筛选引擎曾首选易位的对局。这样，先走别的棋、后来又易位的对局只归入已易位。首选走法只表明引擎的偏好，判断失误仍要看其他走法的后果。实际易位回看使用棋规库的易位标记，建议回看使用保留了推荐易位着法的讲解。

## 落子

`extension/motion.mjs` 用格宽表示位移和抬起高度。每一帧分开控制两层。棋子绕底边微倾，刚离开棋盘时加速，落下时回正，接触后仅有轻微余摆。投影留在棋盘上，随高度增加变淡、扩散。马比车抬得高。易位时让车先从王下方通过，王再落稳。落子声跟随主棋子的接触时间。动画完成后，棋盘按棋规库给出的最终局面重绘。

回放和练习由 `extension/player.mjs` 调用，逐局总结由 `extension/inline.mjs` 调用。系统偏好减少动态效果时跳过空间运动。可用 `node --test` 检查统计边界、终点、影子、易位方向与播放速度。

## 参考

- [Chess.com Support · Piece animations](https://support.chess.com/en/articles/15880023-how-do-i-change-piece-animations) 和 [Lichess · Chessground](https://github.com/lichess-org/chessground) 用于比较播放体验。动作曲线与实现为棋回自编，未引入上述项目代码或素材。
- [MDN contributors · Keyframe formats](https://developer.mozilla.org/en-US/docs/Web/API/Web_Animations_API/Keyframe_Formats) 和 [web.dev · Animations and performance](https://web.dev/articles/animations-and-performance) 用于查阅浏览器动画接口与合成性能。
- 棋规、棋谱和音频的来源与许可见 [SOURCES.md](../SOURCES.md)。
