# SpeakWell

An English vocabulary and speaking website for Khmer speakers, built with React. 24 topics, 5 levels, 48 lessons, 720 expressions, with Khmer for every sentence.

It is a front-end only app. There is no server, database or Docker.

## Run it

You need Node.js 22 or newer.

```bash
npm install
npm run dev
```

Then open http://localhost:5173. The "install" button and offline mode only work in the built site.

## Put it online

```bash
npm run build
```

Upload the `dist` folder to any static host, such as Netlify, Vercel or GitHub Pages. Use HTTPS, because browsers only allow the microphone there.

## Folders

```
src/pages/        One file per screen or group of screens
src/components/   Layout and shared pieces; components/ui/ is shadcn/ui style
src/lib/          Saved progress, speech, translations (km.ts holds the Khmer)
public/           App icons, manifest and offline support (sw.js)
src/shared/       Listening tracks, quiz builder, spaced repetition, speaking and writing checks, role-plays
content/          The lessons as plain text. See content/README.md
```

After editing a lesson, run `npm run content`. It checks the lessons and rebuilds `src/shared/content.json`. `npm test` checks the learning logic.

## Good to know

- Listening plays each lesson as one spoken track: word, meaning, sentence, conversation and time to repeat. It uses a Khmer voice only if the device has one. Phones may stop speech when the screen locks, so the page keeps the screen on.
- Today's plan picks five words a day and fixes them until midnight.
- Progress is saved in the browser with localStorage. Learners can move it to another device with Settings > Backup.
- Writing shows every full sentence of any lesson, and all its exercises stay on that page. Saved sentences and stories are kept with the rest of their progress.
- The site opens in light mode. Learners can choose dark, or match their device, in Settings.
- Audio uses the voices built into the browser. Speech to text works in Chrome, Edge and Safari.
