# TOEFL Practice Toolkit

A browser-based TOEFL practice site that students in my grade use for daily preparation. It has four modules that copy the format of the real test:

| Module | What it does |
|---|---|
| **Complete the Words** | Short academic paragraphs with missing letters. Timed. Wrong words go to a review list and can be exported to Anki. |
| **Reading** | Daily-life and academic passages shown next to the questions, with a countdown, an explanation for every option and a short summary of each passage. |
| **Build a Sentence** | Drag word chips into slots to answer a prompt. Includes distractor chips and grammar notes. |
| **Listen and Repeat** | The browser reads each sentence aloud, pauses, then records the student repeating it. Speech recognition scores the attempt word by word, and missed sentences are saved for review. |

**Try it:** https://21cis-english-practice.github.io/ — the interface is in English by default; the **中文** button at the top right switches to Chinese.

Question bank (December 2026 update): 151 Complete the Words passages, 266 reading passages (150 daily-life, 116 academic), 100 Build a Sentence items and 108 Listen and Repeat sets (754 sentences). New items are added each month without renumbering old ones, so saved progress carries over; items that appear in a month's set are tagged with that month. The explanations are written in Chinese for my classmates.

## How it works

- **No server and no accounts.** It is a static site hosted on GitHub Pages. All progress is stored in the browser (`localStorage`), and users can export or import a backup file to move between devices.
- **Browser APIs:** the Web Speech API (`speechSynthesis` for reading aloud, `SpeechRecognition` for scoring), `MediaRecorder` for playback of the student’s own recording, and Shadow DOM so the four modules can share one page without style conflicts.
- **Bilingual interface.** `app.js` holds the original Chinese interface. The build script generates the English version from a translation table (`tools/i18n-en.json`, about 760 entries), then checks that no untranslated Chinese is left outside code comments. The site remembers each visitor’s language choice.
- **Validated restores.** Backup files are checked on import. Only entries that match the current question bank are kept, numbers are re-typed, and text shown in the page is taken from the bank, so an edited backup cannot inject code or break a page.

## Repository layout

```
index.html          page shell, styles and module templates
boot.js             loading screen, language choice, loads the right app
app.js              application code (all four modules, Chinese interface)
app.en.js           English interface, generated from app.js (do not edit)
data/bank.json      question bank
data/ui.en.json     English header and module templates, generated
tools/build.mjs     checks the bank, generates the English build, bumps version numbers
tools/i18n.mjs      translation step and the check for untranslated text
tools/i18n-en.json  Chinese → English translation table
tools/extract-from-html.mjs   pulls the bank out of the older single-file HTML version
```

## Updating

```bash
node tools/build.mjs        # after changing the question bank or app.js
git add -A && git commit -m "Update" && git push
```

## Development

Designed and maintained by Joe. I built it with Claude as an AI pair-programmer.
