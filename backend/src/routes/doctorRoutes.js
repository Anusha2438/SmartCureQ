const express = require("express");
const router = express.Router();

const db = require("../../database/database");
const bcrypt = require("bcryptjs");
const adminMiddleware = require("../adminMiddleware");
const createAuditLog = require("../auditHelper");

// =====================================
// GET ALL DOCTORS
// =====================================

router.get("/", (req, res) => {
    const query = `
        SELECT
            Doctors.id,
            Doctors.user_id,
            Doctors.hospital_id,
            Doctors.speciality,
            Doctors.qualification,
            Doctors.experience,
            Doctors.consultation_fee,
            Doctors.booking_enabled,
            COALESCE(Users.name, 'Doctor') AS name,
            Users.email,
            Users.phone,
            Hospitals.name AS hospital_name,
            Hospitals.address AS hospital_address
        FROM Doctors
        LEFT JOIN Users ON Doctors.user_id = Users.id
        JOIN Hospitals ON Doctors.hospital_id = Hospitals.id
        ORDER BY Doctors.speciality
    `;

    db.all(query, [], (err, doctors) => {
        if (err) {
            console.error("GET ALL DOCTORS ERROR:", err);

            return res.status(500).json({
                message: "Unable to fetch doctors."
            });
        }

        res.json({
            message: "Doctors fetched successfully",
            doctors
        });
    });
});

// =====================================
// GET DOCTORS BY HOSPITAL
// =====================================

router.get("/hospital/:hospitalId", (req, res) => {
    const hospitalId = Number(req.params.hospitalId);

    if (!Number.isInteger(hospitalId) || hospitalId <= 0) {
        return res.status(400).json({
            message: "Invalid hospital ID."
        });
    }

    const query = `
        SELECT
            Doctors.id,
            Doctors.user_id,
            Doctors.hospital_id,
            Doctors.speciality,
            Doctors.qualification,
            Doctors.experience,
            Doctors.consultation_fee,
            Doctors.booking_enabled,
            COALESCE(Users.name, 'Doctor') AS name,
            Hospitals.name AS hospital_name
        FROM Doctors
        LEFT JOIN Users ON Doctors.user_id = Users.id
        JOIN Hospitals ON Doctors.hospital_id = Hospitals.id
        WHERE Doctors.hospital_id = ?
        AND Doctors.booking_enabled = 1
        ORDER BY Doctors.speciality
    `;

    db.all(query, [hospitalId], (err, doctors) => {
        if (err) {
            console.error("HOSPITAL DOCTORS ERROR:", err);

            return res.status(500).json({
                message: "Unable to fetch hospital doctors."
            });
        }

        res.json({
            message: "Hospital doctors fetched successfully",
            doctors
        });
    });
});

// =====================================
// REGISTER NEW DOCTOR (ADMIN ONLY)
// =====================================

