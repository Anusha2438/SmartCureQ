const db = require("../database/database");

const sql = `
SELECT patient_id, doctor_id, appointment_date,
       COUNT(*) AS total
FROM Tokens
WHERE status IN ('booked', 'waiting', 'called')
GROUP BY patient_id, doctor_id, appointment_date
HAVING COUNT(*) > 1
`;

db.all(sql, [], (err, rows) => {
    if (err) {
        console.error("Error:", err.message);
        return;
    }

    console.log("=== DUPLICATE BOOKINGS ===");

    if (rows.length === 0) {
        console.log("No duplicate bookings found.");
    } else {
        console.table(rows);
    }
});
