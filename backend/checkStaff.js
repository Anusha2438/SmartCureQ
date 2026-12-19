
const db = require("./database/database");

db.all(
    `SELECT
        Users.id,
        Users.name,
        Users.email,
        Users.role,
        Users.hospital_id,
        Hospitals.name AS hospital_name,
        Doctors.id AS doctor_id,
        Doctors.speciality
     FROM Users
     LEFT JOIN Hospitals ON Users.hospital_id = Hospitals.id
     LEFT JOIN Doctors ON Doctors.user_id = Users.id
     WHERE Users.role IN ('doctor', 'receptionist', 'admin')
     ORDER BY Users.id`,
    [],
    (err, rows) => {
        if (err) {
            console.log("Error:", err.message);
        } else {
            console.log("CURRENT STAFF ACCOUNTS:");
            console.table(rows);
        }

        db.close();
    }
);
