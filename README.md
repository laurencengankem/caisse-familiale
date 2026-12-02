# Caisse familiale

A lightweight family contribution management application built with a static frontend hosted on **GitHub Pages** and a **Cloudflare Worker** backend. Data is stored in **Cloudflare Workers KV**.

The application provides a password-protected dashboard for viewing and managing contributions. It automatically creates a backup of the JSON document before every successful update.

## Features

- Password-protected access with an 8-hour session.
- Dashboard displaying the total amount collected.
- List of registered members and contribution history.
- Contributions sorted by date, newest first.
- Pagination for contribution history.
- Add new contributions.
- Delete existing contributions with a confirmation prompt.
- Automatic backup before every update.
- Responsive interface for desktop and mobile devices.

## Architecture

The application consists of two main components:

- Frontend: static HTML, CSS, and JavaScript application hosted on GitHub Pages (`index.html`, `app.js`, `style.css`).
- `worker/`: Cloudflare Worker API responsible for authentication, backup creation, and JSON updates, backed by a Workers KV namespace.

### Data flow

1. The user opens the GitHub Pages application.
2. The user authenticates with the shared editor password.
3. The frontend receives a signed session token from the Cloudflare Worker.
4. The frontend retrieves and displays the JSON data stored in KV.
5. When a contribution is added or deleted, the frontend sends the updated data to the Worker.
6. The Worker copies the current document to a backup key before writing the new one.

## 1. Create the Cloudflare KV namespace

```bash
cd worker
npm install
npx wrangler login
npx wrangler kv namespace create CAISSE_KV
```

Copy the `id` printed by the command into `worker/wrangler.toml`:

```toml
[[kv_namespaces]]
binding = "CAISSE_KV"
id = "YOUR_NAMESPACE_ID"
```

### Seed the initial document (optional)

Create a local JSON file, for example `caisse.json`:

```json
{
  "membres": [],
  "cotisations": []
}
```

Then write it to KV:

```bash
npx wrangler kv key put --namespace-id=YOUR_NAMESPACE_ID --remote "data" --path "caisse.json"
```

If the `data` key does not exist yet, the Worker treats the document as empty (`{ "membres": [], "cotisations": [] }`) instead of failing.

## 2. Deploy the Cloudflare Worker

### Configure Cloudflare secrets

```bash
npx wrangler secret put EDITOR_PASSWORD
npx wrangler secret put SESSION_SECRET
```

| Secret | Description |
|---|---|
| `EDITOR_PASSWORD` | Shared password used to access the application |
| `SESSION_SECRET` | Random secret used to sign session tokens |

Use a strong, unique editor password (at least 16 characters recommended).

Generate a session secret with:

```bash
openssl rand -base64 48
```

### Configure the Worker

Open `worker/wrangler.toml` and check the non-secret variables:

| Variable | Description |
|---|---|
| `ALLOWED_ORIGIN` | Exact origin of the GitHub Pages website |
| `BACKUP_PREFIX` | Prefix used to name backup keys in KV |

The `ALLOWED_ORIGIN` value must match the GitHub Pages website origin exactly.

For example, if your website is:

`https://USERNAME.github.io/REPOSITORY-NAME/`

the origin is:

`https://USERNAME.github.io`

Do not include the repository name or trailing slash in `ALLOWED_ORIGIN`.

### Deploy

Run:

```bash
npm run deploy
```

After deployment, copy the Worker URL.

Example:

`https://google-drive-json-editor-api.YOUR-SUBDOMAIN.workers.dev`

Keep this URL for the frontend configuration.

## 3. Configure and publish GitHub Pages

Open `app.js` and find the API configuration:

```javascript
const API_BASE =
  "https://REPLACE-WITH-YOUR-WORKER.workers.dev";
```

Replace it with your actual Cloudflare Worker URL.

### Publish the frontend

1. Create a GitHub repository, for example `caisse-familiale`.
2. Make sure `index.html`, `app.js`, and `style.css` are in the repository root.
3. Open the repository's **Settings → Pages**.
4. Under Build and deployment, select **Deploy from a branch**.
5. Select the `main` branch and `/ (root)` folder.
6. Save the configuration.

Your application should become available at:

`https://USERNAME.github.io/REPOSITORY-NAME/`

Make sure the Worker `ALLOWED_ORIGIN` value matches:

`https://USERNAME.github.io`

## 4. Application usage

### Login

1. Open the GitHub Pages website.
2. Enter the shared editor password.
3. The application requests a signed session token.
4. Once authenticated, the dashboard loads the JSON data from KV.

Sessions expire after 8 hours.

### Dashboard

The dashboard displays:

- Current cash balance, calculated from all contributions.
- Number of registered members.
- Total number of contributions.
- Contribution history.

### Add a contribution

1. Select a member.
2. Choose the contribution date.
3. Enter the amount in FCFA.
4. Click **Enregistrer la cotisation**.

The application generates a new contribution ID and sends the updated JSON document to the Worker.

Before updating the stored document, the Worker creates a backup in KV.

### Delete a contribution

