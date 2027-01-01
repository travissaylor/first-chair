# Credits

Everything in First Chair was made for it, in this repository. It uses no artwork, sound, font or text from anywhere else.

| What | How it was made | Where |
| --- | --- | --- |
| The mountains, snow, sky and weather | Drawn live by shaders from a generated height map | `src/render` |
| Lifts, houses, trees, skiers and animals | Modelled as distance fields and rendered to sheets | `tools/art`, `src/art` |
| Icons, faces and badges | Drawn as vector shapes in code | `src/ui` |
| The lettering | A typeface drawn for the game | `tools/make_font.py`, `src/ui/font/chair.woff2` |
| Music and sounds | Synthesized as the game plays | `src/audio` |
| Names, stories and letters | Written for the game. The people are invented | `src/sim` |

Small text uses the font your device already has.

The game has no runtime dependencies. [Vite](https://vite.dev), [TypeScript](https://www.typescriptlang.org), [Vitest](https://vitest.dev), [Playwright](https://playwright.dev) and [sharp](https://sharp.pixelplumbing.com) are used to build, test and photograph it.
