
const express = require("express");
const router = express.Router();

const db = require("../../database/database");
const adminMiddleware = require("../adminMiddleware");

// GET ALL AUDIT LOGS (Admin only)
router.get("/", adminMiddleware, (req, res) => {
    const query = `
        SELECT
            AuditLogs.*,
            Users.name AS user_name
        FROM AuditLogs
        LEFT JOIN Users ON AuditLogs.user_id = Users.id
        ORDER BY AuditLogs.created_at DESC
    `;

    db.all(query, [], (err, logs) => {
        if (err) {
            console.error("Audit logs error:", err.message);

            return res.status(500).json({
                message: "Unable to fetch audit logs."
            });
        }

        res.json({
            message: "Audit logs fetched successfully.",
            logs
        });
    });
});

module.exports = router;
