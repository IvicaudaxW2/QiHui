<img src="extension/icons/64.png" width="56" alt="QiHui">

# QiHui · 棋回

[中文](README.md) · [How analysis works](docs/analysis.md) · [Privacy](docs/privacy.md)

Review your Duolingo chess games in Chrome. Play on your phone, then open QiHui on your computer to see your stats, replay a game, and practice the moves you missed.

**[Download QiHui v0.6.0 for Chrome (ZIP)](https://github.com/IvicaudaxW2/QiHui/releases/download/v0.6.0/QiHui-v0.6.0-Chrome.zip)** · [Latest release](https://github.com/IvicaudaxW2/QiHui/releases/latest)

> **To sync games from your phone, sign in to Duolingo on your computer.** Use the same Duolingo account you play with on your phone and the Chrome profile where you installed QiHui. Signing in on your phone alone won’t sync your games. Examples and PGN analysis work without signing in.

## Install in Chrome

The ZIP includes Stockfish. No Node.js setup is required.

1. Extract `QiHui-v0.6.0-Chrome.zip` to a permanent folder. Keep the folder in place after installation.
2. Open `chrome://extensions` in Chrome. Turn on **Developer mode** and click **Load unpacked**.
3. Select the folder that contains **`manifest.json`**. Pin **棋回 · QiHui** in the Extensions menu, then click the green rook.

**First sync** · Go to **Review → Game source**, choose your site, and click **Open match history**. Once you can see your games on Duolingo, return to QiHui and click **Check for games**. Leave the tab open while it analyzes your games.

You can try **Practice → Examples** without signing in.

**Sound** · Moves, captures and checkmate have distinct sounds in replays and practice. Click the speaker in the top right to mute them. QiHui remembers your choice.

If you used **Code → Download ZIP**, you have the source code. Follow the [build instructions](docs/development.md), then load the `extension/` folder.

## What you can do

- **Check for new games.** Choose Duolingo China or International (experimental, permission required). With automatic checks on, QiHui looks for new games each time you open it and reuses earlier analyses.
- **Jump straight to a mistake.** Click a marker to watch your move and your opponent’s reply. The board rewinds and shows what you could have played instead.
- **See why a move works.** Why does a rook check let the king escape when a queen check would be mate? Look just above the board.
- **Find patterns in your games.** QiHui picks exercises based on how you’ve played in other games. It distinguishes costly mistakes from missed mates that leave you ahead. Open **Review → Patterns** to see what keeps coming up.
- **Analyze on your computer.** Choose English or Chinese. No API key needed. Once installed, QiHui can run sample puzzles and analyze PGNs offline.

<p align="center">
  <img src="docs/images/replay-en.png" width="48%" alt="Replay of a sample game. White pushed a pawn and missed mate in one. The timeline marks the mistake and a later highlight.">
  <img src="docs/images/practice-en.png" width="48%" alt="The same position before the pawn move. A hint circles the white queen without revealing where to move it.">
</p>

## How to use QiHui

### Sync games from your phone

Choose the site where your games appear. Switching the interface language does not switch sites.

- [Duolingo China](https://www.duolingo.cn/chess-matches) keeps your existing games and practice history.
- [International](https://www.duolingo.com/chess-matches) is experimental. We’ve tested the integration with sample games only. [Duolingo’s terms](https://www.duolingo.com/terms?wantsPlainInfo=1) restrict automated collection. Only enable sync if you have permission. Checking the box does not grant permission. You can also use **Import PGN** with games you have the right to analyze.

<img src="docs/images/sync-en.png" width="760" alt="The Review tab with International selected. Sync stays off until you confirm permission.">

For automatic sync, select **Check for games when I open QiHui**. It’s off by default. Each time you open the extension, it checks up to 100 recent games. A game has to be finished and listed on the website first.

Each site has its own game history, practice progress, and sync settings. Sync relies on undocumented interfaces. [Read about sync and privacy](docs/privacy.md).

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

**QiHui still asks me to sign in.** Click **Open match history** in QiHui. Check that you can see your games in that tab. A different browser or Chrome profile has a separate sign-in. If the page stays blank, reload it and retry **Check for games**.

**Why is my latest game missing?** Check that the game appears on the selected site, then click **Check for games**. If the result or moves look wrong, click **Recheck all games**.

**Does the commentary come from Duolingo?** No. QiHui uses Stockfish on your computer to explain each position. It suggests one move, though others may be just as good.

**How do I update and keep my games?** Download the Chrome ZIP from the [latest release](https://github.com/IvicaudaxW2/QiHui/releases/latest). Extract it and copy its contents into the folder you originally loaded, replacing the old files. If you built from source, that folder is usually `extension/`. In the same Chrome profile, open `chrome://extensions` and click **Reload** on QiHui. Uninstalling QiHui may erase your local records.

---

[GPL-3.0-only](LICENSE) · [Credits and third-party licenses](SOURCES.md) · [Development and tests](docs/development.md)

QiHui is an independent open-source project with no affiliation to Duolingo.
