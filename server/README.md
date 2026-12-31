# Homeschool Companion, the real app

One Cloudflare Worker serves the site and keeps the accounts. It makes its own storage on the first
deploy, so there is no database to create.

## Put it live

Either add these to the repository (Settings, Secrets and variables, Actions) and run **Deploy the app**:

| Kind | Name | What it is |
| --- | --- | --- |
| Secret | `CLOUDFLARE_API_TOKEN` | A token from the "Edit Cloudflare Workers" template |
| Secret | `CLOUDFLARE_ACCOUNT_ID` | The Cloudflare account it should live in |
| Secret | `APP_ADMIN_KEY` | A long random key for the staff page, 16 characters or more |
| Variable | `SUPPORT_EMAIL` | Shown in the privacy policy, terms and help. Required |
| Secret | `RESEND_API_KEY` | Optional. Turns on password reset emails |
| Variable | `EMAIL_FROM` | Optional. The address those emails come from |

Or from a computer signed in to Cloudflare: `VITE_SUPPORT_EMAIL=you@example.com npm run deploy`, then
`cd server && npx wrangler secret put ADMIN_KEY`.

## A test copy

Add `VITE_TESTING=1` to the build. The first screen says it is a test version and search engines are
told to stay out. The support email can be a placeholder.

## How it works

- **Password.** Stretched in the browser (PBKDF2, 600,000 rounds). The server stores a salted hash of the result and never sees the password. Eight wrong tries lock the account for 15 minutes.
- **Getting back in.** A recovery code shown at sign up, a reset email when email is on, or a one day link from staff. Any reset signs every device out.
- **Sync.** The plan is stored as small records. Devices send only what changed and get only what is newer. The last change to a record wins. Work done offline goes up later.
- **Children's devices.** Joined with a one time code. The server refuses anything from them except checking things off.
- **Staff page.** `/#staff`. Emails, dates, reset links, on and off, delete. It never shows a family's plan.
- **Deleting.** Removes the account and all its records at once. Cloudflare can hold point in time recovery copies for up to 30 days.
- **Photos.** Not synced. They stay on the device that took them.

## Test it

`npm run build:app`, start the server with the command at the top of `tests/accounts.mjs`, then `node tests/accounts.mjs`.
