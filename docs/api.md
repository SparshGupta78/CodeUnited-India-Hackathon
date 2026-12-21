# BriefReady API

The browser uses same-origin JSON over `/api`. Send `Content-Type: application/json` for every write, including logout and delete. All project and notification endpoints require the session cookie. Requests use a 1 MB JSON body limit. Errors return an `error` string.

| Method | Path                        | Purpose                                                                                                                                                 |
| ------ | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/api/health`               | Ping the database                                                                                                                                       |
| GET    | `/api/session`              | Current user or null and the AI availability flag                                                                                                       |
| POST   | `/api/preview`              | Check a message up to 10,000 characters and return findings without logging in or saving a project. Limited to 12 per minute.                           |
| GET    | `/api/notifications`        | Latest update per active project, sorted newest first. Returns up to 20 items, total unread count and `asOf`.                                           |
| PATCH  | `/api/notifications`        | Mark an update read with `{id}` or all active updates through a timestamp with `{through: asOf}`. Returns 204.                                          |
| POST   | `/api/auth/register`        | Create an account with name, email and a password of 12 to 128 characters                                                                               |
| POST   | `/api/auth/login`           | Sign in with email and password                                                                                                                         |
| POST   | `/api/auth/logout`          | Revoke the current session, body `{}`                                                                                                                   |
| GET    | `/api/projects`             | List 12 projects per page, newest update first. Optional `page`, `archived` and `query` parameters. Search matches a literal title or client substring. |
| POST   | `/api/projects`             | Save a draft or run and persist a review                                                                                                                |
| GET    | `/api/projects/:id`         | Fetch the source, analysis and editor state                                                                                                             |
| PATCH  | `/api/projects/:id`         | Update title, client or archive flag                                                                                                                    |
| PUT    | `/api/projects/:id/request` | Replace the source and generate a new review using `{version, request}`                                                                                 |
| PUT    | `/api/projects/:id/editor`  | Save validated edits and return the new version                                                                                                         |
| DELETE | `/api/projects/:id`         | Permanently remove the project with `{version}`                                                                                                         |

## Project input

Send a nonempty `title`, a `client` string that may be empty, the original `message` and a `mode`. A message is limited to 10,000 UTF-16 code units. The supported modes are `draft`, `standard` and `ai`. Drafts may omit text by passing an empty message. AI requests also require `consent: true` and a configured server key.

New documents start at version 1. Every update or delete requires the version returned by the last successful read or write. A stale version returns 409. The client retains unsaved edits so the user can copy them before reloading. Other accounts receive 404 for a private project. Expired or invalid sessions return 401.

The editor request includes the current version, tone, format and arrays of row and question changes. See `editorChanges` in `lib/projects.ts` and the validation schema in `server/projects/schemas.ts`. The server reconstructs each entry from its stored source record. User additions carry a separate manual identifier and label.

Notification state is stored alongside its project. Reading notifications leaves the project version and modification date unchanged. A new draft, review or checklist completion replaces the previous update. Archiving hides the update and deleting the project removes it.

## Database

- `users` has a unique normalized email index. The API omits password hashes.
- `sessions` has a token digest as the primary key, an owner reference and a TTL index on expiry. Request handling also checks expiry.
- `projects` stores the original text, review, editable state, owner, timestamps, version and derived list statistics together. A compound index supports owner, archive state and update order.

MongoDB creates the collections and indexes at startup. The project list omits the original message and full review. Credentials and request bodies are excluded from application error logs.