router.post("/", adminMiddleware, async (req, res) => {
    const {
        name,
        email,
        password,
        phone,
        hospital_id,
        speciality,
        qualification,
        experience,
        consultation_fee
    } = req.body;

    if (
        !name || !email || !password || !hospital_id ||
        !speciality || !qualification ||
        experience === undefined ||
        consultation_fee === undefined
    ) {
        return res.status(400).json({
            message: "Please provide all required doctor details."
        });
    }

    if (password.length < 8) {
        return res.status(400).json({
            message: "Password must contain at least 8 characters."
        });
    }

    const experienceValue = Number(experience);
    const feeValue = Number(consultation_fee);
    const hospitalId = Number(hospital_id);
    const cleanEmail = email.trim().toLowerCase();

    if (
        !Number.isInteger(hospitalId) || hospitalId <= 0 ||
        !Number.isInteger(experienceValue) ||
        experienceValue < 0 ||
        !Number.isFinite(feeValue) || feeValue < 0
    ) {
        return res.status(400).json({
            message: "Please enter valid hospital, experience and fee values."
        });
    }

    if (
        !name.trim() ||
        !speciality.trim() ||
        !qualification.trim() ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)
    ) {
        return res.status(400).json({
            message: "Please enter valid doctor details and email."
        });
    }

    try {
        const hashedPassword = await bcrypt.hash(password, 10);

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
                        message: "Selected hospital not found."
                    });
                }

                db.serialize(() => {
                    db.run("BEGIN TRANSACTION", (beginErr) => {
                        if (beginErr) {
                            return res.status(500).json({
                                message: "Unable to start registration."
                            });
                        }

                        db.run(
                            `INSERT INTO Users
                            (name, email, password, phone, role, hospital_id)
                            VALUES (?, ?, ?, ?, 'doctor', ?)`,
                            [
                                name.trim(),
                                cleanEmail,
                                hashedPassword,
                                phone ? phone.trim() : null,
                                hospitalId
                            ],
                            function (userErr) {
                                if (userErr) {
                                    return db.run("ROLLBACK", () => {
                                        if (
                                            userErr.message.includes("UNIQUE")
                                        ) {
                                            return res.status(409).json({
                                                message: "Email already registered."
                                            });
                                        }

                                        res.status(500).json({
                                            message: "Unable to register doctor account."
                                        });
                                    });
                                }

                                const userId = this.lastID;

                                db.run(
                                    `INSERT INTO Doctors
                                    (
                                        user_id,
                                        hospital_id,
                                        speciality,
                                        qualification,
                                        experience,
                                        consultation_fee,
                                        booking_enabled
                                    )
                                    VALUES (?, ?, ?, ?, ?, ?, 1)`,
                                    [
                                        userId,
                                        hospitalId,
                                        speciality.trim(),
                                        qualification.trim(),
                                        experienceValue,
                                        feeValue
                                    ],
                                    function (doctorErr) {
                                        if (doctorErr) {
                                            return db.run("ROLLBACK", () => {
                                                res.status(500).json({
                                                    message: "Unable to register doctor."
                                                });
                                            });
                                        }

                                        const doctorId = this.lastID;

                                        const days = [
                                            "Monday",
                                            "Tuesday",
                                            "Wednesday",
                                            "Thursday",
                                            "Friday",
                                            "Saturday"
                                        ];

                                        const isDermatology =
                                            speciality.toLowerCase()
                                                .includes("dermat");

                                        const startTime =
                                            isDermatology ? "10:00" : "09:00";

                                        const endTime =
                                            isDermatology ? "14:00" : "13:00";

                                        const scheduleInsert = db.prepare(
                                            `INSERT INTO DoctorSchedules
                                            (
                                                doctor_id,
                                                day_of_week,
                                                start_time,
                                                end_time,
                                                is_available
                                            )
                                            VALUES (?, ?, ?, ?, 1)`
                                        );

                                        days.forEach(day => {
                                            scheduleInsert.run([
                                                doctorId,
                                                day,
                                                startTime,
                                                endTime
                                            ]);
                                        });

                                        scheduleInsert.finalize(scheduleErr => {
                                            if (scheduleErr) {
                                                return db.run("ROLLBACK", () => {
                                                    res.status(500).json({
                                                        message: "Unable to create doctor schedule."
                                                    });
                                                });
                                            }

                                            db.run("COMMIT", commitErr => {
                                                if (commitErr) {
                                                    return db.run("ROLLBACK", () => {
                                                        res.status(500).json({
                                                            message: "Unable to complete registration."
                                                        });
                                                    });
                                                }

                                                createAuditLog(
                                                    req,
                                                    "DOCTOR_ADDED",
                                                    `Admin registered doctor: ${name.trim()}. Doctor ID: ${doctorId}, User ID: ${userId}, Hospital ID: ${hospitalId}.`
                                                );

                                                res.status(201).json({
                                                    message: "Doctor registered successfully!",
                                                    doctorId,
                                                    userId
                                                });
                                            });
                                        });
                                    }
                                );
                            }
                        );
                    });
                });
            }
        );
    } catch (error) {
        console.error("DOCTOR REGISTRATION ERROR:", error);

        res.status(500).json({
            message: "Server error during doctor registration."
        });
    }
});

// =====================================
// UPDATE DOCTOR (ADMIN ONLY)
// =====================================

