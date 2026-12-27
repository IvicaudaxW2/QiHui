<img src="extension/icons/64.png" width="48" alt="棋回">

# 棋回 · QiHui

[English](README.en.md) · [下载 Chrome 插件 · v0.9.1](https://github.com/IvicaudaxW2/QiHui/releases/download/v0.9.1/QiHui-v0.9.1-Chrome.zip) · [隐私政策](docs/privacy.md) · [复盘方法](docs/analysis.md)

> v0.9.2 本地预览。公开下载的 v0.9.1 尚未加密棋库和备份。

- 多盘复盘，找出最常犯的错误。
- 对比近期对局，看看自己有没有进步。
- 按开局、中局、残局分类复习。
- 动态回放实战走法、对手回应和建议走法。
- 用自己的棋局练习同一类失误。
- 支持批量导入 PGN、本机棋库加密和密码备份。
- 支持 55 个语言及地区选项，部分内容使用英语。

[将杀回放 · 5 秒](docs/media/qihui-checkmate.mp4) · 点播放器右下角的喇叭，听木质落子声。

https://github.com/user-attachments/assets/e8d04107-b8ab-4fbc-9bc6-9644e23f3539

![多盘复盘，按涉及的局数查看常犯的错误](docs/images/summary-zh.png)

<p>
  <img src="docs/images/inline-zh.png" width="49%" alt="逐局复盘里的棋盘与解说">
  <img src="docs/images/practice-zh.png" width="49%" alt="回到出错前再走一手">
</p>

## 安装与使用

- **安装**　在发布页下载以 `-Chrome.zip` 结尾的文件，解压到固定目录，无需 Node.js。打开 `chrome://extensions`，启用开发者模式，点「加载已解压的扩展程序」，选择直接包含 `manifest.json` 的文件夹。
- **导入棋谱**　点「导入 PGN」，粘贴棋谱或选择文件。执白和执黑分批导入。仅支持标准起始局面，每个文件最多 1 MiB，每盘最多 500 个半回合，本机 PGN 棋库最多 100 局。
- **更新**　旧版有备份功能时，先在「我的总结 → 备份与恢复」下载备份。关闭所有棋回页面，保留原扩展，更新同一目录里的文件，回到扩展管理页点「重新加载」。首次升级会加密旧棋库并关闭同步。卸载会清除本机记录。
- **备份与换电脑**　下载时设一个至少 12 个字符的密码，忘记后无法解锁该文件。可导入旧版明文备份。恢复会替换所有棋库并关闭同步。先备份目标电脑上的记录。单局 PGN 仍是明文。

## 多邻国对局

本机 PGN 和示例无需登录。站点同步默认关闭，依赖非公开接口。请先核实平台许可。没有明确许可时，使用自己有权导入的 PGN。

获准使用同步后，在安装棋回的电脑 Chrome 中登录与手机相同的账号。打开「我的总结 → 同步设置与帮助」，选择[中国站](https://www.duolingo.cn/chess-matches)或[国际站](https://www.duolingo.com/chess-matches)，确认网页有已结束的对局，再检查新对局。国际站仅使用模拟数据验证。

棋回独立开发。Stockfish 在本机分析，讲解由棋回生成，可能有遗漏。棋回不提供多邻国官方评语。

[从源码构建](docs/development.md) · [反馈问题](https://github.com/IvicaudaxW2/QiHui/issues) · [GPL-3.0-only](LICENSE) · [第三方许可](SOURCES.md)
