
const express = require("express");
const router = express.Router();

const db = require("../../database/database");
const receptionistMiddleware = require("../receptionistMiddleware");
// GET ALL DOCTOR SCHEDULES
router.get("/", receptionistMiddleware, (req, res) => {
    const query = `
        SELECT
            DoctorSchedules.id,
            DoctorSchedules.doctor_id,
            DoctorSchedules.day_of_week,
            DoctorSchedules.start_time,
            DoctorSchedules.end_time,
            DoctorSchedules.is_available,
            Doctors.speciality,
            Hospitals.name AS hospital_name
        FROM DoctorSchedules
        JOIN Doctors
            ON DoctorSchedules.doctor_id = Doctors.id
        JOIN Hospitals
            ON Doctors.hospital_id = Hospitals.id
        WHERE Doctors.hospital_id = ?
        ORDER BY Doctors.id,
        CASE DoctorSchedules.day_of_week
            WHEN 'Monday' THEN 1
            WHEN 'Tuesday' THEN 2
            WHEN 'Wednesday' THEN 3
            WHEN 'Thursday' THEN 4
            WHEN 'Friday' THEN 5
            WHEN 'Saturday' THEN 6
            WHEN 'Sunday' THEN 7
        END
    `;

    db.all(query, [req.user.hospital_id], (err, schedules) => {
        if (err) {
            console.error("Schedule error:", err.message);

            return res.status(500).json({
                message: "Unable to fetch doctor schedules."
            });
        }

        res.json({
            message: "Doctor schedules fetched successfully!",
            schedules
        });
    });
});

// GET SCHEDULE OF A PARTICULAR DOCTOR
// GET SCHEDULE OF A PARTICULAR DOCTOR
// Public access so patients can view OPD timings
router.get("/:doctorId", (req, res) => {

    const doctorId = req.params.doctorId;

    db.all(
        `SELECT * FROM DoctorSchedules
         WHERE doctor_id = ?
         ORDER BY CASE day_of_week
            WHEN 'Monday' THEN 1
            WHEN 'Tuesday' THEN 2
            WHEN 'Wednesday' THEN 3
            WHEN 'Thursday' THEN 4
            WHEN 'Friday' THEN 5
            WHEN 'Saturday' THEN 6
            WHEN 'Sunday' THEN 7
         END`,
        [doctorId],
        (err, schedules) => {

            if (err) {
                return res.status(500).json({
                    message: "Unable to fetch doctor schedule."
                });
            }

            res.json({
                message: "Doctor schedule fetched successfully!",
                schedules
            });
        }
    );
});

// UPDATE DOCTOR OPD SCHEDULE (RECEPTIONIST ONLY)
router.put(
    "/update/:doctorId/:day",
    receptionistMiddleware,
    (req, res) => {
        const doctorId = req.params.doctorId;
        const day = req.params.day;

        const { start_time, end_time, is_available } = req.body;

        const validDays = [
            "Monday", "Tuesday", "Wednesday",
            "Thursday", "Friday", "Saturday", "Sunday"
        ];

        const validTime = /^([01]\d|2[0-3]):[0-5]\d$/;

        if (!validDays.includes(day)) {
            return res.status(400).json({
                message: "Invalid day selected."
            });
        }

        if (
            typeof is_available !== "number" ||
            ![0, 1].includes(is_available)
        ) {
            return res.status(400).json({
                message: "Availability must be 0 or 1."
            });
        }

        if (
            is_available === 1 &&
            (
                !validTime.test(start_time || "") ||
                !validTime.test(end_time || "") ||
                start_time >= end_time
            )
        ) {
            return res.status(400).json({
                message: "Please enter valid OPD start and end times."
            });
        }

        db.run(
            `UPDATE DoctorSchedules
 SET start_time = ?,
     end_time = ?,
     is_available = ?
 WHERE doctor_id = ?
 AND day_of_week = ?
 AND EXISTS (
     SELECT 1 FROM Doctors
     WHERE Doctors.id = DoctorSchedules.doctor_id
     AND Doctors.hospital_id = ?
 )`,
            [
                start_time || "09:00",
                end_time || "13:00",
                is_available,
                doctorId,
                day,
                req.user.hospital_id
            ],
            function (err) {
                if (err) {
                    return res.status(500).json({
                        message: "Unable to update doctor schedule."
                    });
                }

                if (this.changes === 0) {
                    return res.status(404).json({
                        message: "Doctor schedule not found."
                    });
                }

                res.json({
                    message: "Doctor OPD schedule updated successfully!"
                });
            }
        );
    }
);

module.exports = router;
