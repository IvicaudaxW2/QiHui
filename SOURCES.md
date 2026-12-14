# 来源与许可 / Credits

棋回原创代码和图标按 [GPL-3.0-only](LICENSE) 发布。Original QiHui code and artwork are licensed under GPL-3.0-only. This source repository does not ship third-party engine binaries or personal games.

## Runtime dependencies / 运行依赖

- [chess.js 1.4.0](https://github.com/jhlywa/chess.js/tree/v1.4.0), Jeff Hlywa and contributors, BSD-2-Clause. Rules and PGN parsing. Build copies the ESM file and original license to `extension/vendor/rules.mjs` and `chess-LICENSE.txt`.
- [Stockfish.js 19.0.2](https://github.com/nmrugg/stockfish.js/tree/v19.0.2), Nathan Rugg, Chess.com and contributors, based on [Stockfish 19](https://github.com/official-stockfish/Stockfish/tree/sf_19) by the Stockfish developers, GPLv3. Build copies the Lite single-thread JS/WASM pair and `stockfish-GPL.txt` from the pinned npm distribution.
- Pinned package URLs and integrity checks are in [package-lock.json](package-lock.json). The [build script](scripts/build.mjs) verifies individual files. Anyone distributing a built copy must preserve applicable notices and licenses and provide the complete corresponding source as required by the GPL, including the relevant engine sources and build materials. Source links alone do not automatically fulfill every redistribution requirement.

## References / 设计与兼容性参考

- Duolingo engineering and product teams, [How we created Chess Game Review](https://blog.duolingo.com/engineering-game-review/) and [Game Review](https://blog.duolingo.com/chess-game-review/). Inspiration for highlighting teachable moments. No proprietary code, model, commentary or media is included.
- Reid McIlroy-Young, Siddhartha Sen, Jon Kleinberg and Ashton Anderson, [Aligning Superhuman AI with Human Behavior](https://arxiv.org/abs/2006.01855) (2020). Background only. QiHui does not run Maia.
- JohnVitor-Dev, [duolingo-chess-history](https://github.com/JohnVitor-Dev/duolingo-chess-history) (MIT, main, reviewed 2026-12-13, commit not recorded), and Arvin Safarzadeh, [PGN Export for Duolingo Chess 1.0.0](https://safarzadeh.me/blog/duochess-privacy-policy/). Compatibility references for field names and notation. No implementation copied.
- [Duolingo China match history](https://www.duolingo.cn/chess-matches) is the optional source for a user's own completed games. The project does not include that dataset. See [privacy and limitations](docs/privacy.md).
- Chess.com editorial team and Dane Mattson, [Learn Chess Opening Principles](https://www.chess.com/article/view/learn-chess-opening-principles) (2020). Background on center control and development.
- 打败绿毛鸟的天选之子，[《4秒将杀奥斯卡？！？！》](https://www.bilibili.com/video/BV1MF1LBBELj/) (2025-11-01). Animation timing reference only. Chess pieces, icon and animation are original drawings and code.
- Google Chrome Developers, [action](https://developer.chrome.com/docs/extensions/reference/api/action), [icons](https://developer.chrome.com/docs/extensions/reference/manifest/icons), [messaging](https://developer.chrome.com/docs/extensions/develop/concepts/messaging) and [installing a local extension](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world). MDN contributors, [Web Animations API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Animations_API/Keyframe_Formats) and [clip-path](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/clip-path).
- Development tools used locally include [resvg-js 2.6.2](https://github.com/thx/resvg-js/tree/v2.6.2) by yisibl and contributors (MPL-2.0), [jsdom 26.1.0](https://github.com/jsdom/jsdom/tree/26.1.0) by jsdom contributors (MIT), and [Prettier 3.6.2](https://github.com/prettier/prettier/tree/3.6.2) by Prettier contributors (MIT). These tools are not bundled in the extension.
