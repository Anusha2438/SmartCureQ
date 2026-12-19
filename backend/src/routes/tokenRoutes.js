
const express = require("express");
const router = express.Router();

const db = require("../../database/database");
const authMiddleware = require("../authMiddleware");
const createNotification = require("../notificationHelper");
const createAuditLog = require("../auditHelper");

const {
    predictWait,
    countActiveAhead
} = require("../ai/waitPredictor");

const {
    all: dbAll,
    get: dbGet,
    run: dbRun
} = require("../ai/aiData");

const { parts: nowParts } = require("../dateHelper");

const {
    validateDateTime,
    validateAgainstSchedule
} = require("../appointmentValidator");


// =====================================
// GET PATIENT BOOKING HISTORY
// =====================================
router.get("/my", authMiddleware, (req, res) => {

    const patientId = req.user.id;
    const current = nowParts();

    // Automatically expire past booked appointments.
    const expireSql = `
        UPDATE Tokens
        SET status = 'skipped'
        WHERE patient_id = ?
        AND status = 'booked'
        AND appointment_date IS NOT NULL
        AND (
            appointment_date < ?
            OR (
                appointment_date = ?
                AND appointment_time IS NOT NULL
                AND appointment_time < ?
            )
        )
    `;

    db.run(
        expireSql,
        [
            patientId,
            current.date,
            current.date,
            current.time
        ],
        (expiryError) => {

            if (expiryError) {
                console.error(
                    "Appointment expiry error:",
                    expiryError.message
                );

                return res.status(500).json({
                    message: "Unable to update expired appointments."
                });
            }

            const sql = `
                SELECT
                    t.*,
                    h.name AS hospital_name,
                    d.speciality AS speciality,

                    COALESCE((
                        SELECT MAX(q.token_number)
                        FROM Tokens q
                        WHERE q.doctor_id = t.doctor_id
                        AND q.appointment_date = t.appointment_date
                        AND q.status = 'called'
                    ), 0) AS currently_serving,

                    (
                        SELECT COUNT(*)
                        FROM Tokens q
                        WHERE q.doctor_id = t.doctor_id
                        AND q.appointment_date = t.appointment_date
                        AND q.token_number < t.token_number
                        AND q.status = 'booked'
                    ) AS patients_ahead

                FROM Tokens t

                LEFT JOIN Hospitals h
                    ON t.hospital_id = h.id

                LEFT JOIN Doctors d
                    ON t.doctor_id = d.id

                WHERE t.patient_id = ?

                ORDER BY t.id DESC
            `;

            db.all(sql, [patientId], async (err, bookings) => {

                if (err) {
                    console.error(
                        "Booking history error:",
                        err.message
                    );

                    return res.status(500).json({
                        message: "Unable to load booking history."
                    });
                }

                try {

                    const updatedBookings = await Promise.all(
                        bookings.map(async booking => {

                            const active = [
                                "booked",
                                "waiting"
                            ].includes(booking.status);

                            if (!active) {
                                return {
                                    ...booking,
                                    estimated_live_wait: 0,
                                    prediction: null
                                };
                            }

                            const prediction = await predictWait({
                                doctorId: booking.doctor_id,
                                date: booking.appointment_date,
                                patientsAhead: booking.patients_ahead
                            });

                            return {
                                ...booking,
                                estimated_live_wait: prediction.minutes,
                                prediction
                            };
                        })
                    );

                    return res.json({
                        message: "Booking history fetched successfully!",
                        bookings: updatedBookings
                    });

                } catch (error) {

                    console.error(
                        "Booking history prediction error:",
                        error.message
                    );

                    return res.status(500).json({
                        message: "Unable to calculate booking predictions."
                    });
                }
            });
        }
    );
});


