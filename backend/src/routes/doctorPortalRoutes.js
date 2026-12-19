const { clearPredictionCache } = require("../ai/waitPredictor");

const express = require("express");
const router = express.Router();

const db = require("../../database/database");
const doctorMiddleware = require("../doctorMiddleware");
const createNotification = require("../notificationHelper");

// GET DOCTOR'S PATIENT QUEUE
router.get("/queue", doctorMiddleware, (req, res) => {
    const doctorId = req.user.doctor_id;

    const query = `
        SELECT
            Tokens.id,
            Tokens.token_number,
            Tokens.appointment_date,
            Tokens.status,
            Tokens.estimated_wait,
            Users.name AS patient_name,
            Users.phone AS patient_phone
        FROM Tokens
        JOIN Users ON Tokens.patient_id = Users.id
        WHERE Tokens.doctor_id = ?
        AND Tokens.appointment_date = DATE('now', 'localtime')
        ORDER BY Tokens.token_number ASC
    `;

    db.all(query, [doctorId], (err, patients) => {
        if (err) {
            return res.status(500).json({
                message: "Unable to fetch doctor queue."
            });
        }

        res.json({
            message: "Doctor queue fetched successfully!",
            patients
        });
    });
});

// MARK PATIENT AS COMPLETED
router.post("/:id/complete", doctorMiddleware, (req, res) => {
    const tokenId = req.params.id;
    const doctorId = req.user.doctor_id;

    // GET PATIENT DETAILS
    db.get(
        `SELECT patient_id, token_number
         FROM Tokens
         WHERE id = ?
         AND doctor_id = ?
         AND status = 'called'`,
        [tokenId, doctorId],
        (err, patient) => {

            if (err) {
                return res.status(500).json({
                    message: "Unable to find patient."
                });
            }

            if (!patient) {
                return res.status(400).json({
                    message: "Patient was not found or has not been called."
                });
            }

            // UPDATE TOKEN STATUS
            db.run(
                `UPDATE Tokens
                 SET status = 'completed', completed_at = CURRENT_TIMESTAMP
                 WHERE id = ?
                 AND doctor_id = ?
                 AND status = 'called'`,
                [tokenId, doctorId],
                function (updateErr) {

                    if (updateErr) {
                        return res.status(500).json({
                            message: "Unable to complete consultation."
                        });
                    }

                    if (this.changes === 0) {
                        return res.status(400).json({
                            message: "Patient could not be completed."
                        });
                    }

                    clearPredictionCache();

                    // SEND COMPLETION NOTIFICATION
                    const io = req.app.get("io");

                    createNotification(
                        io,
                        patient.patient_id,
                        tokenId,
                        "Consultation Completed",
                        `Your consultation for token number ${patient.token_number} has been completed successfully. Thank you for visiting SmartCure Q!`,
                        "completed"
                    );

                    res.json({
                        message: "Consultation marked as completed successfully!"
                    });
                }
            );
        }
    );
});

module.exports = router;