1. Locate the contribution in the history table.
2. Click **Supprimer** in the Actions column.
3. Review the confirmation prompt, which displays the member, date, and amount.
4. Confirm the deletion.

If the user cancels, no changes are made.

If the deletion is confirmed, the application sends the updated JSON document to the Worker. The Worker creates a backup before updating the stored document.

If the backup or update operation fails, the application reports the error instead of displaying the deletion as successful.

### Refresh data

Click **Actualiser** to retrieve the latest JSON data from KV.

## 5. Backup strategy

Every update, whether adding or deleting a contribution, follows this process:

1. The frontend sends the complete updated JSON document to the Worker.
2. The Worker copies the current `data` key to a new key named `<BACKUP_PREFIX>-<timestamp>`.
3. The Worker writes the new document to the `data` key and updates `modifiedTime`.
4. The frontend displays the result.

If no document exists yet, no backup is created on the first write.

**Note:** Backups accumulate over time as separate KV keys. Periodically list and delete old backup keys if needed:

```bash
npx wrangler kv key list --namespace-id=YOUR_NAMESPACE_ID --remote --prefix "json-backup-"
npx wrangler kv key delete --namespace-id=YOUR_NAMESPACE_ID --remote "KEY_NAME"
```

## 6. Security considerations

- Never commit passwords or session secrets to GitHub.
- Store all sensitive credentials as Cloudflare Worker secrets.
- The editor password protects access to the API, not the public availability of the GitHub Pages website.
- Anyone who knows the shared password can access and modify the same JSON document.
- A shared password does not identify individual users or provide individual access revocation.
- The Worker validates the browser's `Origin`, but CORS is not authentication.
- Access is controlled by the editor password and signed session token.
- The session token is stored in browser `sessionStorage` and expires after 8 hours.
- Consider adding Cloudflare rate limiting to `POST /api/login` to reduce password-guessing attempts.
- Avoid storing highly sensitive personal or financial information in this application without additional security controls.
- Workers KV is eventually consistent globally: a write can take up to ~60 seconds to propagate to all edge locations. For a low-traffic, single-document app this is rarely noticeable, but keep it in mind if multiple people write near-simultaneously.
- Review Cloudflare's free-tier usage limits before relying on the application for larger workloads.

## 7. Troubleshooting

| Error | Possible cause | Recommended action |
|---|---|---|
| CORS error | Incorrect allowed origin | Verify `ALLOWED_ORIGIN` and the frontend URL. |
| Worker 401 | Invalid password or expired session | Log in again and verify `EDITOR_PASSWORD` and `SESSION_SECRET`. |
| JSON parse error | Invalid JSON document | Check the JSON syntax, including commas, quotes, and brackets. |
| Empty dashboard on first load | No `data` key in KV yet | Seed the `data` key as described in section 1, or add a contribution to create it. |
| Changes not visible | Browser cache, stale frontend data, or KV propagation delay | Force a refresh with `Ctrl + Shift + R`, click **Actualiser**, or wait a few seconds. |

## 8. API endpoints

All API endpoints are served by the Cloudflare Worker.

| Method | Endpoint | Authentication | Description |
|---|---|---|---|
| `GET` | `/api/health` | Public | Checks whether the Worker is running. |
| `POST` | `/api/login` | Password | Authenticates the editor and returns a signed session token. |
| `GET` | `/api/verify` | Bearer token | Checks whether a session token is still valid, without returning data. |
| `GET` | `/api/json` | Bearer token | Retrieves the JSON document and its modification time. |
| `PUT` | `/api/json` | Bearer token | Creates a backup and updates the stored JSON document. |

### Login request

```json
{
  "password": "YOUR_EDITOR_PASSWORD"
}
```

Successful authentication returns a signed session token with an 8-hour validity period.

### Retrieve JSON

Request:

```http
GET /api/json
Authorization: Bearer YOUR_SESSION_TOKEN
```

Example response:

```json
{
  "data": {
    "membres": [],
    "cotisations": []
  },
  "modifiedTime": "2026-12-02T21:17:00.838Z"
}
```

### Update JSON

Request:

```http
PUT /api/json
Authorization: Bearer YOUR_SESSION_TOKEN
Content-Type: application/json
```

Body:

```json
{
  "data": {
    "membres": [],
    "cotisations": []
  }
}
```

The Worker creates a backup before updating the stored JSON document.

## 9. Project structure

```text
caisse-familiale/
│
├── index.html
├── app.js
├── style.css
├── auth.js
├── projets.html
├── projet-complexe-scolaire.html
├── projet-creche-airbnb.html
├── projet-chambres-salle-fete.html
│
├── worker/
│   ├── src/
│   │   └── index.js
│   ├── package.json
│   └── wrangler.toml
│
└── README.md
```

### Projects pages

`projets.html` lists the family's side projects; each links to a dedicated
page for its business plan. These pages reuse the dashboard's session
token (`auth.js` redirects to `index.html` if there is no valid session,
checked against the Worker's `GET /api/verify` endpoint). Business plan
content is added progressively to each `projet-*.html` page.

## License

This project is provided as a personal application for managing family contributions. Add a license file if you intend to distribute or reuse the project publicly.
