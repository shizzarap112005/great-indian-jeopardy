# The Great Indian Jeopardy

An India-themed game show for four teams: Jeopardy, Double Jeopardy and Final Jeopardy.
It is a plain website. There is nothing to build or install, no account to create, and nothing to pay for.

## Put it online for free

### Netlify Drop (about two minutes, no command line)
1. Open https://app.netlify.com/drop and sign in with a free account, so the site stays up.
2. Drag this whole folder onto the page.
3. Netlify gives you a public address. Anyone can open it.

### GitHub Pages
1. Create a new **public** repository at https://github.com/new.
2. Choose **uploading an existing file**, drag in everything inside this folder, and commit.
3. Open **Settings → Pages**. Under **Branch**, choose `main` and `/ (root)`, then **Save**.
4. After a minute or two the game is at `https://YOUR-NAME.github.io/YOUR-REPOSITORY/`.

`.nojekyll` is a hidden file and is optional, so it does not matter if the upload skips it.

### Vercel
Import the GitHub repository at https://vercel.com/new. Choose **Other** as the framework and leave the build command empty.

## Host a game

1. Open the site on a laptop. Connect the TV or projector as an **extended** display, not a mirrored one.
2. Choose **TV screen**, drag the new window to the TV, and choose **Full screen** there. The TV window shows no answers, wagers or controls.
3. If a second window does not open, open one yourself in the same browser and add `#audience` to the end of the address.
4. Name the teams and start.

Both windows must be in the same browser on the same computer. Two different devices will not stay in sync.
With only one screen, show the host window. Answers stay hidden unless you open **Host notes** or the **Question bank**.

| Key | Action | Key | Action |
|---|---|---|---|
| Arrow keys, Enter | Choose a tile | R | Reveal the answer |
| 1–4 | Choose the answering team | T | Start or pause the timer |
| C / X | Correct / incorrect | N | No one got it |
| B | Back to the board | P | Private host notes |
| Z / Shift+Z | Undo / redo | M / F | Mute / full screen |

The game saves itself in the browser after every change. If the page is closed, open it again and choose **Resume Game**.
After the first visit it also works offline.

## Change the questions

Everything is in `js/questions.js`, with notes at the top. Then run `tests/run.sh`, which checks the bank and the game rules.
`python3 tests/check-links.py` opens every source link.
Anyone who can open the website could also find this file, so players who go looking can read the answers.

## Files

- `js/questions.js`: questions, answers, explanations and sources
- `js/engine.js`: game rules and scoring
- `js/stage.js`: the big screen
- `js/app.js`: host controls, saving and window sync
- `js/audio.js`: sound, made in the browser
- `tests/`: checks for the bank, rules, links and a full play-through

Fonts: Mukta, Noto Sans Telugu and Rozha One, all under the SIL Open Font License 1.1 (https://openfontlicense.org).
