const db = require("../database/database");
const fs = require("fs");
const path = require("path");

const expected = [
    [14, 1, "2026-11-30", "booked"],
    [15, 1, "2026-11-30", "booked"],
    [16, 1, "2026-11-30", "booked"],
    [7, 2, "2026-11-19", "booked"],
    [12, 3, "2026-11-13", "called"]
];

async function main() {
    const rows = await new Promise((resolve, reject) => {
        db.all("SELECT * FROM Tokens WHERE id IN (14,15,16,7,12)",
            [], (err, rows) => err ? reject(err) : resolve(rows));
    });

    if (rows.length !== expected.length ||
        !expected.every(([id, doctor, date, status]) =>
            rows.some(r => r.id === id &&
                r.patient_id === 2 &&
                r.doctor_id === doctor &&
                r.appointment_date === date &&
                r.status === status))) {
        throw new Error("Records changed. Cleanup stopped.");
    }

    const backup = path.join(__dirname,
        "token-backup-" + Date.now() + ".json");

    fs.writeFileSync(backup, JSON.stringify(rows, null, 2));
    console.log("Backup saved:", backup);

    await new Promise((resolve, reject) => {
        db.run(
            "UPDATE Tokens SET status='cancelled' WHERE patient_id=2 AND id IN (14,15,16,7,12) AND status IN ('booked','called')",
            function(err) {
                if (err) return reject(err);
                console.log("Cancelled duplicate tokens:", this.changes);
                resolve();
            }
        );
    });
}

main().catch(err => {
    console.error("Cleanup stopped:", err.message);
    process.exitCode = 1;
});
