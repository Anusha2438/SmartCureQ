
const express = require("express");
const router = express.Router();

const db = require("../../database/database");
const authMiddleware = require("../authMiddleware");

// GET ALL NOTIFICATIONS OF LOGGED-IN PATIENT
router.get("/", authMiddleware, (req, res) => {

    const patientId = req.user.id;

    db.all(
        `SELECT * FROM Notifications
         WHERE patient_id = ?
         ORDER BY created_at DESC, id DESC`,
        [patientId],
        (err, notifications) => {

            if (err) {
                console.error("Notification error:", err.message);

                return res.status(500).json({
                    message: "Unable to fetch notifications."
                });
            }

            res.json({
                message: "Notifications fetched successfully!",
                notifications
            });
        }
    );
});

// GET UNREAD NOTIFICATION COUNT
router.get("/unread-count", authMiddleware, (req, res) => {

    const patientId = req.user.id;

    db.get(
        `SELECT COUNT(*) AS unread_count
         FROM Notifications
         WHERE patient_id = ? AND is_read = 0`,
        [patientId],
        (err, row) => {

            if (err) {
                return res.status(500).json({
                    message: "Unable to fetch unread count."
                });
            }

            res.json({
                unread_count: row.unread_count
            });
        }
    );
});

// MARK ONE NOTIFICATION AS READ
router.put("/:id/read", authMiddleware, (req, res) => {

    const notificationId = req.params.id;
    const patientId = req.user.id;

    db.run(
        `UPDATE Notifications
         SET is_read = 1
         WHERE id = ? AND patient_id = ?`,
        [notificationId, patientId],
        function (err) {

            if (err) {
                return res.status(500).json({
                    message: "Unable to update notification."
                });
            }

            if (this.changes === 0) {
                return res.status(404).json({
                    message: "Notification not found."
                });
            }

            res.json({
                message: "Notification marked as read!"
            });
        }
    );
});

// MARK ALL NOTIFICATIONS AS READ
router.put("/read-all", authMiddleware, (req, res) => {

    const patientId = req.user.id;

    db.run(
        `UPDATE Notifications
         SET is_read = 1
         WHERE patient_id = ? AND is_read = 0`,
        [patientId],
        function (err) {

            if (err) {
                return res.status(500).json({
                    message: "Unable to update notifications."
                });
            }

            res.json({
                message: "All notifications marked as read!",
                updated: this.changes
            });
        }
    );
});

module.exports = router;
