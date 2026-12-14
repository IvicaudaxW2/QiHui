<img src="extension/icons/64.png" width="56" alt="QiHui">

# QiHui · 棋回

[中文](README.md) · [How analysis works](docs/analysis.md) · [Privacy](docs/privacy.md)

Review your Duolingo chess games in Chrome. Play on your phone, then open QiHui on your computer to see your stats, replay a game, and practice the moves you missed.

- **Check for new games.** Choose Duolingo China or International (experimental, permission required). With automatic checks on, QiHui looks for new games each time you open it and reuses earlier analyses.
- **Jump straight to a mistake.** Click a marker to watch your move and your opponent’s reply. The board rewinds and shows what you could have played instead.
- **See why a move works.** Why does a rook check let the king escape when a queen check would be mate? Look just above the board.
- **Find patterns in your games.** QiHui picks exercises based on how you’ve played in other games. It distinguishes costly mistakes from missed mates that leave you ahead. Open **Review → Patterns** to see what keeps coming up.
- **Analyze on your computer.** Choose English or Chinese. No API key needed. Once installed, QiHui can run sample puzzles and analyze PGNs offline.

<p align="center">
  <img src="docs/images/replay-en.png" width="48%" alt="Replay of a sample game. White pushed a pawn and missed mate in one. The timeline marks the mistake and a later highlight.">
  <img src="docs/images/practice-en.png" width="48%" alt="The same position before the pawn move. A hint circles the white queen without revealing where to move it.">
</p>

## Install

1. Install [Node.js LTS](https://nodejs.org/) (version 20 or later). On the repository page, click **Code → Download ZIP** and extract it to a permanent folder.
2. On Windows, double-click **`setup.cmd`** and wait for setup to finish. On other systems, run the two commands below in the folder containing `package.json`.
3. Open `chrome://extensions` in Chrome. Turn on **Developer mode**, click **Load unpacked**, and select the **`extension` folder** inside the project.
4. Open Chrome’s Extensions menu and pin **棋回 · QiHui**. Click the green rook. The button in the top right switches between English and Chinese.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run build
```

## How to use QiHui

### Sync games from your phone

Under **Review → Game source**, choose the site you use on your phone. Click **Open match history** and sign in with the same account. Return to QiHui, click **Check for games**, and leave the tab open during the first analysis.

- [Duolingo China](https://www.duolingo.cn/chess-matches) keeps your existing games and practice history.
- [International](https://www.duolingo.com/chess-matches) is experimental. We’ve tested the integration with sample games only. [Duolingo’s terms](https://www.duolingo.com/terms?wantsPlainInfo=1) restrict automated collection. Only enable sync if you have permission. Checking the box does not grant permission. You can also use **Import PGN** with games you have the right to analyze.

<img src="docs/images/sync-en.png" width="760" alt="The Review tab with International selected. Sync stays off until you confirm permission.">

For automatic sync, select **Check for games when I open QiHui**. It’s off by default. Each time you open the extension, it checks up to 100 recent games. A game has to be finished and listed on the website first.

Each site has its own game history, practice progress, and sync settings. Changing the interface language keeps the same site. Sync relies on undocumented interfaces. [Read about sync and privacy](docs/privacy.md).

### Replay a game

Go to **Review → By game** and choose a game. Click **Full game** to watch from the start or **Play clip** to revisit one position.

| Marker | What it shows |
| --- | --- |
| ★ Highlight | Why a move worked, such as giving check while attacking a rook. |
| ! Mistake | How your opponent could respond and what you could have played instead. |
| ◇ Faster finish | You missed mate in one but kept the advantage. |

Choose **Key clips** to see just the mistakes and missed finishes. In **Playback settings**, you can play clips back to back or show a suggested move after each reply. For a slower replay, choose **Slow** next to the play button.

### Practice a missed move

Click **Try it** during a replay. Click a piece, then its destination. **Hint** shows which piece to move. Solve it without help and it will return under **Practice → Due now** the next day. Keep solving it on your own and the interval grows to 3, 7, then 14 days.

You can also start with **Practice → Examples**. To use your own PGN, click **Import PGN**, paste or upload one standard game, choose your side, and click **Analyze game**. The puzzles appear in **Practice**. Imported games stay separate from your synced history.

## FAQ

**Why is my latest game missing?** Check that the game appears on the selected site, then click **Check for games**. If the result or moves look wrong, click **Recheck all games**.

**Does the commentary come from Duolingo?** No. QiHui uses Stockfish on your computer to explain each position. It suggests one move, though others may be just as good.

**How do I keep my games when I update?** Keep the same installation folder, update the source files, repeat step 2, and click **Reload** on Chrome’s extensions page. Uninstalling QiHui may erase your local records.

---

[GPL-3.0-only](LICENSE) · [Credits and third-party licenses](SOURCES.md) · [Development and tests](docs/development.md)

QiHui is an independent open-source project with no affiliation to Duolingo.