router.put("/:id", adminMiddleware, (req, res) => {
    const doctorId = Number(req.params.id);

    if (!Number.isInteger(doctorId) || doctorId <= 0) {
        return res.status(400).json({
            message: "Invalid doctor ID."
        });
    }

    const {
        name,
        email,
        phone,
        hospital_id,
        speciality,
        qualification,
        experience,
        consultation_fee
    } = req.body;

    const allowedFields = [
        "name",
        "email",
        "phone",
        "hospital_id",
        "speciality",
        "qualification",
        "experience",
        "consultation_fee"
    ];

    if (!allowedFields.some(field =>
        Object.prototype.hasOwnProperty.call(req.body, field)
    )) {
        return res.status(400).json({
            message: "Please provide at least one field to update."
        });
    }

    db.get(
        `SELECT
            Doctors.*,
            Users.name AS name,
            Users.email,
            Users.phone
         FROM Doctors
         LEFT JOIN Users ON Doctors.user_id = Users.id
         WHERE Doctors.id = ?`,
        [doctorId],
        (err, doctor) => {
            if (err) {
                return res.status(500).json({
                    message: "Unable to find doctor."
                });
            }

            if (!doctor) {
                return res.status(404).json({
                    message: "Doctor not found."
                });
            }

            const updatedName = name !== undefined
                ? String(name).trim()
                : doctor.name;

            const updatedEmail = email !== undefined
                ? String(email).trim().toLowerCase()
                : doctor.email;

            const updatedPhone = phone !== undefined
                ? (String(phone).trim() || null)
                : doctor.phone;

            const updatedHospitalId = hospital_id !== undefined
                ? Number(hospital_id)
                : doctor.hospital_id;

            const updatedSpeciality = speciality !== undefined
                ? String(speciality).trim()
                : doctor.speciality;

            const updatedQualification = qualification !== undefined
                ? String(qualification).trim()
                : doctor.qualification;

            const updatedExperience = experience !== undefined
                ? Number(experience)
                : Number(doctor.experience);

            const updatedFee = consultation_fee !== undefined
                ? Number(consultation_fee)
                : Number(doctor.consultation_fee);

            if (
                !Number.isInteger(updatedHospitalId) ||
                updatedHospitalId <= 0 ||
                !Number.isInteger(updatedExperience) ||
                updatedExperience < 0 ||
                !Number.isFinite(updatedFee) ||
                updatedFee < 0 ||
                !updatedSpeciality ||
                !updatedQualification
            ) {
                return res.status(400).json({
                    message: "Please enter valid doctor details."
                });
            }

            if (doctor.user_id && (
                !updatedName ||
                !updatedEmail ||
                !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(updatedEmail)
            )) {
                return res.status(400).json({
                    message: "Please enter a valid doctor name and email."
                });
            }

            db.get(
                "SELECT id FROM Hospitals WHERE id = ?",
                [updatedHospitalId],
                (hospitalErr, hospital) => {
                    if (hospitalErr) {
                        return res.status(500).json({
                            message: "Unable to verify hospital."
                        });
                    }

                    if (!hospital) {
                        return res.status(404).json({
                            message: "Selected hospital not found."
                        });
                    }

                    const performUpdate = () => {
                        db.serialize(() => {
                            db.run("BEGIN TRANSACTION", beginErr => {
                                if (beginErr) {
                                    return res.status(500).json({
                                        message: "Unable to start update."
                                    });
                                }

                                db.run(
                                    `UPDATE Doctors SET
                                        hospital_id = ?,
                                        speciality = ?,
                                        qualification = ?,
                                        experience = ?,
                                        consultation_fee = ?
                                     WHERE id = ?`,
                                    [
                                        updatedHospitalId,
                                        updatedSpeciality,
                                        updatedQualification,
                                        updatedExperience,
                                        updatedFee,
                                        doctorId
                                    ],
                                    updateErr => {
                                        if (updateErr) {
                                            return db.run("ROLLBACK", () => {
                                                res.status(500).json({
                                                    message: "Unable to update doctor."
                                                });
                                            });
                                        }

                                        const finishUpdate = () => {
                                            db.run("COMMIT", commitErr => {
                                                if (commitErr) {
                                                    return db.run("ROLLBACK", () => {
                                                        res.status(500).json({
                                                            message: "Unable to complete update."
                                                        });
                                                    });
                                                }

                                                createAuditLog(
                                                    req,
                                                    "DOCTOR_UPDATED",
                                                    `Admin updated doctor ID: ${doctorId}.`
                                                );

                                                res.json({
                                                    message: "Doctor updated successfully!"
                                                });
                                            });
                                        };

                                        if (!doctor.user_id) {
                                            return finishUpdate();
                                        }

                                        db.run(
                                            `UPDATE Users SET
                                                name = ?,
                                                email = ?,
                                                phone = ?,
                                                hospital_id = ?
                                             WHERE id = ?
                                             AND role = 'doctor'`,
                                            [
                                                updatedName,
                                                updatedEmail,
                                                updatedPhone,
                                                updatedHospitalId,
                                                doctor.user_id
                                            ],
                                            userErr => {
                                                if (userErr) {
                                                    return db.run("ROLLBACK", () => {
                                                        res.status(
                                                            userErr.message.includes("UNIQUE")
                                                                ? 409 : 500
                                                        ).json({
                                                            message: userErr.message.includes("UNIQUE")
                                                                ? "Email already registered."
                                                                : "Unable to update doctor account."
                                                        });
                                                    });
                                                }

                                                finishUpdate();
                                            }
                                        );
                                    }
                                );
                            });
                        });
                    };

                    if (!doctor.user_id) {
                        return performUpdate();
                    }

                    db.get(
                        "SELECT id FROM Users WHERE email = ? AND id != ?",
                        [updatedEmail, doctor.user_id],
                        (emailErr, existingUser) => {
                            if (emailErr) {
                                return res.status(500).json({
                                    message: "Unable to verify email."
                                });
                            }

                            if (existingUser) {
                                return res.status(409).json({
                                    message: "Email already registered."
                                });
                            }

                            performUpdate();
                        }
                    );
                }
            );
        }
    );
});

