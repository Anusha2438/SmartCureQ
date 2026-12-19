const assert = require("assert");
const sqlite3 = require("sqlite3").verbose();
const v = require("../src/appointmentValidator");

const db = new sqlite3.Database(":memory:");
let passed = 0;
let failed = 0;

const run = (sql, params = []) => new Promise((resolve, reject) => {
    db.run(sql, params, function(err) {
        if (err) reject(err);
        else resolve({ id: this.lastID, changes: this.changes });
    });
});

const all = (sql, params = []) => new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => err ? reject(err) : resolve(rows));
});

async function test(name, fn) {
    try {
        await fn();
        passed++;
        console.log("PASS:", name);
    } catch (err) {
        failed++;
        console.log("FAIL:", name, "-", err.message);
    }
}

const now = { date: "2026-12-19", time: "12:00" };

async function main() {
    console.log("\n=== DATE AND TIME BOUNDARIES ===");

    const cases = [
        ["Past date", "2026-12-18", "10:00", false],
        ["Past time today", "2026-12-19", "11:59", false],
        ["Current minute", "2026-12-19", "12:00", true],
        ["Future time today", "2026-12-19", "12:01", true],
        ["Tomorrow", "2026-12-20", "10:00", true],
        ["Exactly 30 days ahead", "2027-01-18", "10:00", true],
        ["31 days ahead", "2027-01-19", "10:00", false],
        ["Invalid date", "2026-02-31", "10:00", false],
        ["Invalid hour", "2026-12-20", "24:00", false],
        ["Invalid minutes", "2026-12-20", "10:60", false],
        ["Empty date", "", "10:00", false],
        ["Empty time", "2026-12-20", "", false]
    ];

    for (const [name, date, time, expected] of cases) {
        await test(name, () => {
            assert.strictEqual(
                v.validateDateTime(date, time, now) === null,
                expected
            );
        });
    }

    console.log("\n=== DOCTOR SCHEDULE BOUNDARIES ===");

    const schedule = [{
        day_of_week: "Wednesday",
        start_time: "09:00",
        end_time: "13:00",
        is_available: 1
    }];

    const date = "2026-12-23";

    for (const [name, time, expected] of [
        ["Before OPD", "08:59", false],
        ["OPD opening time", "09:00", true],
        ["Inside OPD", "11:00", true],
        ["OPD closing time", "13:00", true],
        ["After OPD", "13:01", false]
    ]) {
        await test(name, () => {
            assert.strictEqual(
                v.validateAgainstSchedule(schedule, date, time) === null,
                expected
            );
        });
    }

    await test("Missing schedule rejected", () => {
        assert.ok(v.validateAgainstSchedule([], date, "10:00"));
    });

    await test("Unavailable doctor day rejected", () => {
        assert.ok(v.validateAgainstSchedule(schedule, "2026-12-24", "10:00"));
    });

    console.log("\n=== CONCURRENT BOOKING SQL ===");

    await run(`CREATE TABLE Tokens (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        patient_id INTEGER NOT NULL,
        hospital_id INTEGER NOT NULL,
        doctor_id INTEGER NOT NULL,
        token_number INTEGER NOT NULL,
        appointment_date TEXT NOT NULL,
        appointment_time TEXT,
        status TEXT DEFAULT 'booked',
        UNIQUE(doctor_id, appointment_date, token_number)
    )`);

    await run(`
        CREATE UNIQUE INDEX unique_active_patient_booking
        ON Tokens(patient_id, doctor_id, appointment_date)
        WHERE status IN ('booked', 'waiting', 'called')
    `);

    // Same insert strategy used by the current booking route.
    async function insert(patient) {
        return run(`
            INSERT INTO Tokens
            (patient_id, hospital_id, doctor_id, token_number,
             appointment_date, appointment_time, status)
            SELECT ?, 1, 1, COALESCE(MAX(token_number), 0) + 1,
                   ?, '10:00', 'booked'
            FROM Tokens
            WHERE doctor_id = 1 AND appointment_date = ?
        `, [patient, date, date]);
    }

    await test("2 simultaneous patients get unique tokens", async () => {
        await Promise.all([insert(1), insert(2)]);
        const rows = await all("SELECT token_number FROM Tokens");
        assert.strictEqual(rows.length, 2);
        assert.strictEqual(new Set(rows.map(r => r.token_number)).size, 2);
    });

    await test("10 simultaneous patients get unique tokens", async () => {
        await run("DELETE FROM Tokens");
        await Promise.all(
            Array.from({length: 10}, (_, i) => insert(i + 1))
        );
        const rows = await all("SELECT token_number FROM Tokens");
        assert.strictEqual(rows.length, 10);
        assert.strictEqual(new Set(rows.map(r => r.token_number)).size, 10);
    });

    await test("Same patient simultaneous duplicate prevention", async () => {
        await run("DELETE FROM Tokens");

        // Both requests check before either inserts.
        const checks = await Promise.all([1, 2].map(() =>
            all(`SELECT id FROM Tokens WHERE patient_id = 1
                 AND doctor_id = 1 AND appointment_date = ?
                 AND status IN ('booked','waiting','called')`, [date])
        ));

        assert.ok(checks.every(rows => rows.length === 0));

        const results = await Promise.allSettled([
            insert(1),
            insert(1)
        ]);

        const successful = results.filter(r => r.status === "fulfilled");
        const rejected = results.filter(r => r.status === "rejected");

        assert.strictEqual(successful.length, 1,
            "Exactly one booking should succeed");

        assert.strictEqual(rejected.length, 1,
            "The duplicate booking should be rejected");

        assert.strictEqual(rejected[0].reason.code, "SQLITE_CONSTRAINT",
            "Expected SQLite unique constraint rejection");

        const rows = await all("SELECT * FROM Tokens WHERE patient_id = 1");
        assert.strictEqual(rows.length, 1,
            "Race condition: duplicate active bookings allowed");
    });

    console.log("\n==============================");
    console.log("PASSED:", passed);
    console.log("FAILED:", failed);
    console.log("==============================");

    db.close();
    if (failed) process.exitCode = 1;
}

main().catch(err => {
    console.error(err);
    db.close();
    process.exitCode = 1;
});

