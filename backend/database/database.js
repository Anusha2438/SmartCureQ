const sqlite3 = require("sqlite3").verbose();
const path = require("path");

const dbPath = path.join(__dirname, "smartcure.db");

const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error("Database connection failed:", err.message);
    } else {
        console.log("SmartCure Q database connected!");
    }
});

// =====================================
// DATABASE PROMISE HELPERS
// =====================================

const exec = (sql, params = []) =>
    new Promise((resolve, reject) =>
        db.run(sql, params, err =>
            err ? reject(err) : resolve()
        )
    );

const all = (sql, params = []) =>
    new Promise((resolve, reject) =>
        db.all(sql, params, (err, rows) =>
            err ? reject(err) : resolve(rows)
        )
    );

// =====================================
// SAFE DATABASE COLUMN MIGRATION
// =====================================

async function ensureColumn(table, column, definition) {
    const columns = await all(`PRAGMA table_info(${table})`);

    if (!columns.some(c => c.name === column)) {
        await exec(
            `ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`
        );

        console.log(`Added ${table}.${column}`);
    }
}

// =====================================
// DATABASE INITIALIZATION
// =====================================

async function initialise() {

    await exec("PRAGMA busy_timeout = 5000");
    await exec("PRAGMA journal_mode = WAL");
    await exec("PRAGMA foreign_keys = ON");

    // =====================================
    // USERS TABLE
    // =====================================

    await exec(`
        CREATE TABLE IF NOT EXISTS Users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL,
            phone TEXT,
            role TEXT NOT NULL CHECK (
                role IN ('patient', 'doctor', 'receptionist', 'admin')
            ),
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            hospital_id INTEGER
        )
    `);

    // =====================================
    // HOSPITALS TABLE
    // =====================================

    await exec(`
        CREATE TABLE IF NOT EXISTS Hospitals (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            address TEXT NOT NULL,
            area TEXT,
            phone TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);

    // =====================================
    // DOCTORS TABLE
    // =====================================

    await exec(`
        CREATE TABLE IF NOT EXISTS Doctors (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            hospital_id INTEGER NOT NULL,
            speciality TEXT NOT NULL,
            qualification TEXT,
            experience INTEGER,
            consultation_fee REAL,
            booking_enabled INTEGER DEFAULT 1,

            FOREIGN KEY (user_id) REFERENCES Users(id),
            FOREIGN KEY (hospital_id) REFERENCES Hospitals(id)
        )
    `);

    // =====================================
    // DOCTOR SCHEDULES TABLE
    // =====================================

    await exec(`
        CREATE TABLE IF NOT EXISTS DoctorSchedules (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            doctor_id INTEGER NOT NULL,
            day_of_week TEXT NOT NULL,
            start_time TEXT NOT NULL,
            end_time TEXT NOT NULL,
            is_available INTEGER DEFAULT 1,

            FOREIGN KEY (doctor_id) REFERENCES Doctors(id),
            UNIQUE (doctor_id, day_of_week)
        )
    `);

    // =====================================
    // TOKENS TABLE
    // =====================================

    await exec(`
        CREATE TABLE IF NOT EXISTS Tokens (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            patient_id INTEGER NOT NULL,
            hospital_id INTEGER NOT NULL,
            doctor_id INTEGER NOT NULL,
            appointment_date TEXT NOT NULL,
            token_number INTEGER NOT NULL,
            status TEXT DEFAULT 'booked',
            estimated_wait INTEGER DEFAULT 0,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            appointment_time TEXT,
            called_at DATETIME,
            completed_at DATETIME,

            FOREIGN KEY (patient_id) REFERENCES Users(id),
            FOREIGN KEY (hospital_id) REFERENCES Hospitals(id),
            FOREIGN KEY (doctor_id) REFERENCES Doctors(id),

            UNIQUE (doctor_id, appointment_date, token_number)
        )
    `);

    // =====================================
    // NOTIFICATIONS TABLE
    // =====================================

    await exec(`
        CREATE TABLE IF NOT EXISTS Notifications (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            patient_id INTEGER NOT NULL,
            token_id INTEGER,
            title TEXT NOT NULL,
            message TEXT NOT NULL,
            type TEXT NOT NULL,
            is_read INTEGER DEFAULT 0,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,

            FOREIGN KEY (patient_id) REFERENCES Users(id),
            FOREIGN KEY (token_id) REFERENCES Tokens(id)
        )
    `);

    // =====================================
    // AUDIT LOGS TABLE
    // =====================================

    await exec(`
        CREATE TABLE IF NOT EXISTS AuditLogs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            user_role TEXT,
            action TEXT NOT NULL,
            description TEXT,
            ip_address TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,

            FOREIGN KEY (user_id) REFERENCES Users(id)
        )
    `);

    // =====================================
    // PATIENT PREFERENCES TABLE
    // =====================================

    await exec(`
        CREATE TABLE IF NOT EXISTS PatientPreferences (
            patient_id INTEGER PRIMARY KEY,
            language TEXT NOT NULL DEFAULT 'en',
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);

    // =====================================
    // SAFE DATABASE UPGRADES
    // Preserve existing database records
    // =====================================

    await ensureColumn("Users", "hospital_id", "INTEGER");

    await ensureColumn("Tokens", "appointment_time", "TEXT");
    await ensureColumn("Tokens", "called_at", "DATETIME");
    await ensureColumn("Tokens", "completed_at", "DATETIME");

    // FIX: Doctor booking availability
    await ensureColumn(
        "Doctors",
        "booking_enabled",
        "INTEGER DEFAULT 1"
    );

    // =====================================
    // DATABASE INDEXES
    // =====================================

    await exec(`
        CREATE INDEX IF NOT EXISTS idx_tokens_doctor_date
        ON Tokens (doctor_id, appointment_date, status)
    `);

    await exec(`
        CREATE INDEX IF NOT EXISTS idx_tokens_patient
        ON Tokens (patient_id)
    `);

    await exec(`
        CREATE INDEX IF NOT EXISTS idx_notifications_patient
        ON Notifications (patient_id, is_read)
    `);

    // =====================================
    // SAMPLE HOSPITALS
    // =====================================

    const hospitals = [
        ["City Care Hospital", "P B Road, Davangere", "9876543210"],
        ["Sanjeevini Hospital", "MCC B Block, Davangere", "9876543211"],
        ["Government District Hospital", "Davangere", "9876543212"]
    ];

    for (const [name, address, phone] of hospitals) {

        await exec(
            `INSERT INTO Hospitals (name, address, area, phone)
             SELECT ?, ?, 'Davangere', ?
             WHERE NOT EXISTS (
                 SELECT 1 FROM Hospitals WHERE name = ?
             )`,
            [name, address, phone, name]
        );
    }

    // =====================================
    // SAMPLE DOCTORS
    // =====================================

    const doctors = [
        [
            "City Care Hospital",
            "Cardiologist",
            "MBBS, MD Cardiology",
            12,
            600
        ],
        [
            "Sanjeevini Hospital",
            "Dermatologist",
            "MBBS, MD Dermatology",
            8,
            400
        ],
        [
            "Government District Hospital",
            "General Physician",
            "MBBS, MD General Medicine",
            10,
            300
        ]
    ];

    for (const [
        hospital,
        speciality,
        qualification,
        experience,
        fee
    ] of doctors) {

        await exec(
            `INSERT INTO Doctors (
                hospital_id,
                speciality,
                qualification,
                experience,
                consultation_fee,
                booking_enabled
             )
             SELECT h.id, ?, ?, ?, ?, 1
             FROM Hospitals h
             WHERE h.name = ?
               AND NOT EXISTS (
                   SELECT 1 FROM Doctors d
                   WHERE d.hospital_id = h.id
                   AND d.speciality = ?
               )`,
            [
                speciality,
                qualification,
                experience,
                fee,
                hospital,
                speciality
            ]
        );
    }

    console.log(
        "Database ready: tables, upgrades and sample data are in place."
    );
}

// =====================================
// WAIT FOR DATABASE INITIALIZATION
// =====================================

db.ready = initialise().catch(error => {
    console.error("DATABASE SETUP FAILED:", error.message);
    process.exit(1);
});

module.exports = db;