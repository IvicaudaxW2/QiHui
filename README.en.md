<img src="extension/icons/64.png" width="56" alt="QiHui">

# QiHui · 棋回

[中文](README.md) · [Analysis](docs/analysis.md) · [Privacy](docs/privacy.md)

Review chess games in Chrome. Jump to a decision, see what your opponent played, then try the position again.

- **Pick up where you left off on mobile.** Optional sync checks Duolingo China for completed games when you open QiHui. Previously analyzed games are cached.
- **Skip straight to a mistake.** Watch your move and the reply. The board rewinds and plays a suggested alternative.
- **See why a move worked.** Explanations appear above the board, including how one check leaves an escape square while another delivers mate.
- **Practice your recurring mistakes.** QiHui uses your other games to select instructive moves. The Patterns tab shows where you keep losing ground.
- **Analyze locally in English or Chinese.** No API key required. Examples and PGN analysis work offline after installation.

## Install

1. Install [Node.js LTS](https://nodejs.org/) (20 or newer). Select **Code → Download ZIP** and extract the archive to a permanent folder.
2. On Windows, double-click **`setup.cmd`** and wait for the checks to finish. On other systems, run the two commands below from the extracted folder.
3. Open `chrome://extensions`, enable Developer mode, select **Load unpacked** and choose the **`extension` folder**.
4. Pin **棋回 · QiHui**. Open the green rook icon and select **English** in the top right.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run build
```

## Use QiHui

### Sync games played on mobile

Sign in to [Duolingo China](https://www.duolingo.cn/chess-matches) in the same Chrome profile. Open **Review → Check for games**. Keep the tab open during the first analysis.

To check automatically, enable **Check for games when I open QiHui**. It defaults to off and checks up to 100 recent records when opened. A game must be finished and visible on the website first.

Sync depends on an unofficial interface. Use it only for your own games where permitted. [Read the limitations](docs/privacy.md).

### Replay a game

Open **Review → By game**, select a game, then choose **Full game** or **Play clip**.

| Marker | What to look for |
| --- | --- |
| ★ Highlight | Why the move worked, like a check that also attacked a rook. |
| ! Mistake | A possible reply and what you could have played instead. |
| ◇ Faster finish | You still had the advantage but could have delivered mate immediately. |

Choose **Key clips** to focus on mistakes and faster finishes. Use **Playback settings** to play clips continuously or show suggestions after the reply. Choose **Slow** beside the play button to follow a move more easily.

### Practice a position

Select **Try it** during replay. Pick a piece, then a destination. **Hint** highlights the piece to move. Solve without hints to schedule reviews after 1, 3, 7 and 14 days under **Practice → Due now**.

No synced games yet? Start with **Practice → Examples**, or select **Import PGN**, paste one standard game and choose your side. Generated exercises go into Practice, separate from synced history.

## FAQ

**Missing a game?** Check that it appears on the China site, then select **Check for games**. If the result or moves look wrong, choose **Recheck all games**.

**Where does the commentary come from?** QiHui generates it locally with Stockfish. These are independent suggestions. Other good moves may also work.

**How do I update?** Keep the same installation folder, update the source, repeat step 2 and select Reload on the extensions page. Uninstalling may clear local records.

---

[GPL-3.0-only](LICENSE) · [Credits and third-party licenses](SOURCES.md) · [Development and tests](docs/development.md)

An independent project, unaffiliated with Duolingo.
