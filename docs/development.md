# 开发与测试 / Development

使用 Node.js 20 或更高版本。Use Node.js 20 or newer. Run at the repository root.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run build
npm test
```

构建脚本比对 SHA-256，复制五个运行时文件到 `extension/vendor/`。仓库忽略这个生成目录。自编测试不需要真实账号。

The build verifies SHA-256 digests and copies five files into the ignored `extension/vendor/` folder. Tests use synthetic games and a local engine. No account required.

| File in extension/ | Purpose |
| --- | --- |
| manifest.json, launch.js, sites.js | Manifest V3 entry point and action |
| history-reader.js, sync.mjs | Optional personal history, replay validation and incremental caching |
| evaluator.mjs, judge.mjs | UCI searches and personalized decisions |
| core.mjs, player.mjs, art.mjs | Chess rules adapter, replay, board and original artwork |
| sound.mjs, sounds/ | Local audio, output timing and [recording credits](../SOURCES.md) |
| language.mjs, english.mjs | Localized UI, move explanations and English coaching |
| index.html, style.css, app.mjs | Review, practice and preferences |

### Manual checks / 手动复核

1. 打开错题本示例，在两种语言下试用提示与答案。Open the examples in both languages and test hints and solutions.
2. 回放时切换语言，检查对局、棋步和复习记录。Switch languages during a replay. Check the game, move and practice history.
3. 用自编局面验证双方视角、将杀和重复导入。Use synthetic positions to check both colors, mate and repeated imports.

4. 在两个站点间切换，确认语言独立、国际站初始关闭、原中国站数据不变。Verify site isolation, the default-off International controls, and the original China archive. Automated tests use invented fixtures and make no Duolingo requests.

## References

[第三方许可 / Third-party licenses](../SOURCES.md) · [依赖版本 / Dependencies](../package-lock.json) · [构建校验 / Build checks](../scripts/build.mjs)

Stockfish.js Lite uses [Stockfish 19](https://github.com/official-stockfish/Stockfish/tree/sf_19) by the Stockfish developers and the [Lite NNUE network](https://tests.stockfishchess.org/nns?network_name=nn-61e7af4bb97d) by Chris Bao (sscg13). The release includes the network file in the corresponding source archive.

When redistributing a build, preserve the applicable license texts and notices. Provide the complete corresponding source, including the engine source and build materials, as required by the [GPL](../LICENSE).

<details>
<summary>复盘设计与站点兼容性 / Review design and site compatibility</summary>

- Duolingo engineering and product teams, [How we created Chess Game Review](https://blog.duolingo.com/engineering-game-review/) and [Game Review](https://blog.duolingo.com/chess-game-review/). Inspiration for highlighting teachable moments. No proprietary code, model, commentary or media is included.
- Reid McIlroy-Young, Siddhartha Sen, Jon Kleinberg and Ashton Anderson, [Aligning Superhuman AI with Human Behavior](https://arxiv.org/abs/2006.01855) (2020). Background only. QiHui does not run Maia.
- JohnVitor-Dev, [duolingo-chess-history](https://github.com/JohnVitor-Dev/duolingo-chess-history) (MIT, main, reviewed 2026-12-13, commit not recorded), and Arvin Safarzadeh, [PGN Export for Duolingo Chess 1.0.0](https://safarzadeh.me/blog/duochess-privacy-policy/). Compatibility references for field names and notation. No implementation copied.
- Duolingo, [China history](https://www.duolingo.cn/chess-matches), [International history](https://www.duolingo.com/chess-matches) and [terms](https://www.duolingo.com/terms?wantsPlainInfo=1), reviewed 2026-12-14. International compatibility is a hypothesis tested with synthetic data only. No user games are distributed. See [privacy and limitations](privacy.md).
- Chess.com editorial team and Dane Mattson, [Learn Chess Opening Principles](https://www.chess.com/article/view/learn-chess-opening-principles) (2020). Background on center control and development.
- 打败绿毛鸟的天选之子，[《4秒将杀奥斯卡？！？！》](https://www.bilibili.com/video/BV1MF1LBBELj/) (2025-11-01). Animation timing reference only. Chess pieces, icon and animation are original drawings and code.

</details>

<details>
<summary>开发文档和工具 / Documentation and development tools</summary>

- Google Chrome Developers, [action](https://developer.chrome.com/docs/extensions/reference/api/action), [icons](https://developer.chrome.com/docs/extensions/reference/manifest/icons), [messaging](https://developer.chrome.com/docs/extensions/develop/concepts/messaging), [content scripts](https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts), [match patterns](https://developer.chrome.com/docs/extensions/develop/concepts/match-patterns) and [installing a local extension](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world). MDN contributors, [Web Animations API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Animations_API/Keyframe_Formats) and [clip-path](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/clip-path).
- Development tools used locally include [resvg-js 2.6.2](https://github.com/thx/resvg-js/tree/v2.6.2) by yisibl and contributors (MPL-2.0), [jsdom 26.1.0](https://github.com/jsdom/jsdom/tree/26.1.0) by jsdom contributors (MIT), and [Prettier 3.6.2](https://github.com/prettier/prettier/tree/3.6.2) by Prettier contributors (MIT). These tools are not bundled in the extension.

</details>
