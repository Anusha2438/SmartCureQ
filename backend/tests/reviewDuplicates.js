const db = require("../database/database");

const sql = `
SELECT id, patient_id, doctor_id, appointment_date,
       token_number, status
FROM Tokens
WHERE (patient_id, doctor_id, appointment_date) IN (
    SELECT patient_id, doctor_id, appointment_date
    FROM Tokens
    WHERE status IN ('booked', 'waiting', 'called')
    GROUP BY patient_id, doctor_id, appointment_date
    HAVING COUNT(*) > 1
)
AND status IN ('booked', 'waiting', 'called')
ORDER BY patient_id, doctor_id, appointment_date, token_number
`;

db.all(sql, [], (err, rows) => {
    if (err) {
        console.error("Error:", err.message);
        return;
    }

    console.log("=== INDIVIDUAL DUPLICATE TOKENS ===");
    console.table(rows);
});
