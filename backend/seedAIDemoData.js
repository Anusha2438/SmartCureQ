// OPTIONAL, DEMO ONLY. Creates synthetic consultation history for wait prediction.
// Run:    npm run seed:demo
// Remove: node seedAIDemoData.js --remove
// Synthetic rows are marked with estimated_wait = -1 and shown as "demo data".

require("dotenv").config();
const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const db = require("./database/database");

const DEMO_DATES = ["2026-11-24", "2026-11-25", "2026-11-26", "2026-11-27"];
const DEMO_EMAIL = "demo-ai-training@smartcureq.local";
const remove = process.argv.includes("--remove");

if (process.env.NODE_ENV === "production") {
    console.error("Refusing to seed synthetic consultations in production. Use a local demo database.");
    process.exit(1);
}

const run = (sql, params = []) => new Promise((resolve, reject) =>
    db.run(sql, params, function (err) { if (err) reject(err); else resolve(this); }));
const get = (sql, params = []) => new Promise((resolve, reject) =>
    db.get(sql, params, (err, row) => err ? reject(err) : resolve(row)));
const all = (sql, params = []) => new Promise((resolve, reject) =>
    db.all(sql, params, (err, rows) => err ? reject(err) : resolve(rows)));

(async () => {
    try {
        await db.ready;

        if (remove) {
            const demoPatient = await get("SELECT id FROM Users WHERE email = ?", [DEMO_EMAIL]);
            const result = await run(
                "DELETE FROM Tokens WHERE appointment_date IN (?,?,?,?) AND estimated_wait = -1",
                DEMO_DATES
            );
            if (demoPatient) {
                await run("DELETE FROM Users WHERE id = ? AND NOT EXISTS (SELECT 1 FROM Tokens WHERE patient_id = ?)",
                    [demoPatient.id, demoPatient.id]);
            }
            console.log(`Removed ${result.changes} synthetic demo consultations.`);
            process.exit(0);
        }

        const doctors = await all("SELECT id, hospital_id FROM Doctors ORDER BY id");
        if (!doctors.length) throw new Error("No doctors found. Add demo doctors before seeding.");

        // Dedicated synthetic account: never attach fake history to a real patient.
        await run(
            `INSERT OR IGNORE INTO Users (name, email, password, role)
             VALUES (?, ?, ?, 'patient')`,
            ["Demo AI Training Patient", DEMO_EMAIL, await bcrypt.hash(crypto.randomBytes(32).toString("hex"), 10)]
        );
        const patient = await get("SELECT id FROM Users WHERE email = ?", [DEMO_EMAIL]);
        const fmt = d => d.toISOString().replace("T", " ").slice(0, 19);
        let inserted = 0;

        // Target at least 96 total records and at least 15 per doctor so
        // each doctor's demo prediction can reach the high-confidence tier.
        const perDoctor = Math.max(15, Math.ceil(96 / doctors.length));
        const perDate = Math.ceil(perDoctor / DEMO_DATES.length);
        for (const [di, doc] of doctors.entries()) {
            const pace = 6 + di * 3;
            for (const date of DEMO_DATES) {
                let clock = new Date(`${date}T09:00:00Z`);
                for (let n = 1; n <= perDate; n++) {
                    const minutes = Math.max(2, pace + ((n * 7 + di * 3) % 5) - 2);
                    const done = new Date(clock.getTime() + minutes * 60000);
                    const result = await run(
                        `INSERT OR IGNORE INTO Tokens
                         (patient_id, hospital_id, doctor_id, token_number, appointment_date,
                          appointment_time, status, estimated_wait, called_at, completed_at)
                         VALUES (?, ?, ?, ?, ?, '09:00', 'completed', -1, ?, ?)`,
                        [patient.id, doc.hospital_id, doc.id, 9000 + n, date, fmt(clock), fmt(done)]
                    );
                    inserted += result.changes || 0;
                    clock = new Date(done.getTime() + 60000);
                }
            }
        }
        console.log(`Inserted ${inserted} synthetic demo consultations across ${doctors.length} doctor(s).`);
        console.log("These are synthetic demo data, not real patient consultations.");
        process.exit(0);
    } catch (error) {
        console.error("Demo seeding failed:", error.message);
        process.exit(1);
    }
})();
