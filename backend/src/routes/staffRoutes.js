
const express = require("express");
const router = express.Router();

const db = require("../../database/database");
const bcrypt = require("bcryptjs");
const adminMiddleware = require("../adminMiddleware");

// GET ALL RECEPTIONISTS
router.get("/", adminMiddleware, (req, res) => {
    const query = `
        SELECT
            Users.id,
            Users.name,
            Users.email,
            Users.phone,
            Users.role,
            Hospitals.id AS hospital_id,
            Hospitals.name AS hospital_name
        FROM Users
        LEFT JOIN Hospitals
            ON Users.hospital_id = Hospitals.id
        WHERE Users.role = 'receptionist'
        ORDER BY Users.id DESC
    `;

    db.all(query, [], (err, staff) => {
        if (err) {
            return res.status(500).json({
                message: "Unable to fetch staff details."
            });
        }

        res.json({
            message: "Staff fetched successfully!",
            staff
        });
    });
});

// ADD NEW RECEPTIONIST
router.post("/", adminMiddleware, async (req, res) => {
    try {
        const { name, email, password, phone, hospital_id } = req.body;

        if (!name || !email || !password || !hospital_id) {
            return res.status(400).json({
                message: "Name, email, password and hospital are required."
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                message: "Password must contain at least 8 characters."
            });
        }

        const cleanEmail = email.trim().toLowerCase();
        const hospitalId = Number(hospital_id);

        if (!Number.isInteger(hospitalId) || hospitalId <= 0) {
            return res.status(400).json({
                message: "Please select a valid hospital."
            });
        }

        db.get(
            "SELECT id FROM Hospitals WHERE id = ?",
            [hospitalId],
            async (hospitalErr, hospital) => {
                if (hospitalErr) {
                    return res.status(500).json({
                        message: "Unable to verify hospital."
                    });
                }

                if (!hospital) {
                    return res.status(404).json({
                        message: "Selected hospital does not exist."
                    });
                }

                try {
                    const hashedPassword = await bcrypt.hash(password, 10);

                    db.run(
                        `INSERT INTO Users
                        (name, email, password, phone, role, hospital_id)
                        VALUES (?, ?, ?, ?, 'receptionist', ?)`,
                        [
                            name.trim(),
                            cleanEmail,
                            hashedPassword,
                            phone ? phone.trim() : null,
                            hospitalId
                        ],
                        function (err) {
                            if (err) {
                                if (err.message.includes("UNIQUE")) {
                                    return res.status(409).json({
                                        message: "Email already registered."
                                    });
                                }

                                return res.status(500).json({
                                    message: "Unable to register receptionist."
                                });
                            }

                            res.status(201).json({
                                message: "Receptionist registered successfully!",
                                staffId: this.lastID
                            });
                        }
                    );
                } catch (error) {
                    res.status(500).json({
                        message: "Unable to secure receptionist password."
                    });
                }
            }
        );
    } catch (error) {
        res.status(500).json({
            message: "Server error while registering receptionist."
        });
    }
});

// EDIT RECEPTIONIST
router.put("/:id", adminMiddleware, (req, res) => {
    const staffId = Number(req.params.id);
    const { name, phone, hospital_id } = req.body;

    if (!Number.isInteger(staffId) || staffId <= 0) {
        return res.status(400).json({
            message: "Invalid receptionist ID."
        });
    }

    if (!name || !name.trim() || hospital_id === undefined) {
        return res.status(400).json({
            message: "Name and hospital are required."
        });
    }

    const hospitalId = Number(hospital_id);

    if (!Number.isInteger(hospitalId) || hospitalId <= 0) {
        return res.status(400).json({
            message: "Please enter a valid hospital ID."
        });
    }

    db.get(
        "SELECT id FROM Hospitals WHERE id = ?",
        [hospitalId],
        (hospitalErr, hospital) => {
            if (hospitalErr) {
                return res.status(500).json({
                    message: "Unable to verify hospital."
                });
            }

            if (!hospital) {
                return res.status(404).json({
                    message: "Selected hospital does not exist."
                });
            }

            db.run(
                `UPDATE Users
                 SET name = ?, phone = ?, hospital_id = ?
                 WHERE id = ? AND role = 'receptionist'`,
                [
                    name.trim(),
                    phone && phone.trim() ? phone.trim() : null,
                    hospitalId,
                    staffId
                ],
                function (err) {
                    if (err) {
                        return res.status(500).json({
                            message: "Unable to update receptionist."
                        });
                    }

                    if (this.changes === 0) {
                        return res.status(404).json({
                            message: "Receptionist not found."
                        });
                    }

                    res.json({
                        message: "Receptionist details updated successfully!"
                    });
                }
            );
        }
    );
});

// DELETE RECEPTIONIST
router.delete("/:id", adminMiddleware, (req, res) => {
    const staffId = Number(req.params.id);

    if (!Number.isInteger(staffId) || staffId <= 0) {
        return res.status(400).json({
            message: "Invalid receptionist ID."
        });
    }

    db.run(
        `DELETE FROM Users
         WHERE id = ? AND role = 'receptionist'`,
        [staffId],
        function (err) {
            if (err) {
                if (err.message.toLowerCase().includes("foreign key")) {
                    return res.status(409).json({
                        message: "This receptionist is linked to other records and cannot be deleted."
                    });
                }

                return res.status(500).json({
                    message: "Unable to delete receptionist."
                });
            }

            if (this.changes === 0) {
                return res.status(404).json({
                    message: "Receptionist not found."
                });
            }

            res.json({
                message: "Receptionist deleted successfully!"
            });
        }
    );
});

module.exports = router;
