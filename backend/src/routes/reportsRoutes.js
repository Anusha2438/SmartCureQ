
const express = require("express");
const router = express.Router();

const db = require("../../database/database");
const adminMiddleware = require("../adminMiddleware");

// ADMIN REPORTS AND ANALYTICS
router.get("/summary", adminMiddleware, async (req, res) => {
    try {
        const { from, to } = req.query;

        // Validate date format
        const datePattern = /^\d{4}-\d{2}-\d{2}$/;

        if (
            (from && !datePattern.test(from)) ||
            (to && !datePattern.test(to))
        ) {
            return res.status(400).json({
                message: "Invalid date format. Use YYYY-MM-DD."
            });
        }

        if (from && to && from > to) {
            return res.status(400).json({
                message: "Start date cannot be after end date."
            });
        }

        let conditions = [];
        let params = [];

        if (from) {
            conditions.push("appointment_date >= ?");
            params.push(from);
        }

        if (to) {
            conditions.push("appointment_date <= ?");
            params.push(to);
        }

        const dateFilter = conditions.length
            ? "WHERE " + conditions.join(" AND ")
            : "";

        // Helper function for database queries
        const getAll = (sql, values = []) => {
            return new Promise((resolve, reject) => {
                db.all(sql, values, (err, rows) => {
                    if (err) reject(err);
                    else resolve(rows);
                });
            });
        };

        const getOne = (sql, values = []) => {
            return new Promise((resolve, reject) => {
                db.get(sql, values, (err, row) => {
                    if (err) reject(err);
                    else resolve(row);
                });
            });
        };

        // 1. Overall statistics
        const overall = await getOne(`
            SELECT
                (SELECT COUNT(*) FROM Users
                 WHERE role = 'patient') AS totalPatients,

                (SELECT COUNT(*) FROM Doctors)
                 AS totalDoctors,

                (SELECT COUNT(*) FROM Hospitals)
                 AS totalHospitals,

                (SELECT COUNT(*) FROM Tokens ${dateFilter})
                 AS totalTokens
        `, params);

        // 2. Token status statistics
        const statusRows = await getAll(`
            SELECT LOWER(status) AS status,
                   COUNT(*) AS count
            FROM Tokens
            ${dateFilter}
            GROUP BY LOWER(status)
        `, params);

        const statusCounts = {
            waiting: 0,
            called: 0,
            completed: 0,
            skipped: 0,
            other: 0
        };

        statusRows.forEach(row => {
            const status = row.status;

            if (status === "waiting" || status === "booked") {
                statusCounts.waiting += row.count;
            } else if (status === "called") {
                statusCounts.called += row.count;
            } else if (status === "completed") {
                statusCounts.completed += row.count;
            } else if (status === "skipped") {
                statusCounts.skipped += row.count;
            } else {
                statusCounts.other += row.count;
            }
        });

        // 3. Daily booking statistics
        const dailyBookings = await getAll(`
            SELECT appointment_date AS date,
                   COUNT(*) AS total
            FROM Tokens
            ${dateFilter}
            GROUP BY appointment_date
            ORDER BY appointment_date ASC
        `, params);

        // 4. Hospital-wise statistics
        const hospitalStats = await getAll(`
            SELECT
                H.id AS hospital_id,
                H.name AS hospital_name,
                COUNT(T.id) AS totalTokens,
                SUM(CASE WHEN LOWER(T.status) = 'completed'
                    THEN 1 ELSE 0 END) AS completed,
                SUM(CASE WHEN LOWER(T.status) IN ('booked', 'waiting')
                    THEN 1 ELSE 0 END) AS waiting
            FROM Hospitals H
            LEFT JOIN Tokens T
                ON H.id = T.hospital_id
                ${dateFilter ? "AND " + conditions.join(" AND ").replace(/appointment_date/g, "T.appointment_date") : ""}
            GROUP BY H.id, H.name
            ORDER BY totalTokens DESC
        `, params);

        // 5. Doctor-wise statistics
        const doctorStats = await getAll(`
            SELECT
                D.id AS doctor_id,
                U.name AS doctor_name,
                D.speciality,
                H.name AS hospital_name,
                COUNT(T.id) AS totalTokens,
                SUM(CASE WHEN LOWER(T.status) = 'completed'
                    THEN 1 ELSE 0 END) AS completed
            FROM Doctors D
            LEFT JOIN Users U ON D.user_id = U.id
            LEFT JOIN Hospitals H ON D.hospital_id = H.id
            LEFT JOIN Tokens T
                ON D.id = T.doctor_id
                ${dateFilter ? "AND " + conditions.join(" AND ").replace(/appointment_date/g, "T.appointment_date") : ""}
            GROUP BY D.id, U.name, D.speciality, H.name
            ORDER BY totalTokens DESC
        `, params);

        res.json({
            success: true,
            message: "Reports generated successfully",

            overview: {
                ...overall,
                ...statusCounts
            },

            statusBreakdown: statusRows,
            dailyBookings,
            hospitalStats,
            doctorStats
        });

    } catch (error) {
        console.error("Reports API error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to generate reports.",
            error: error.message
        });
    }
});

module.exports = router;
