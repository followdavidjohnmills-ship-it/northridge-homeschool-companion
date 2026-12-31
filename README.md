# Northridge Homeschool Companion

A homeschool planner and print studio for parents. It works with any curriculum and any
style of homeschool: The Good and the Beautiful, Saxon, Singapore, Charlotte Mason, co-ops,
Paige, or your own mix.

This is its own project. It shares no code, data or deployment with Paige.

## What is in Phase 1

- **Two minute setup.** Pick a family rhythm (Structured, 4 Day Week, Loop Schedule,
  Charlotte Mason / Relaxed, Co-op Mix), add kids by nickname and avatar, tap the subjects
  you teach. Add a curriculum from the list or type any name. Lessons can be open ended,
  numbered, typed or pasted, or read from a photo of a workbook table of contents.
- **Today.** One checklist per child. One tap to check off, one tap for attendance.
  **Life Happened** slides unfinished lessons forward. **Snap Work Sample** saves a photo
  to the portfolio by child, subject and date.
- **Week and loop planner.** Drag lessons between days (press and hold on a phone).
  Loop subjects take turns and only move on when one gets done.
- **Print Studio.** Daily clipboard checklist, weekly fridge schedule, reading log, field
  trip log, attendance and portfolio summary, and practice sheets (math drills, copywork,
  writing prompts). Every page is black line work on white for US Letter.
- **Portfolio.** Attendance counter and calendar, optional hours, book log, field trips,
  work sample gallery. CSV exports and a full backup file.
- **Make a Lesson.** Turn a photo or PDF of a page, a quick check, a book chapter or any topic
  into a lesson: goal, short teach section, guided and independent practice, a check, an answer
  key and a printable version. The parent approves it before the child sees it, one tap puts it on
  Today, and results go to the portfolio. See `docs/make-a-lesson-handoff.md`.

- **Four views of the schedule.** Board (To do, Doing, Done), Day by the clock, Week by child and Month.
  Each child has a card color and each subject a picture, or a photo of the family's own book.
  Cards drag between columns, run a timer, and lessons can carry a checklist and a note.
- **Bookshelf.** Books with a reading plan show up on the board, get a finish date, and move to the
  shelf and the Portfolio book log when they are done.
- **Taking turns.** A chore can pass to a different child each week.
- **Sample family.** On the first screen, for looking around. `VITE_DEMO=1 npm run build` opens in it.
- **Rewards.** Chores, routines and one time errands with coins. Finished lessons earn coins too, and
  each child spends them on rewards the parent sets. Avatars climb the Northridge mountain as the day
  gets done. Coins are saved on each finished lesson, so changing a value never changes a balance.
- **Finish dates.** Give numbered lessons a last number and More shows how far along the subject is,
  the day it finishes, and a warning when that is after the last day of school.
- **Free tests.** Links to Paige's free placement test and keeps the grade a parent picks for each
  subject. The link carries only where it was tapped.

## The real app: accounts and sync

`server/` holds the standalone app: family accounts, live sync between devices, children's devices,
password resets, a staff page and account deletion. It carries its own name and icon and is not
connected to any Northridge system. See `server/README.md`. The GitHub Pages preview has no server and
keeps everything on the device, as before.

## Rules this app follows

- **Children:** nickname and avatar only. The app never asks for a child's real name,
  birthday, address, school or photo. The avatar set is balanced: four boys, four girls,
  four neutral. The printed summary leaves a blank line for the parent to hand write a
  legal name if an evaluator needs one.
- **Parent owned data:** everything is stored on the parent's own device (browser storage
  for records, IndexedDB for photos). The preview has no account and no tracking. The photo reader
  runs on the device too. The one server call is Make a Lesson (`worker/`), which sends a lesson
  request and gets a lesson back. It never sends a child's nickname or details, and it keeps no
  uploads and no lessons, only a monthly count per family.
- **No payment wall in v1.** See "Selling it later" below.
- **No invented state rules.** The summary is a clean record of what the family logged.
  It does not claim to satisfy any state's law.

## Run it

```
npm install
npm run dev       # local development
npm run build     # production build in dist/
```

Pushing to `main` builds the site and publishes it to the `gh-pages` branch through
`.github/workflows/deploy.yml`. GitHub Pages serves that branch at
https://followdavidjohnmills-ship-it.github.io/northridge-homeschool-companion/
The build uses relative paths, so `dist/` also works on Cloudflare Pages or inside an
iPhone app wrapper without changes.

## Where things live

| File | What it does |
| --- | --- |
| `src/store.js` | The data model, scheduling, Life Happened, loop queue, exports |
| `src/data.js` | Rhythms, curriculum list, subject ideas, copywork and prompts, Northridge links |
| `src/pages/` | Setup, Today, Week, Print Studio, Portfolio, More |
| `src/print/Sheets.jsx` | Every printable page |
| `src/print/practice.js` | Math problem generator |
| `src/print.css` | Print layouts and the `@page` rules |
| `src/avatars.jsx` | The twelve avatars |
| `src/photos.js` | On device photo storage |
| `src/pages/Lessons.jsx` | Make a Lesson: the four ways in, review, hand-off to Today |
| `src/lessons/` | Lesson server calls, the child's player and quick check, the name cover tool, samples |
| `src/print/LessonSheet.jsx` | The printable lesson and answer key |
| `worker/` | The Make a Lesson server (Cloudflare Worker): Claude call, limits, no storage |
| `tests/make-a-lesson.mjs` | End to end test of Make a Lesson |

## Selling it later

Nothing in v1 checks for payment. To sell it as an annual family pass or a monthly
subscription (Shopify, or the EMA marketplace), the natural seam is one `entitlement`
check at app start: a pass code or signed link from the store unlocks the app, and the
check lives in one place (`src/App.jsx`). Data stays on the device either way, so no
family data has to move when a paywall is added.

## Phase 2 (iPhone app)

The web app is already built to be wrapped: relative asset paths, one optional server call, safe
area padding, a web manifest and touch sized controls. Open decisions are listed in the
project hand off notes.
