# SmartCure Q - how to run it (no experience needed)

## 1. Run it on your computer
1. Install Node.js (the LTS version) from https://nodejs.org
2. Open a terminal in the `backend` folder and run:
       npm install
       npm start
3. Open your browser at  http://localhost:5000/app/
   (the website is served by the backend, nothing else to start)

## 2. Turn on the AI (optional, 2 minutes)
- Get an API key at https://console.anthropic.com
- Paste it in `backend/.env` after `ANTHROPIC_API_KEY=`, restart with `npm start`.
- Without a key the symptom checker and insights use built-in rules, and alerts stay in English.

## 3. Check the AI key works
       npm run test:ai       (prints "Live AI call succeeded" when the key is good)

## 4. Add demo history so wait predictions look smart
       node seedAIDemoData.js        (remove later with: node seedAIDemoData.js --remove)

## 5. Test accounts (already in the database)
| Role | Email | Password |
|---|---|---|
| Admin | admin@smartcure.com | Admin@123 |
| Receptionist | reception@smartcure.com | Reception@123 |
| Doctor | doctor@smartcure.com | Doctor@123 |
| Patient | register a new one on the home page | |

## 6. Demo script (3 minutes)
1. Patient: type "seene mein dard aur saans nahi aa rahi" in the AI Symptom Assistant -> emergency banner + best doctor.
2. Choose Hindi under "Language for my alerts", book a token -> the alert arrives in Hindi.
3. Receptionist: call the next patient, then complete -> wait predictions update from the doctor's real pace.
4. Admin: click "Generate Insights".

## 8. Put it online
- Backend (Render): upload the `backend` folder, build `npm install`, start `npm start`,
  add env vars JWT_SECRET and ANTHROPIC_API_KEY.
- Frontend (Netlify): deploy the `frontend` folder. It automatically talks to
  https://smartcureq-backend.onrender.com (change DEPLOYED_BACKEND at the top of frontend/config.js if your URL differs).
- Render's free disk is wiped on redeploy, so the SQLite database resets there; re-run the setup scripts or use a persistent disk.

## 7. Security notes (read before going online)
- The demo passwords above are public. The server prints a WARNING at start-up while they are active. Change them:
      node changePassword.js admin@smartcure.com "YourNewPassword1"
- `backend/.env` holds your secrets. It is in `.gitignore` - never upload it to GitHub. The server refuses to start with a weak JWT_SECRET.
- `backend/database/smartcure.db` contains patient data and is also in `.gitignore`.
- Only these websites may call the API: localhost, https://smartcureq-backend.netlify.app, and anything in CORS_ORIGINS (comma-separated, in .env).
- Login is rate-limited (30 failed tries / 15 min). New admin/doctor/receptionist accounts from the scripts get a random password that is printed once.
- Times use the hospital time zone Asia/Kolkata (change with TIMEZONE in .env), so bookings are correct even on a UTC server like Render.

## Booking rules (enforced by the server)
Valid date, not in the past, not later than 30 days, time not already passed today, doctor must belong to the chosen hospital,
must be inside the doctor's OPD day/hours (if OPD timings are set), and one active token per patient per doctor per day.
Token numbers are assigned atomically, so simultaneous bookings never clash.

## Tests
- `npm test` - unit tests for booking rules and the wait predictor.
- Fresh database: delete `backend/database/smartcure.db` and start the server; all tables and sample hospitals/doctors are rebuilt automatically.

## What the AI does
See AI_FEATURES.md.
