# BriefReady

BriefReady is a full-stack workspace for freelancers and studios. Create an account, save a client request and turn it into a source-linked brief, a deliverables checklist and a reply. Projects start empty and belong to the signed-in account.

## Project team

**Team SDLC** built BriefReady for the CodeUnited India Hackathon. The team members are Sparsh Gupta, Aryan Thakur, Bhaskar Kumar and Shresth Singh.

[View the project on GitHub](https://github.com/SparshGupta78/CodeUnited-India-Hackathon)

## Run locally

Use Node.js 22.12 or newer, npm and a running MongoDB instance. The repository includes a lockfile. The default MongoDB URI is `mongodb://127.0.0.1:27017/briefready`.

```sh
npm ci
npm run dev
```

Open [the workspace](http://127.0.0.1:3000/workspace), select **Create account** and choose **New project**. You can save a draft with just a project name. To run a review, paste the original message and select **Review request**.

Use the npm scripts to run both Next.js and Express on one port. Running Next.js alone skips the API. If MongoDB is unavailable, startup fails with a database error. The app never switches to hardcoded project records.

## Backend configuration

The private configuration file is `server/.env`. If it is missing in a fresh checkout, copy `server/.env.example` to `server/.env`. Environment variables set by the host take precedence. Restart the server after editing the configuration.

| Setting          | Purpose                                                                                                                 |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `MONGODB_URI`    | MongoDB connection string including the database name                                                                   |
| `HOST`, `PORT`   | Listening interface and port, defaulting to `127.0.0.1` and `3000`                                                      |
| `APP_ORIGIN`     | Public origin such as `https://briefready.example.com` when using a reverse proxy. Leave blank for direct local access. |
| `OPENAI_API_KEY` | Optional server-only OpenAI API credential. Leave blank for Standard review.                                            |
| `OPENAI_MODEL`   | Responses API model supporting structured output, defaulting to `gpt-4.1-mini`                                          |

Standard review requires no AI credentials or model installation. To enable optional assistance, set `OPENAI_API_KEY` in `server/.env`, restart and reload the workspace. Keep secrets out of Git and client-exposed environment variables.

## Workflow

Visitors can open `/login` or `/signup`, or try their own message at `/#preview` without an account. The preview runs the standard review without saving a project. **Use in a project** temporarily keeps the text in the current tab during sign-in. The editor reads it once and discards transfers older than 15 minutes.

1. Save a named draft or run a review. Client name is optional.
2. Select a quote in **Breakdown** to locate it in the original message. Select an underlined phrase to return to its finding. On a phone, the source opens in a drawer.
3. Edit a **Brief** entry. A linked task also changes in **Checklist** and carries an edit label. Reset restores the original evidence-backed value. Review changes autosave. Wait for **Saved** before leaving.
4. Select, edit and reorder follow-ups in **Reply**. Copy chat or email text. The brief, checklist and reply each have their own copy action. Nothing is sent automatically.
5. Return to **Projects** to search, rename, archive, restore or permanently delete a project. Toggle deck view to flip through your own projects. Editing and rerunning a source request replaces its current review after confirmation.

Use **Reply** to create a single-use link for selected questions. The client needs no account. The link expires after seven days or when replaced, revoked, answered, archived or superseded by another request. Share links use the same origin as the website. For clients on other devices, host the application on a reachable HTTPS domain and set `APP_ORIGIN` accordingly. A localhost link only works on the host computer.

Use **Paste client reply** to compare another message with the existing review. **History** records answers, conflicts and changes. New requests stay separate from confirmed tasks. Readiness counts confirmed and excluded details toward the score. Pricing questions weigh twice as much as ordinary open questions and conflicts weigh three times as much. The percentage describes completeness of the review. It cannot predict delivery time or profit.

**Proposal** saves the fee, timeline, approval criteria, assumptions, optional estimates and payment split. Printing or saving a PDF uses the browser’s print dialog and excludes the private calculator. Use the checklist’s CSV download for other task tools. Press Ctrl K or Command K to open search and review actions.

The notification bell shows the latest update for each active project, with up to 20 shown at once. Drafts, reviews, client answers, follow-ups and completed checklists create updates. Opening one marks it as read and takes you to the project. **Mark all as read** covers all active updates through the last refresh.

## Architecture

- `app/` contains the Next.js App Router pages, layouts, Tailwind styles and responsive components’ styles.
- `components/` contains the React account forms, dashboard, project editor, source navigation, copy controls and autosave hook.
- `lib/` contains the shared TypeScript types, edit serialization, plain-text and Markdown formatters, readiness logic and browser API client.
- `server/core/` handles configuration, MongoDB, error mapping and HTTP guards. Express mounts the API before the Next.js handler.
- `server/auth/` handles registration, Argon2id password verification and opaque HTTP-only sessions. Session tokens are stored as digests in MongoDB with a seven-day expiry. Logout invalidates the active token.
- `server/projects/` validates input with Zod and scopes each query to the current account. Version checks prevent stale overwrites. The editor sends changes separately from server-owned source evidence.
- `server/reviews/` contains the standard English-language analyzer and the optional OpenAI API adapter. Source positions are verified against the exact input. Unsupported AI-only findings remain open for human review.
- `tests/` and `e2e/` contain synthetic test fixtures and automated checks. No fixtures are seeded into the app.
- [API reference](docs/api.md) describes the endpoints and stored records. [Artwork notes](docs/artwork.md) explain the gradient pattern and scroll effect. Fonts come from Fontsource and icons from Lucide.

## Privacy and limits

The server stores project messages, findings and edits in MongoDB until the owner deletes the project. Archiving keeps the data. Keep sensitive information out of client requests. Standard review uses rules on the server. It can miss unusual phrasing, domain-specific work and decisions made in other conversations. Reviewing common English and Hinglish phrases uses pattern matching. Select the sender to omit from a pasted conversation and verify the cleaned text. Speech input is optional and depends on the browser. Skipping a question leaves it open. Definite client answers update readiness, while uncertain replies stay open.

Only a consented AI review sends the message to OpenAI. The adapter requests structured output with storage disabled and a 12-second timeout. A provider failure returns a labelled partial review. See [OpenAI API data controls](https://developers.openai.com/api/docs/guides/your-data) for provider retention. No local model is downloaded.

## Checks and production

```sh
npm run check
npm start
```

`npm run check` runs TypeScript, Vitest, an optimized Next.js build and Playwright. The browser suite uses Google Chrome, a temporary server on port 3118 and the separate local `briefready_e2e` database. Test accounts and their records are removed after the suite. Provider tests use mocked replies. Set `CHROME_CHANNEL` to another installed Playwright channel if necessary. For formatting use `npm run format:check`.

For production use `npm run build` followed by `npm start` on a persistent Node.js host. Stop the development server first when using the same port. Configure HTTPS, an explicit public origin, database access controls, backups and secrets on the host. Authentication supports password registration and sign-in. Email verification and password recovery are outside this build. The rate limiter is per process, so deployments with multiple replicas need a shared rate-limit store.