// =====================================
// DELETE DOCTOR (ADMIN ONLY)
// =====================================

router.delete("/:id", adminMiddleware, (req, res) => {
    const doctorId = Number(req.params.id);

    if (!Number.isInteger(doctorId) || doctorId <= 0) {
        return res.status(400).json({
            message: "Invalid doctor ID."
        });
    }

    db.get(
        "SELECT user_id FROM Doctors WHERE id = ?",
        [doctorId],
        (err, doctor) => {
            if (err) {
                return res.status(500).json({
                    message: "Unable to find doctor."
                });
            }

            if (!doctor) {
                return res.status(404).json({
                    message: "Doctor not found."
                });
            }

            db.get(
                `SELECT
                    (SELECT COUNT(*) FROM Tokens
                     WHERE doctor_id = ?) AS tokenCount,
                    (SELECT COUNT(*) FROM DoctorSchedules
                     WHERE doctor_id = ?) AS scheduleCount`,
                [doctorId, doctorId],
                (checkErr, result) => {
                    if (checkErr) {
                        return res.status(500).json({
                            message: "Unable to check doctor records."
                        });
                    }

                    if (
                        result.tokenCount > 0 ||
                        result.scheduleCount > 0
                    ) {
                        return res.status(409).json({
                            message: "Cannot delete doctor because appointment or OPD schedule records exist."
                        });
                    }

                    db.serialize(() => {
                        db.run("BEGIN TRANSACTION", beginErr => {
                            if (beginErr) {
                                return res.status(500).json({
                                    message: "Unable to start deletion."
                                });
                            }

                            db.run(
                                "DELETE FROM Doctors WHERE id = ?",
                                [doctorId],
                                function (deleteErr) {
                                    if (deleteErr || this.changes === 0) {
                                        return db.run("ROLLBACK", () => {
                                            res.status(500).json({
                                                message: "Unable to delete doctor."
                                            });
                                        });
                                    }

                                    const finishDelete = () => {
                                        db.run("COMMIT", commitErr => {
                                            if (commitErr) {
                                                return db.run("ROLLBACK", () => {
                                                    res.status(500).json({
                                                        message: "Unable to complete deletion."
                                                    });
                                                });
                                            }

                                            createAuditLog(
                                                req,
                                                "DOCTOR_DELETED",
                                                `Admin deleted doctor ID: ${doctorId}.`
                                            );

                                            res.json({
                                                message: "Doctor deleted successfully!"
                                            });
                                        });
                                    };

                                    if (!doctor.user_id) {
                                        return finishDelete();
                                    }

                                    db.run(
                                        `DELETE FROM Users
                                         WHERE id = ?
                                         AND role = 'doctor'`,
                                        [doctor.user_id],
                                        userErr => {
                                            if (userErr) {
                                                return db.run("ROLLBACK", () => {
                                                    res.status(500).json({
                                                        message: "Unable to delete doctor account."
                                                    });
                                                });
                                            }

                                            finishDelete();
                                        }
                                    );
                                }
                            );
                        });
                    });
                }
            );
        }
    );
});

module.exports = router;