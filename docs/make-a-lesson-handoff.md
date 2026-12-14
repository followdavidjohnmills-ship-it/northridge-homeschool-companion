# Make a Lesson: hand-off notes

December 14, 2026

## What it does

A new **Lessons** tab. A parent makes a lesson four ways:

1. **From a page.** Take a photo or upload a photo or PDF of a worksheet or workbook page. A
   "Cover a name" tool lets the parent black out a name before anything is sent.
2. **Quick check.** The app writes a 5, 8 or 10 question multiple choice check for a subject and grade.
   The child takes it on the device (no right or wrong shown during the check). The app scores it by
   skill, shows the parent the weakest skill, and makes a lesson that reteaches it, aimed at the
   actual mistakes.
3. **From a book.** Title, author, chapter or pages, and an optional page photo. The lesson has 4 to 8
   vocabulary words, 3 to 5 talk questions, a short activity and the quiz.
4. **Your own topic.** Any topic, grade and time (15, 20, 30 or 45 minutes).

Every lesson has an "I can" goal (for example "I can explain how gas pressure makes a volcano erupt"), a short teach section, guided practice (with hints), independent practice,
a 3 to 5 question check, an answer key for the parent, tips for the parent, and an activity or talk
questions where they fit.

Then:

- **The parent reviews it first.** New lessons land in "Waiting for your review" with the answer key
  showing. Nothing reaches the child until the parent taps Approve.
- **One tap adds it to the child's Today**, which is also the week plan. Or pick another day. On Today
  it has a Start button. Life Happened moves it to the next school day like any other lesson.
- **The child's view** goes Learn, Try it together (hint and answer buttons), Your turn (answers stay
  with the parent), Activity or Talk about it, then the Check one question at a time with feedback.
- **I can self check.** At the end the child sees the I can goal again and taps I can do it, Almost
  or Not yet. The printed lesson has the same three circles to color.
- **Results feed the portfolio.** Finishing marks the lesson done on Today, counts the day for
  attendance, and adds the score to the new Portfolio > Lessons tab. Quick checks are listed there
  too. Finished lessons appear in the daily activity log on the printed Attendance and Portfolio
  Summary, with the score.
- **Print Studio > Made Lesson** prints it in black line art on US Letter, with room to work, answer
  bubbles for the check, and the answer key on its own page.

## Privacy

- **Children:** the request never includes a child's nickname, avatar or anything else about them. It
  carries the grade, subject, time, the topic or book, an optional note, and any page the parent
  uploads. If a parent types a child's nickname into a box (for example "help Scout with fractions"),
  the app swaps it for "my child" before sending. The AI is told to ignore any name it sees on a page
  and never to put a name in a lesson.
- **Uploads:** photos are shrunk on the device to 1568 pixels on the long side and the covered copy is
  sent once to Claude to make the lesson. Our server never writes them anywhere, and the app does not
  keep them either. The page itself goes to Anthropic's Claude API for that one request.
- **Records:** lessons, results and everything else stay on the family's device, as before. The server
  keeps only counters: lessons used per family per month, and requests per day. The family is known
  only by a random code made on the device, not tied to any person. Network addresses are only kept as
  a short daily hash for the per-address cap.

## Cost per lesson

From Anthropic's current prices (per million tokens: Claude Haiku 5.5 $0.10 in and $0.50 out, Claude
Sonnet 5.5 $2 in and $10 out). Token counts are estimates from the real prompt, the real schema and a
full length lesson. The app records the actual cost of every lesson from the API's own token count,
shown at the bottom of the lesson review, so real numbers replace these after the first lessons.

| Way in | Haiku 5.5 (default) | Sonnet 5.5 |
| --- | --- | --- |
| Your own topic | $0.0010 | $0.021 |
| From a book | $0.0012 | $0.024 |
| From a page, 1 photo | $0.0013 | $0.026 |
| From a page, 3 photos | $0.0018 | $0.036 |
| From a page, 10 page PDF (the most allowed) | $0.0049 | $0.097 |
| Quick check plus its lesson | $0.0015 | $0.030 |

A family making all 20 lessons in a month costs about 2 to 10 cents on Haiku, or about 40 cents to
$2 on Sonnet. The whole service is capped at 1,500 lessons a day, so the most it can spend in a day is
about $7.50 on Haiku (if every lesson were a 10 page PDF) or about $150 on Sonnet. Set a monthly spend
limit in the Anthropic console as a second safety net.

**Model:** Haiku is the default because it is very cheap. It has not been tried on real lessons yet
(no API key here). Before families use it, make 10 or so real lessons on Haiku and on Sonnet and
compare. Switching is one setting (`MODEL` in `worker/wrangler.toml`).

## Limits and settings

In `worker/wrangler.toml`:

- `MONTHLY_LIMIT` 20 lessons per family per month. `CHECK_LIMIT` 20 quick checks.
- `GLOBAL_DAILY_LIMIT` 1,500 a day for the whole service. `IP_DAILY_LIMIT` 60 a day per network address.
- `ALLOWED_ORIGINS` the sites allowed to call it (the GitHub Pages preview and local testing).
- A lesson that fails is not counted.

**Paid pass, later:** set a `PASS_SECRET` on the Worker and have the store issue a signed pass
(`payload.signature`, HMAC SHA-256, payload `{ fam, exp }`). The app sends it as `X-Pass` and the family
gets `PASS_LIMIT` (200) instead. Without `PASS_SECRET` every family gets the free amount.

## Switching it on

The preview runs Make a Lesson in **sample mode** until these are done. Sample mode shows a labelled
sample lesson and a sample quick check so the whole flow can be tried.

1. In Cloudflare (Northridge account suggested; it is a separate Worker called `nhc-lessons` and does
   not touch Paige), create an API token from the **Edit Cloudflare Workers** template.
2. In this GitHub repo, Settings, Secrets and variables, Actions, add three secrets:
   `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, and `ANTHROPIC_API_KEY` (a Claude API key from the
   Anthropic console, on an account with billing).
3. Run **Deploy lesson server** under Actions. Its summary shows the Worker's address.
4. Add a repository **variable** `LESSON_API` with that address and re-run **Deploy preview**.

## Not done yet

- No editing a lesson or asking for a new version ("make it easier"). Today it is approve or delete.
- Free response work is checked by the parent with the answer key; only the multiple choice check is
  scored on the device.
- PDFs over 10 pages are refused; the parent uploads just the pages needed.
- Lesson quality depends on the model and has only been tested with a stand-in. The parent review is
  the safety net.
- The usage number on the Lessons page counts per device. A family on two devices has two allowances
  until the paid pass ties them together.

## Tests

`tests/make-a-lesson.mjs` runs the built app against the Worker (`wrangler dev`) and a stand-in for
Claude that records every request. 47 checks at laptop and phone sizes (42 before the I can change, also run at iPad size), including: the review
step comes first, no nickname is ever sent, a typed nickname is swapped out, a covered name arrives
blacked out, photos are shrunk, uploads are not kept, the monthly limit stops at 20, and a failed
lesson is not counted.
