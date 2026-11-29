# TOEFL Practice Toolkit

A browser-based TOEFL practice site that students in my grade use for daily preparation. It has four modules that copy the format of the real test:

| Module | What it does |
|---|---|
| **Fill in the words** | Short academic paragraphs with missing letters. Timed. Wrong words go to a review list and can be exported to Anki. |
| **Reading** | Daily-life and academic passages shown next to the questions, with a countdown, an explanation for every option and a short summary of each passage. |
| **Build a sentence** | Drag word chips into slots to answer a prompt. Includes distractor chips and grammar notes. |
| **Listen & repeat** | The browser reads each sentence aloud, pauses, then records the student repeating it. Speech recognition scores the attempt, and missed sentences are saved for review. |

**Try it:** open the site and choose **Try the demo**. The demo uses original sample questions that I wrote for it, and every feature works the same way as in the full version.

## How it works

- **No server and no accounts.** It is a static site hosted on GitHub Pages. All progress is stored in the browser (`localStorage`), and users can export or import a backup file to move between devices.
- **Browser APIs:** the Web Speech API (`speechSynthesis` for reading aloud, `SpeechRecognition` for scoring), `MediaRecorder` for playback of the student's own recording, and Shadow DOM so the four modules can share one page without style conflicts.
- **Encrypted question bank.** The full bank is only for students in my grade. It is compressed and encrypted with AES-256-GCM, using a key derived from a shared class passcode with PBKDF2-SHA256. The browser decrypts it locally with the Web Crypto API. Without the passcode, the file in this repository cannot be read.
- **Validated restores.** Backup files are checked on import. Only entries that match the current question bank are kept, numbers are re-typed, and text shown in the page is taken from the bank, so an edited backup cannot inject code or break a page.
- **Separate demo storage.** The demo saves its progress under its own keys, so it never mixes with a student's real records.

## Repository layout

```
index.html          page shell, styles and module templates
boot.js             passcode screen, decryption, loads the right app
app.js              application code (all four modules)
app-demo.js         generated from app.js by tools/build.mjs (do not edit)
data/demo.json      original sample questions
data/bank.enc.json  encrypted full question bank
tools/build.mjs     encrypts the bank, generates app-demo.js, bumps version numbers
tools/extract-from-html.mjs   pulls the bank out of the older single-file HTML version
private/            plaintext bank (git-ignored, never committed)
```

## Updating

```bash
node tools/build.mjs --pass "class passcode"   # after changing private/bank.json or app.js
git add -A && git commit -m "Update question bank" && git push
```

Running the build again with a new passcode changes the passcode. The passcode must be at least 12 characters, because the encrypted file is public and could be attacked offline. Four random words plus a number works well. If only the code changed, run `node tools/build.mjs` without `--pass`, and the existing encrypted bank is kept.

## Development

Designed and maintained by Joe. I built it with Claude as an AI pair-programmer.
