# 复盘方法 / Analysis

QiHui checks legal moves with chess.js and evaluates decisions with Stockfish.js Lite at depth 12. It uses the other games as a skill baseline for each game, with smoothing for small samples. Missed immediate mates that retain the advantage are shown separately. Scores are teaching heuristics, not human win probabilities or Elo estimates. Repetition history is unavailable to individual FEN searches. The engine can miss tactics.

- 设计参考 Duolingo 工程团队的 [Engineering Game Review](https://blog.duolingo.com/engineering-game-review/) 及 McIlroy-Young、Sen、Kleinberg、Anderson 的 [Aligning Superhuman AI with Human Behavior: Chess as a Model System](https://arxiv.org/abs/2006.01855)（2020）。只使用公开思路。下述参数和中文解释是棋回的启发式规则。没有使用 Maia、官方模型、官方代码、官方逐步评语或对手棋力。
- evaluator.mjs 以 Stockfish.js 19 Lite 深度 12 在本人走棋前的同一局面搜索最多三条候选，实战未入选时另做限着搜索。WDL 都取行棋方视角，E = (胜 + 和 / 2) / 1000。重新校验走法、将杀、逼和及相应结果。按单个 FEN 搜索，重复局面历史未进入引擎。有限深度的推荐会变化，估算量不代表真人胜率。
- judge.mjs 按首选的目的分类，优先顺序是一步将杀、应将、吃子、将军、前十回合调动、后续调动。评某一局时排除整局。其他局中有选择且首选绝对值小于 400 厘兵的决策，以及有选择的一步将杀，进入样本。普通着法相差不超过 60 厘兵且 E 下降不超过 0.13 算达标，将杀须当场完成。总体基准 b = (成功 + 5)/(样本 + 10)，同类 r = (同类成功 + 18b)/(同类样本 + 18)。仅是个人历史表现，未估计 Elo 或人类着法概率。
- 对普通分值 c，取 w = 0.18 + 0.49r，S = wE + (1-w)/(1 + exp(-c/(232-124r)))。强制胜负取 1 或 0。首选与实战的 S 差值不低于 0.105 + 0.13(1-r) 时记失误，达到个人门槛的 2.5 倍 或放任可避免的一步将杀记明显失误。漏掉一步将杀且损失未过线、未送杀，记为收尾机会。按回合分别计数。每局优先练习损失相对个人门槛倍数最高的局面。
- 亮点要求损失不超过 0.034 + 0.022(1-r)，另限制厘兵差、强制负和丢失将杀。核验吃子、升变、脱险、牵制对方应手等可解释的效果，按教学权重、首选与次选的差距及个人熟悉程度排序。每局最多 5 个，至少相隔 4 个半回合。无保底数量。跳过唯一合法着法，实际将杀例外。失误与收尾机会全量保留。
- 同步复用相同对局的引擎结果，新增后重新校准整批。
