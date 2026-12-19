
const express = require("express");
const router = express.Router();

const db = require("../../database/database");
const adminMiddleware = require("../adminMiddleware");
const createAuditLog = require("../auditHelper");

// GET ALL HOSPITALS (Public)
router.get("/", (req, res) => {
    db.all(
        "SELECT * FROM Hospitals ORDER BY name",
        [],
        (err, hospitals) => {
            if (err) {
                return res.status(500).json({
                    message: "Unable to fetch hospitals"
                });
            }

            res.json({
                message: "Hospitals fetched successfully",
                hospitals
            });
        }
    );
});

// ADD NEW HOSPITAL (Admin only)
router.post("/", adminMiddleware, (req, res) => {
    const { name, address, area, phone } = req.body || {};

    if (!name || !address || !name.trim() || !address.trim()) {
        return res.status(400).json({
            message: "Hospital name and address are required."
        });
    }

    db.run(
        `INSERT INTO Hospitals (name, address, area, phone)
         VALUES (?, ?, ?, ?)`,
        [
            name.trim(),
            address.trim(),
            area || null,
            phone || null
        ],
        function (err) {
            if (err) {
                return res.status(500).json({
                    message: "Unable to add hospital."
                });
            }

            createAuditLog(
                req,
                "HOSPITAL_ADDED",
                `Admin added hospital: ${name.trim()}. Hospital ID: ${this.lastID}.`
            );

            res.status(201).json({
                message: "Hospital added successfully!",
                hospitalId: this.lastID
            });
        }
    );
});

// UPDATE HOSPITAL (Admin only)
router.put("/:id", adminMiddleware, (req, res) => {
    const { name, address, area, phone } = req.body || {};
    const hospitalId = req.params.id;

    if (!name || !address || !name.trim() || !address.trim()) {
        return res.status(400).json({
            message: "Hospital name and address are required."
        });
    }

    db.run(
        `UPDATE Hospitals
         SET name = ?, address = ?, area = ?, phone = ?
         WHERE id = ?`,
        [
            name.trim(),
            address.trim(),
            area || null,
            phone || null,
            hospitalId
        ],
        function (err) {
            if (err) {
                return res.status(500).json({
                    message: "Unable to update hospital."
                });
            }

            if (this.changes === 0) {
                return res.status(404).json({
                    message: "Hospital not found."
                });
            }

            createAuditLog(
                req,
                "HOSPITAL_UPDATED",
                `Admin updated hospital ID: ${hospitalId}, Name: ${name.trim()}.`
            );

            res.json({
                message: "Hospital updated successfully!"
            });
        }
    );
});

// DELETE HOSPITAL (Admin only)
router.delete("/:id", adminMiddleware, (req, res) => {
    const hospitalId = req.params.id;

    db.get(
        `SELECT
            (SELECT COUNT(*) FROM Doctors WHERE hospital_id = ?) AS doctorCount,
            (SELECT COUNT(*) FROM Tokens WHERE hospital_id = ?) AS tokenCount`,
        [hospitalId, hospitalId],
        (err, result) => {
            if (err) {
                return res.status(500).json({
                    message: "Unable to check hospital records."
                });
            }

            if (result.doctorCount > 0 || result.tokenCount > 0) {
                return res.status(409).json({
                    message: "Cannot delete this hospital because it has doctor or appointment records."
                });
            }

            db.run(
                "DELETE FROM Hospitals WHERE id = ?",
                [hospitalId],
                function (deleteErr) {
                    if (deleteErr) {
                        return res.status(500).json({
                            message: "Unable to delete hospital."
                        });
                    }

                    if (this.changes === 0) {
                        return res.status(404).json({
                            message: "Hospital not found."
                        });
                    }

                    createAuditLog(
                        req,
                        "HOSPITAL_DELETED",
                        `Admin deleted hospital ID: ${hospitalId}.`
                    );

                    res.json({
                        message: "Hospital deleted successfully!"
                    });
                }
            );
        }
    );
});

module.exports = router;
