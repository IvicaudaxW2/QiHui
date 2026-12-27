# 第三方许可 / Third-party licenses

棋回原创代码和图标 · QiHui code and artwork · [GPL-3.0-only](LICENSE)

| 组件 / Component | 作者 / Authors | 许可 / License |
| --- | --- | --- |
| [Stockfish.js 19.0.2](https://github.com/nmrugg/stockfish.js/tree/v19.0.2) | Nathan Rugg, Chess.com & contributors | GPLv3（引擎 / engine） · MIT（非引擎代码 / non-engine code） |
| [chess.js 1.4.0](https://github.com/jhlywa/chess.js/tree/v1.4.0) | Jeff Hlywa & contributors | BSD-2-Clause |
| [Chess Pieces · Freesound #765866](https://freesound.org/people/MattyCauldron/sounds/765866/) | MattyCauldron | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |

`extension/sounds/*.wav` 使用上述录音的片段，经过裁剪、均衡、变调和混音。 / Board sounds are trimmed, equalized, repitched and layered excerpts from the recording above.

[README 演示 / Video](docs/media/qihui-checkmate.mp4) · 棋回 0.9.1 [自编示例对局](extension/example-games.mjs)与原版动效。木质音效来自上表的 MattyCauldron 录音（CC0）。 / QiHui 0.9.1 sample game and animation, with the CC0 wood sounds credited above.

Chrome 安装包内含署名和许可全文。对应源码及构建说明见 [Releases](https://github.com/IvicaudaxW2/QiHui/releases) 中同版本的 `-Sources.zip`。

The Chrome ZIP includes credits and license texts. The matching `-Sources.zip` on [Releases](https://github.com/IvicaudaxW2/QiHui/releases) contains the corresponding source and build instructions.

[开发参考 / References](docs/development.md#references) · [复盘方法 / Analysis](docs/analysis.md)

[本机走法概率模型与训练说明 / Move policy](docs/policy.md) · [Lichess Open Database, 2013-01](https://database.lichess.org/) · CC0 1.0. Original QiHui coefficients. No third-party neural weights.

PGN 格式参考 / Format reference · Steven J. Edwards, [Portable Game Notation Specification and Implementation Guide, §§8–9](https://www.saremba.de/chessgml/standards/pgn/pgn-complete.htm). 棋回自行实现批量分局与去重，使用上表的 chess.js 1.4.0 校验走法。未收录第三方棋谱。语言标识参考 Google [Chrome Extensions i18n](https://developer.chrome.com/docs/extensions/reference/api/i18n#locales)。
