<img src="extension/icons/64.png" width="48" alt="QiHui">

# QiHui · 棋回

[简体中文](README.md) · [Download for Chrome · v0.9.2](https://github.com/IvicaudaxW2/QiHui/releases/download/v0.9.2/QiHui-v0.9.2-Chrome.zip) · [Privacy](docs/privacy.md) · [How analysis works](docs/analysis.md)

**Which mistakes keep showing up in your games?**

QiHui turns your Duolingo chess games or PGN files into a personal practice set. It’s free, open source and runs locally in Chrome.

- **Spot a pattern.** Do you keep missing checks or leaving pieces undefended? See how many games each mistake affected, or focus on openings, middlegames or endgames.
- **Play the position again.** Pick one mistake and try a position from each of up to three games. Replay your move and your opponent’s reply, then explore an alternative.
- **Track your progress.** Compare your last 5 or 10 games with the previous 5 or 10. QiHui shows the comparison when it can reliably order enough games.

Open QiHui and select **Try 5 sample games**. No sign-in needed.

![Recurring mistakes ranked by the number of games affected](docs/images/summary-en.png)

[Checkmate · 5s](docs/media/qihui-checkmate.mp4) · Unmute the video to hear the wooden pieces land.

https://github.com/user-attachments/assets/e8d04107-b8ab-4fbc-9bc6-9644e23f3539

<p>
  <img src="docs/images/inline-en.png" width="49%" alt="Replay a move beside its explanation">
  <img src="docs/images/practice-en.png" width="49%" alt="Try another move before the mistake">
</p>

## Getting started

Choose from 55 language and regional options. Some content appears in English.

- **Install.** Download the file ending in `-Chrome.zip` from Releases and unzip it into a permanent folder. No Node.js needed. Go to `chrome://extensions`, enable Developer mode, select **Load unpacked** and choose the folder containing `manifest.json`.
- **Import PGN.** Paste games or select a file. Import White and Black separately. Use the standard starting position. The local PGN library holds up to 100 games, with a limit of 1 MiB per file and 500 plies per game.
- **Update.** If your version supports backups, save one first. Close all QiHui tabs. Replace the files in the original folder, then click **Reload** in Chrome’s extension manager. The first migration encrypts your library and turns off sync. Uninstalling removes local records.
- **Backups and new devices.** Set a password of at least 12 characters. A lost password cannot be recovered. Older plain backups are still accepted. Restoring replaces every library and turns off sync. Back up the destination first. Single-game PGN exports are plain text.

## Duolingo games

Local PGN imports and samples need no login. Optional sync uses unofficial endpoints and is off by default. Check platform permission before using it. Without clear permission, import a PGN you have the right to use.

If permitted, sign in to the same Duolingo account you use on your phone in the Chrome profile where you installed QiHui. Open sync settings under Review, choose the [China](https://www.duolingo.cn/chess-matches) or [international](https://www.duolingo.com/chess-matches) site and confirm your completed games appear there. Check for new games manually or turn on automatic checks when QiHui opens. International sync has only been tested with simulated data.

QiHui is an independent project. Stockfish runs locally. QiHui generates its own explanations and can miss tactics. It does not retrieve official Duolingo commentary.

[Build from source](docs/development.md) · [Report an issue](https://github.com/IvicaudaxW2/QiHui/issues) · [GPL-3.0-only](LICENSE) · [Third-party licenses](SOURCES.md)
