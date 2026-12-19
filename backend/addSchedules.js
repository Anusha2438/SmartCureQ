
const db = require("./database/database");

const schedules = [
    // City Care Hospital - Cardiologist
    [1, "Monday", "09:00", "13:00", 1],
    [1, "Tuesday", "09:00", "13:00", 1],
    [1, "Wednesday", "09:00", "13:00", 1],
    [1, "Thursday", "09:00", "13:00", 1],
    [1, "Friday", "09:00", "13:00", 1],
    [1, "Saturday", "09:00", "13:00", 1],

    // Sanjeevini Hospital - Dermatologist
    [2, "Monday", "10:00", "14:00", 1],
    [2, "Tuesday", "10:00", "14:00", 1],
    [2, "Wednesday", "10:00", "14:00", 1],
    [2, "Thursday", "10:00", "14:00", 1],
    [2, "Friday", "10:00", "14:00", 1],
    [2, "Saturday", "10:00", "14:00", 1],

    // Government District Hospital - General Physician
    [3, "Monday", "09:00", "13:00", 1],
    [3, "Tuesday", "09:00", "13:00", 1],
    [3, "Wednesday", "09:00", "13:00", 1],
    [3, "Thursday", "09:00", "13:00", 1],
    [3, "Friday", "09:00", "13:00", 1],
    [3, "Saturday", "09:00", "13:00", 1]
];

db.serialize(() => {
    const stmt = db.prepare(`
        INSERT INTO DoctorSchedules
        (doctor_id, day_of_week, start_time, end_time, is_available)
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(doctor_id, day_of_week)
        DO UPDATE SET
            start_time = excluded.start_time,
            end_time = excluded.end_time,
            is_available = excluded.is_available
    `);

    schedules.forEach(schedule => {
        stmt.run(schedule);
    });

    stmt.finalize(err => {
        if (err) {
            console.log("Error adding schedules:", err.message);
        } else {
            console.log("OPD schedules added successfully!");
        }

        db.close();
    });
});
