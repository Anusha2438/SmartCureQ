
const db = require("../database/database");

function createAuditLog(req, action, description = "") {
    try {
        const userId = req.user?.id || null;
        const userRole = req.user?.role || "unknown";

        const forwardedFor = req.headers["x-forwarded-for"];
        const ipAddress = forwardedFor
            ? forwardedFor.split(",")[0].trim()
            : req.ip || req.socket?.remoteAddress || "unknown";

        db.run(
            `INSERT INTO AuditLogs
            (user_id, user_role, action, description, ip_address)
            VALUES (?, ?, ?, ?, ?)`,
            [
                userId,
                userRole,
                action,
                description,
                ipAddress
            ],
            (err) => {
                if (err) {
                    console.error("Audit log error:", err.message);
                }
            }
        );
    } catch (error) {
        console.error("Audit helper error:", error.message);
    }
}

module.exports = createAuditLog;
