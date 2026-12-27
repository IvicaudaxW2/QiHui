# 局面讲解与练习排序（本地预览）

判定在 extension/judge.mjs 和 extension/teach.mjs。insight.mjs 重放实战与推演，player.mjs 负责逐局复盘。规则由棋回独立实现。参考 [Duolingo 工程团队对 Game Review 的介绍](https://blog.duolingo.com/engineering-game-review/) 和 [Tang 等的 Maia-2，NeurIPS 2024](https://github.com/CSSLab/maia2) 中有关人类走法与棋力的讨论。未复制其代码、评语或权重。模型来源与限制见 [policy.md](policy.md)，引擎和规则库的来源与许可见 [SOURCES.md](../SOURCES.md)。

## 复核顺序

1. 使用同一盘棋、同一方、同一个根局面下的 Stockfish.js 19.0.2 Lite 结果。保留原本筛出的失误，原有亮点数与需改进数之和是该局上限。重复的将杀提示和同一配合的后续吃子可以合并，不补足空位。
2. 胜负倾向已接近极端时，仍检查有明确收益的交换。候选须满足无将杀评分、推荐和实战至少相差 150 厘兵、推荐吃掉至少一个轻子、前三个半回合局部净收益至少两分等条件。用 Jeff Hlywa 等的 [chess.js 1.4.0](https://github.com/jhlywa/chess.js/tree/v1.4.0) 枚举合法吃回，区分直接回吃与换子收益。此处比较短线子力，无法证明所有变化最终都赢。
3. 调子看具体争夺的格子。接应演示要求实战没法直接吃回，而调子后能应对同一手吃子。将军带捉子检查推荐路线的下一次吃子。除非穷举后只有一种应法，示例仅代表演示中的防守。
4. 走法倾向以其余对局估计。新增权重为实战走法概率除以它与已知近优候选概率之和再加 0.08 的平滑量（分母含平滑量）。只用于已有候选的排序。MultiPV 至多三条，不能当作所有合理走法。传入 adapt: false 可单独关闭本轮新增的排序影响，保留旧版模型。

本地测试运行 node --test。tests/teach.test.mjs 使用自编局面覆盖等价回吃、以小换大、接近的备选着和每局上限。私人棋谱与官方截图不放进项目。
