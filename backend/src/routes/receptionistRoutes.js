const { clearPredictionCache } = require("../ai/waitPredictor");
const express = require("express");
const router = express.Router();
const { today: todayDate } = require("../dateHelper");

const db = require("../../database/database");
const receptionistMiddleware = require("../receptionistMiddleware");
const createNotification = require("../notificationHelper");
const createAuditLog = require("../auditHelper");

// GET TODAY'S PATIENT QUEUE
router.get("/queue", receptionistMiddleware, (req, res) => {

    const hospitalId = req.user.hospital_id;

    if (!hospitalId) {
        return res.status(403).json({
            message: "No hospital assigned to this receptionist."
        });
    }

    const appointmentDate = todayDate();

    const query = `
        SELECT
            Tokens.id,
            Tokens.token_number,
            Tokens.appointment_date,
            Tokens.status,
            Tokens.estimated_wait,
            Users.name AS patient_name,
            Doctors.speciality
        FROM Tokens
        JOIN Users ON Tokens.patient_id = Users.id
        JOIN Doctors ON Tokens.doctor_id = Doctors.id
        WHERE Tokens.hospital_id = ?
        AND Tokens.appointment_date = ?
        ORDER BY Tokens.token_number ASC
    `;

    db.all(query, [hospitalId, appointmentDate], (err, patients) => {
        if (err) {
            return res.status(500).json({
                message: "Unable to fetch patient queue."
            });
        }

        res.json({
            message: "Today's patient queue fetched successfully!",
            patients
        });
    });
});


// CALL NEXT PATIENT
router.post("/call-next", receptionistMiddleware, (req, res) => {

    const hospitalId = req.user.hospital_id;

    const appointmentDate = todayDate();

    db.run("BEGIN IMMEDIATE", (err) => {
        if (err) {
            return res.status(500).json({
                message: "Unable to start queue operation."
            });
        }

        db.get(
            `SELECT Tokens.id,
                    Tokens.patient_id,
                    Tokens.token_number,
                    Users.name AS patient_name,
                    Doctors.speciality
             FROM Tokens
             JOIN Users ON Tokens.patient_id = Users.id
             JOIN Doctors ON Tokens.doctor_id = Doctors.id
             WHERE Tokens.hospital_id = ?
             AND Tokens.appointment_date = ?
             AND Tokens.status IN ('booked', 'waiting')
             ORDER BY Tokens.token_number ASC
             LIMIT 1`,
            [hospitalId, appointmentDate],
            (selectErr, patient) => {

                if (selectErr) {
                    return db.run("ROLLBACK", () => {
                        res.status(500).json({
                            message: "Unable to find the next patient."
                        });
                    });
                }

                if (!patient) {
                    return db.run("COMMIT", () => {
                        res.json({
                            message: "There are no more patients waiting."
                        });
                    });
                }

                db.run(
                    `UPDATE Tokens
                     SET status = 'called', called_at = CURRENT_TIMESTAMP
                     WHERE id = ?
                     AND hospital_id = ?
                     AND status IN ('booked', 'waiting')`,
                    [patient.id, hospitalId],
                    function (updateErr) {

                        if (updateErr || this.changes !== 1) {
                            return db.run("ROLLBACK", () => {
                                res.status(500).json({
                                    message: "Unable to call the patient."
                                });
                            });
                        }

                        db.run("COMMIT", (commitErr) => {
                            if (commitErr) {
                                return db.run("ROLLBACK", () => {
                                    res.status(500).json({
                                        message: "Unable to save queue update."
                                    });
                                });
                            }

                            clearPredictionCache();

                            // AUDIT LOG
                            createAuditLog(
                                req,
                                "TOKEN_CALLED",
                                `Receptionist called token ${patient.token_number}. Token ID: ${patient.id}, Hospital ID: ${hospitalId}.`
                            );

                            // SEND NOTIFICATION TO PATIENT
                            const io = req.app.get("io");

                            createNotification(
                                io,
                                patient.patient_id,
                                patient.id,
                                "Your Token Has Been Called!",
                                `Your token number is ${patient.token_number}. Please proceed to the doctor's room.`,
                                "called"
                            );

                            res.json({
                                message: "Next patient called successfully!",
                                patient: {
                                    ...patient,
                                    status: "called"
                                }
                            });
                        });
                    }
                );
            }
        );
    });
});


