const db = require("../database/database");

const sql = `
CREATE UNIQUE INDEX IF NOT EXISTS
unique_active_patient_booking
ON Tokens(patient_id, doctor_id, appointment_date)
WHERE status IN ('booked', 'waiting', 'called');
`;

db.run(sql, function (err) {
    if (err) {
        console.error("Index creation failed:", err.message);
        process.exitCode = 1;
    } else {
        console.log("Duplicate booking protection enabled!");
    }
});