// =====================================
// BOOK TOKEN
// =====================================
router.post("/book", authMiddleware, async (req, res) => {

    const hospital_id = Number(req.body.hospital_id);
    const doctor_id = Number(req.body.doctor_id);

    const appointment_date = String(
        req.body.appointment_date || ""
    ).trim();

    const appointment_time = String(
        req.body.appointment_time || ""
    ).trim();

    const patient_id = req.user.id;

    // 1. Basic input validation
    if (
        !Number.isSafeInteger(hospital_id) ||
        hospital_id <= 0 ||
        !Number.isSafeInteger(doctor_id) ||
        doctor_id <= 0 ||
        !appointment_date ||
        !appointment_time
    ) {
        return res.status(400).json({
            message: "Please provide valid appointment details."
        });
    }

    const reject = (status, message) =>
        res.status(status).json({ message });

    try {

        // 2. Validate appointment date and time
        const dateError = validateDateTime(
            appointment_date,
            appointment_time,
            nowParts()
        );

        if (dateError) {
            return reject(400, dateError);
        }

        // 3. Fetch doctor name from Doctors or Users table.
        // Doctors.name is NULL in some records, so use Users.name.
        const doctor = await dbGet(
            `SELECT
                d.id,
                COALESCE(NULLIF(d.name, ''), u.name) AS name,
                d.hospital_id,
                d.booking_enabled
             FROM Doctors d
             LEFT JOIN Users u
                ON u.id = d.user_id
             WHERE d.id = ?`,
            [doctor_id]
        );

        if (!doctor) {
            return reject(404, "Doctor not found.");
        }

        if (Number(doctor.hospital_id) !== hospital_id) {
            return reject(
                400,
                "This doctor does not work at the selected hospital."
            );
        }

        if (Number(doctor.booking_enabled) !== 1) {
            return reject(
                403,
                "Appointment booking is not enabled for this doctor."
            );
        }

        // 4. Fetch hospital name
        const hospital = await dbGet(
            `SELECT name
             FROM Hospitals
             WHERE id = ?`,
            [hospital_id]
        );

        if (!hospital) {
            return reject(404, "Hospital not found.");
        }

        // 5. Verify doctor's OPD schedule
        const schedules = await dbAll(
            `SELECT day_of_week, start_time, end_time, is_available
             FROM DoctorSchedules
             WHERE doctor_id = ?`,
            [doctor_id]
        );

        const scheduleError = validateAgainstSchedule(
            schedules,
            appointment_date,
            appointment_time
        );

        if (scheduleError) {
            return reject(400, scheduleError);
        }

        // 6. Check duplicate booking
        const duplicate = await dbGet(
            `SELECT token_number
             FROM Tokens
             WHERE patient_id = ?
             AND doctor_id = ?
             AND appointment_date = ?
             AND status IN ('booked', 'waiting', 'called')`,
            [patient_id, doctor_id, appointment_date]
        );

        if (duplicate) {
            return reject(
                409,
                `You already have token ${duplicate.token_number} with this doctor on that day.`
            );
        }

        // 7. Generate unique token number
        let tokenId = null;
        let tokenNumber = null;

        for (
            let attempt = 0;
            attempt < 5 && tokenId === null;
            attempt++
        ) {

            try {

                const result = await dbRun(
                    `INSERT INTO Tokens
                     (
                        patient_id,
                        hospital_id,
                        doctor_id,
                        token_number,
                        appointment_date,
                        appointment_time,
                        status
                     )
                     SELECT
                        ?, ?, ?,
                        COALESCE(MAX(token_number), 0) + 1,
                        ?, ?,
                        'booked'
                     FROM Tokens
                     WHERE doctor_id = ?
                     AND appointment_date = ?`,
                    [
                        patient_id,
                        hospital_id,
                        doctor_id,
                        appointment_date,
                        appointment_time,
                        doctor_id,
                        appointment_date
                    ]
                );

                tokenId = result.lastID;

            } catch (insertError) {

                const errorMessage = String(
                    insertError.message || ""
                );

                // CASE A: Duplicate patient booking
                if (
                    errorMessage.includes(
                        "Tokens.patient_id, Tokens.doctor_id, Tokens.appointment_date"
                    )
                ) {

                    const existing = await dbGet(
                        `SELECT token_number
                         FROM Tokens
                         WHERE patient_id = ?
                         AND doctor_id = ?
                         AND appointment_date = ?
                         AND status IN ('booked', 'waiting', 'called')`,
                        [
                            patient_id,
                            doctor_id,
                            appointment_date
                        ]
                    );

                    if (existing) {
                        return reject(
                            409,
                            `You already have token ${existing.token_number} with this doctor on that day.`
                        );
                    }

                    throw insertError;
                }

                // CASE B: Token number collision
                if (
                    errorMessage.includes(
                        "Tokens.doctor_id, Tokens.appointment_date, Tokens.token_number"
                    )
                ) {

                    console.log(
                        `Token collision. Retrying attempt ${attempt + 1}/5`
                    );

                    continue;
                }

                // CASE C: Other database error
                throw insertError;
            }
        }

        // 8. Booking attempts exhausted
        if (tokenId === null) {
            return reject(
                503,
                "The booking system is busy. Please try again."
            );
        }

        // 9. Fetch generated token number
        const created = await dbGet(
            `SELECT token_number
             FROM Tokens
             WHERE id = ?`,
            [tokenId]
        );

        if (!created) {
            console.error(
                "Created token could not be retrieved:",
                tokenId
            );

            return reject(
                500,
                "Booking was created, but confirmation could not be loaded. Please check your booking history."
            );
        }

        tokenNumber = created.token_number;

        // 10. Create audit log
        try {

            createAuditLog(
                req,
                "TOKEN_BOOKED",
                `Patient booked token ${tokenNumber}. Token ID: ${tokenId}, Hospital ID: ${hospital_id}, Doctor ID: ${doctor_id}, Appointment: ${appointment_date} ${appointment_time}.`
            );

        } catch (auditError) {

            console.error(
                "Audit log error:",
                auditError.message
            );
        }

        // 11. Send detailed booking notification
        try {

            createNotification(
                req.app.get("io"),
                patient_id,
                tokenId,
                "Token Booked Successfully",
                `Your appointment has been confirmed!

Hospital: ${hospital.name}
Doctor: ${doctor.name || "Doctor"}
Token Number: ${tokenNumber}
Appointment Date: ${appointment_date}
Appointment Time: ${appointment_time}`,
                "booking"
            );

        } catch (notificationError) {

            console.error(
                "Notification error:",
                notificationError.message
            );
        }

        // 12. AI waiting-time prediction
        let prediction = null;

        try {

            const ahead = await countActiveAhead(
                doctor_id,
                appointment_date,
                tokenNumber
            );

            prediction = await predictWait({
                doctorId: doctor_id,
                date: appointment_date,
                patientsAhead: ahead
            });

        } catch (predictionError) {

            console.error(
                "Prediction skipped:",
                predictionError.message
            );
        }

        // 13. Return booking confirmation
        return res.status(201).json({

            message: "Token booked successfully!",

            token: {
                id: tokenId,
                token_number: tokenNumber,
                appointment_date,
                appointment_time,

                estimated_wait: prediction
                    ? prediction.minutes
                    : (tokenNumber - 1) * 10,

                prediction,
                status: "booked"
            }
        });

    } catch (error) {

        console.error(
            "Token booking error:",
            error.message
        );

        if (!res.headersSent) {
            return res.status(500).json({
                message: "Token booking failed."
            });
        }
    }
});

module.exports = router;
