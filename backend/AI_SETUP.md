# SmartCure Q — AI setup and safe demo data

## 1. Enable live Anthropic AI

1. Create an API key in your Anthropic Console. Keep it private; never put it in frontend JavaScript or commit it.
2. For local development, copy `.env.example` to `.env` and set `ANTHROPIC_API_KEY` and a fresh `JWT_SECRET`.
3. In Render, open the **backend Web Service → Environment → Add Environment Variable** and add:
   - `ANTHROPIC_API_KEY` = your Anthropic API key
   - `AI_MODEL` = `claude-haiku-5-5`
   - `JWT_SECRET` = a new, unique, long random secret (do not reuse a previously shared one)
4. Save changes and redeploy/restart the backend service.
5. From the backend folder, run `npm run test:ai` locally with a valid key. This tests the key and model; it does not change Render settings.

The application intentionally falls back to rule-based triage if the key is absent or the API call fails. The UI should describe that request as rule-based, not live AI.

## 2. Add synthetic consultation history for a local demo

Run `npm run seed:demo` in a local development database. The script creates a dedicated synthetic demo patient and completed consultations for each doctor. Synthetic rows are marked internally and predictions report `demo data` when they use them.

Do not run the seeder against production or a database containing real patient records. It refuses to run when `NODE_ENV=production`.

Remove the demo rows later with `node seedAIDemoData.js --remove` (from the backend directory). The demo rows are synthetic and must be described as demo data during a presentation.

## 3. Tests

From the backend directory:

```sh
npm test
npm run test:ai
```

`npm test` checks the rule-based keyword fallback and prediction calculations. `npm run test:ai` requires a valid Anthropic key and network access.

## 4. Protect credentials and patient data

Never share `.env`, SQLite database files, database backups, or production exports. They may contain signing secrets and patient information. The project `.gitignore` excludes `.env` and `database/*.db`; keep those exclusions. If a JWT secret or API key has ever been shared, rotate it in the relevant service and update Render/local environment variables. A JWT secret rotation invalidates existing login tokens, so users may need to sign in again.
