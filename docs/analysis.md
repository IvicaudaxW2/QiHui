# 棋回如何复盘 / How QiHui reviews a game

棋回在本机比较实战和候选走法，再挑出适合回看或练习的局面。**亮点、失误和可以更快将杀的次数，统计的都是筛选后保留的片段。** 同一盘棋可以有多处，也可能一处都没有。

## 怎样读总结

- **次数和局数**　[总结](../extension/recap.mjs)顶部按片段计数。「失误」横条通常按所选阶段内出现问题的局数统计。同一局出现三次同类失误，计三处、一局。「值得留意」计入失误，「可以更快将杀」单列。
- **亮点和将杀卡**　[逐局复盘](../extension/player.mjs)有时把最后一步的亮点展开为跨两个回合的[将杀讲解](../extension/inline.mjs)，总览仍计一次亮点。将杀讲解也可以单独出现，所以不能直接把两类卡片数相加。
- **阶段和局号**　[阶段划分](../extension/phase.mjs)把前十回合算作开局。从第十一回合起，双方的后、车、象、马合计剩四枚或更少时进入残局，其余算中局。触发转换的吃子仍归前一阶段，之后升变也不会退回中局。[局号](../extension/chronology.mjs)按当前棋库顺序编排，日期缺失或同日时不能证明实际先后。

## 怎样比较走法

[引擎适配器](../extension/evaluator.mjs)在本人每次走棋前的同一局面，以深度 12 搜索最多三条候选。若实战首着不在其中，再限定实战首着单独搜索。每条变化最多保存六个半回合，双方各走一步算两个半回合。实战回放沿用棋谱，推演只展示一种可能。引擎使用单个 FEN 局面，缺少此前重复局面的完整历史，有限深度也可能漏算。

[评判规则](../extension/judge.mjs)按首选走法区分一步将杀、应将、吃子、将军、开局调动和后续调动。评某一局时，个人基准只取同批其他棋局。只统计有多种合法选择，且能一步将杀或首选分值绝对值小于 400 厘兵的局面。能一步将杀时须当场将杀。其他局面要求与首选相差不超过 60 厘兵，且引擎期望得分下降不超过 0.13。

<details>
<summary>个人基准和失误门槛</summary>

从行棋方视角，期望得分 `E = (胜 + 和 / 2) / 1000`。棋回先平滑总体达标率 `b = (达标数 + 5) / (样本数 + 10)`，再算同类达标率 `r = (同类达标数 + 18b) / (同类样本数 + 18)`。没有其他棋局时，`r = 0.5`。

对普通分值 `c`（厘兵），令 `w = 0.18 + 0.49r`，则 `S = wE + (1 − w) / (1 + exp(−c / (232 − 124r)))`。引擎报告能将杀或会被将杀时，分别取 1 或 0。损失取首选与实战的得分差，最小为零。

基础门槛为 `T = 0.105 + 0.13(1 − r)`。[本机走法模型](policy.md)估算实战走法的选择概率 `p`，默认把普通失误门槛调至 `T × (1 − min(0.18, 0.48p))`。损失达到 `2.5T`，或引擎只在实战走法后发现对手可强制将杀、在首选走法后未发现，记为明显失误。错过已核实的短杀、损失低于 `T` 且未送杀，归入「可以更快将杀」。部分漏防、易位、换子和出子问题另按教学规则入选。

这些分值用于挑选练习，不能换算成真人胜率或等级分。加入新棋局后，[批量分析](../extension/sync.mjs)可以复用已保存的引擎结果，再按整批棋局重新筛选。

</details>

## 一局能选出多少亮点

1. **初筛。** 综合局面损失、可讲解的战术或配合、首选与次选的差距和个人表现排序。把本人走棋次数除以六，向上取整，再把结果限制在 4 到 8 之间，得到初筛名额。例如本人走了 31 次，初筛最多选 6 个。没有符合条件的走法时可以为零。相邻的同名亮点通常只取一个，配合有例外。
2. **终筛。** [教学规则](../extension/teach.mjs)把初筛亮点和原有复习点的**合计数**作为这一局的上限。连续的相似收尾机会、同一配合中的后续吃子可能合并。其他教学例子和争夺中心的亮点也可能入选。最终亮点数可以低于或高于初筛名额。

[短杀核对](../extension/finish.mjs)会检查一步将杀，在引擎提示有杀或优势至少 450 厘兵等条件下继续核对两步将杀。三步将杀只从引擎提示的三步杀首着开始验证。程序核对所选路线的合法防守，不穷举所有局面的所有杀法。棋子的控制范围和合法走法也可能不同。[局面讲解](../extension/turning.mjs)会重放可行的防守和回吃，无法据此推断棋手的意图。

## English summary

QiHui compares the played move with up to three Stockfish candidates at depth 12. It runs a separate search for a move outside that list. Each game is excluded from its own personal baseline. The scores help select lessons. They cannot establish Elo, human win probability or intent. A single FEN omits earlier repetitions.

The overview counts selected moments. Mistake bars count distinct games affected by each issue. A final highlight may appear as a **Mate** lesson in the game view. The initial highlight allowance is one per six moves by the reviewed side, rounded up and limited to 4–8 slots. The final pass shares a combined limit across highlights and review points, so the highlight count can change in either direction.

## 来源与方法 / Sources

- 棋规与棋谱使用 Jeff Hlywa 和贡献者的 [chess.js 1.4.0](https://github.com/jhlywa/chess.js/tree/v1.4.0)。本机引擎使用 Nathan Rugg、Chess.com 和贡献者的 [Stockfish.js 19.0.2 Lite](https://github.com/nmrugg/stockfish.js/tree/v19.0.2)。走法模型使用 [Lichess 2013 年 1 月公开对局](https://database.lichess.org/standard/lichess_db_standard_rated_2013-01.pgn.zst)训练，数据按 CC0 1.0 提供。
- 设计参考 Duolingo 工程团队的 [Engineering Game Review](https://blog.duolingo.com/engineering-game-review/) 及 McIlroy-Young、Sen、Kleinberg、Anderson 的 [Aligning Superhuman AI with Human Behavior](https://arxiv.org/abs/2006.01855)（2020）。筛选规则和讲解由棋回独立实现，未使用多邻国官方评语或 Maia 权重。

[来源与许可](../SOURCES.md) · [局面讲解与排序](lessons.md) · [走法模型与训练数据](policy.md) · [小棋盘回放](inline.md)