// MARK PATIENT AS COMPLETED
router.post("/:id/complete", receptionistMiddleware, (req, res) => {

    const tokenId = req.params.id;
    const hospitalId = req.user.hospital_id;

    db.get(
        `SELECT patient_id, token_number
         FROM Tokens
         WHERE id = ? AND hospital_id = ? AND status = 'called'`,
        [tokenId, hospitalId],
        (err, patient) => {

            if (err) {
                return res.status(500).json({
                    message: "Unable to find patient."
                });
            }

            if (!patient) {
                return res.status(400).json({
                    message: "Patient not found or has not been called yet."
                });
            }

            db.run(
                `UPDATE Tokens
                 SET status = 'completed', completed_at = CURRENT_TIMESTAMP
                 WHERE id = ? AND hospital_id = ? AND status = 'called'`,
                [tokenId, hospitalId],
                function (updateErr) {

                    if (updateErr) {
                        return res.status(500).json({
                            message: "Unable to update patient status."
                        });
                    }

                    if (this.changes === 0) {
                        return res.status(400).json({
                            message: "Patient could not be completed."
                        });
                    }

                    clearPredictionCache();

                            // AUDIT LOG
                    createAuditLog(
                        req,
                        "TOKEN_COMPLETED",
                        `Receptionist completed consultation for token ${patient.token_number}. Token ID: ${tokenId}, Hospital ID: ${hospitalId}.`
                    );

                    // SEND COMPLETION NOTIFICATION
                    const io = req.app.get("io");

                    createNotification(
                        io,
                        patient.patient_id,
                        tokenId,
                        "Consultation Completed",
                        "Your consultation has been completed successfully. Thank you for visiting SmartCure Q!",
                        "completed"
                    );

                    res.json({
                        message: "Patient consultation completed successfully!"
                    });
                }
            );
        }
    );
});


// SKIP PATIENT
router.post("/:id/skip", receptionistMiddleware, (req, res) => {

    const tokenId = req.params.id;
    const hospitalId = req.user.hospital_id;

    db.get(
        `SELECT patient_id, token_number
         FROM Tokens
         WHERE id = ? AND hospital_id = ?
         AND status IN ('booked', 'waiting', 'called')`,
        [tokenId, hospitalId],
        (err, patient) => {

            if (err) {
                return res.status(500).json({
                    message: "Unable to find patient."
                });
            }

            if (!patient) {
                return res.status(400).json({
                    message: "Patient cannot be skipped."
                });
            }

            db.run(
                `UPDATE Tokens
                 SET status = 'skipped'
                 WHERE id = ? AND hospital_id = ?
                 AND status IN ('booked', 'waiting', 'called')`,
                [tokenId, hospitalId],
                function (updateErr) {

                    if (updateErr) {
                        return res.status(500).json({
                            message: "Unable to skip patient."
                        });
                    }

                    if (this.changes === 0) {
                        return res.status(400).json({
                            message: "Patient cannot be skipped."
                        });
                    }

                    clearPredictionCache();

                            // AUDIT LOG
                    createAuditLog(
                        req,
                        "TOKEN_SKIPPED",
                        `Receptionist skipped token ${patient.token_number}. Token ID: ${tokenId}, Hospital ID: ${hospitalId}.`
                    );

                    // SEND SKIPPED NOTIFICATION
                    const io = req.app.get("io");

                    createNotification(
                        io,
                        patient.patient_id,
                        tokenId,
                        "Your Token Has Been Skipped",
                        "Your token was skipped by the receptionist. Please contact the reception desk for assistance.",
                        "skipped"
                    );

                    res.json({
                        message: "Patient skipped successfully!"
                    });
                }
            );
        }
    );
});

module.exports = router;

