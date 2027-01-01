# First Chair

First Chair is an original ski hill builder that runs in your browser. You start with one rope tow and a cocoa shack. Draw a run with your finger, open the lift, and watch people come down it. Then keep going until you have a whole mountain, and a range of others behind it. It is made for a phone first, and it works on a laptop too.

**[Play it here](https://travissaylor.github.io/first-chair/)**. There is nothing to buy and no account to make.

| | | |
| --- | --- | --- |
| ![The title screen on a phone](docs/title.jpg) | ![Drawing a run, with its difficulty and price shown above](docs/draw.jpg) | ![A busy day in the fifth season](docs/day.jpg) |

![The same day with the phone held sideways](docs/landscape.jpg)

## How to play

1. Tap **Run** and draw a line down the hill, starting from the top of a lift. The card at the top shows how hard the run is and what it costs. You pay nothing until you press the check mark.
2. Press **Tonight**. Look at the forecast, decide how much snow to make and which runs to smooth, and set the ticket price.
3. Press **Open the lifts** and watch the day. Tap anyone to hear what they think of it. A day lasts about a minute, and you can speed it up or skip to the evening.
4. Read what the day earned and the one thing it taught you. Spend the money on runs, lifts, buildings and people, then do it again.

Some things are good to know:

- The slope decides how hard a run is. A line straight down is steeper than one that wanders across.
- Runs can fork and join. Let one end at a lift, at another run or in the village.
- A finger on empty snow moves the view, and two fingers zoom. The handle hangs below the end of your line, so your finger never covers what you draw.
- Something you built since the lifts last closed can be undone for its full price.
- Different people want different things. Learners need gentle runs, and old hands want bumps and steep woods. People get better as they ski, and then they want more.
- Weather, crowds and events change what works. A plan that paid last week pays less if you repeat it.
- Nobody is ever hurt, and you can never get stuck. If you run out of money, the valley bank steps in.

The game saves itself all the time, so you can close it in the middle of a day and carry on later.

## The journey

There is one game and one button to play it. The first mountain has five parts, from the nursery slope to the summit, and each part asks for three things before it lets you open the next. A season has 24 days, with a holiday crush, a race, a torchlight parade and a closing party. Summer comes after that, when building is cheaper.

Three goals are always on the screen: one for now, one for this part and one to dream about. There are 83 achievements, and many of them leave something in the village that you can see.

When you finish the first mountain, you can found others. Each has its own shape, weather, crowd and twist. On one it never snows, on another the sun never rises, and on another everybody arrives by the same ferry. What you learn and your best people travel with you, and you can go back to any mountain you have built.

![The range, with a choice of what you learned and the peaks nobody runs yet](docs/range.jpg)

## Put it on your home screen

The game opens full screen from the home screen, and it works without a connection after the first visit.

- **iPhone or iPad:** Open the game in Safari, tap **Share**, then tap **Add to Home Screen**.
- **Android:** Open the game in Chrome, open the menu, then tap **Add to Home screen** or **Install app**.

On an iPhone, the home screen copy keeps its own progress, separate from the one in Safari. To carry a game across, or to another device, open **Settings**, tap **Move your game**, and copy it.

## Keyboard and mouse

| Key | What it does |
| --- | --- |
| Arrow keys, or W A S D | Move the view |
| Mouse wheel, + and - | Zoom |
| R, L, B, P | Draw a run, lifts, buildings, people |
| Enter | Build what you are holding, or go on to the night |
| U, or Ctrl+Z | Undo |
| Space | Pause the day |
| 1, 2 and 4 | Speed of the day |
| Esc | Put down a tool or close a panel |

## Run it yourself

You need [Node.js](https://nodejs.org). The game is built and tested with version 26.

```sh
npm install
npm run dev      # http://localhost:5220/first-chair/
npm run build    # the finished page, in dist/
npm run preview  # http://localhost:5221/first-chair/
npm test         # rules, saves, content and simulated players
```

- `src/sim` holds the game itself. It runs in fixed steps from a seed, so the same choices always give the same day at any speed. It knows nothing about the screen.
- `src/render` draws the mountain with WebGL 2, and `src/ui` holds the buttons, panels and touch handling.
- `src/audio` makes every sound and tune as it plays. There are no recordings.
- `tools/bots` plays whole games with four kinds of simulated player: careless, sensible, expert, and one that repeats the same plan. For example: `npm run bots -- --days=48 --who=sensible`.
- `tools/play` plays the real page by touch with Playwright. Start `npm run dev`, then run `node tools/play/behaviour.mjs first phone`. It needs `npx playwright install chromium webkit` once.
- `tools/art` draws the pictures. See [CREDITS.md](CREDITS.md).

Every merge to `main` is tested, built and published by GitHub Actions.
