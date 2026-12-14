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
| language.mjs, english.mjs | Localized UI, move explanations and English coaching |
| index.html, style.css, app.mjs | Review, practice and preferences |

### Manual checks / 手动复核

1. 打开错题本示例，在两种语言下试用提示与答案。Open the examples in both languages and test hints and solutions.
2. 回放时切换语言，检查对局、棋步和复习记录。Switch languages during a replay. Check the game, move and practice history.
3. 用自编局面验证双方视角、将杀和重复导入。Use synthetic positions to check both colors, mate and repeated imports.

4. 在两个站点间切换，确认语言独立、国际站初始关闭、原中国站数据不变。Verify site isolation, the default-off International controls, and the original China archive. Automated tests use invented fixtures and make no Duolingo requests.

For source attribution and redistribution, see [SOURCES.md](../SOURCES.md).
