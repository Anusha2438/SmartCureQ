
const db = require("../../database/postgres");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

// COMMON JWT TOKEN GENERATOR
const generateToken = (payload) => {
    if (!process.env.JWT_SECRET) {
        throw new Error("JWT_SECRET is missing in .env file");
    }

    return jwt.sign(payload, process.env.JWT_SECRET, {
        expiresIn: "1d"
    });
};

// COMMON EMAIL CLEANER
const cleanEmail = (email) => {
    return email.trim().toLowerCase();
};

// COMMON DUPLICATE EMAIL CHECK
const isDuplicateEmail = (error) => {
    return (
        error.code === "23505" ||
        error.code === "SQLITE_CONSTRAINT" ||
        error.code === "SQLITE_CONSTRAINT_UNIQUE" ||
        error.message?.toLowerCase().includes("unique constraint")
    );
};


// ==========================================
// PATIENT REGISTRATION
// ==========================================

exports.register = async (req, res) => {
    try {
        const { name, email, password, phone } = req.body;

        if (!name?.trim() || !email?.trim() || !password) {
            return res.status(400).json({
                success: false,
                message: "Name, email and password are required."
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                success: false,
                message: "Password must contain at least 8 characters."
            });
        }

        const normalizedEmail = cleanEmail(email);

        const hashedPassword = await bcrypt.hash(password, 10);

        const result = await db.query(
            `INSERT INTO users
             (name, email, password, phone, role)
             VALUES ($1, $2, $3, $4, 'patient')
             RETURNING id`,
            [
                name.trim(),
                normalizedEmail,
                hashedPassword,
                phone?.trim() || null
            ]
        );

        return res.status(201).json({
            success: true,
            message: "Patient registered successfully.",
            userId: result.rows[0].id
        });

    } catch (error) {

        if (isDuplicateEmail(error)) {
            return res.status(409).json({
                success: false,
                message: "This email is already registered. Please login."
            });
        }

        console.error("Registration error:", error);

        return res.status(500).json({
            success: false,
            message: "Server error during registration."
        });
    }
};


// ==========================================
// PATIENT LOGIN
// ==========================================

exports.login = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required."
            });
        }

        const normalizedEmail = cleanEmail(email);

        const result = await db.query(
            `SELECT * FROM users
             WHERE email = $1 AND role = 'patient'`,
            [normalizedEmail]
        );

        const user = result.rows[0];

        if (!user || !(await bcrypt.compare(password, user.password))) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password."
            });
        }

        const token = generateToken({
            id: user.id,
            role: user.role
        });

        return res.json({
            success: true,
            message: "Login successful.",
            token,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                phone: user.phone,
                role: user.role
            }
        });

    } catch (error) {
        console.error("Patient login error:", error);

        return res.status(500).json({
            success: false,
            message: "Server error during patient login."
        });
    }
};


// ==========================================
// RECEPTIONIST LOGIN
// ==========================================

exports.receptionistLogin = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required."
            });
        }

        const normalizedEmail = cleanEmail(email);

        const result = await db.query(
            `SELECT * FROM users
             WHERE email = $1 AND role = 'receptionist'`,
            [normalizedEmail]
        );

        const user = result.rows[0];

        if (!user || !(await bcrypt.compare(password, user.password))) {
            return res.status(401).json({
                success: false,
                message: "Invalid receptionist credentials."
            });
        }

        const token = generateToken({
            id: user.id,
            role: user.role,
            hospital_id: user.hospital_id
        });

        return res.json({
            success: true,
            message: "Receptionist login successful.",
            token,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
                hospital_id: user.hospital_id
            }
        });

    } catch (error) {
        console.error("Receptionist login error:", error);

        return res.status(500).json({
            success: false,
            message: "Server error during receptionist login."
        });
    }
};


// ==========================================
// DOCTOR LOGIN
// ==========================================

exports.doctorLogin = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required."
            });
        }

        const normalizedEmail = cleanEmail(email);

        const result = await db.query(
            `SELECT
                users.id,
                users.name,
                users.email,
                users.password,
                users.role,
                doctors.id AS doctor_id,
                doctors.hospital_id,
                doctors.speciality
             FROM users
             JOIN doctors ON doctors.user_id = users.id
             WHERE users.email = $1
             AND users.role = 'doctor'`,
            [normalizedEmail]
        );

        const user = result.rows[0];

        if (!user || !(await bcrypt.compare(password, user.password))) {
            return res.status(401).json({
                success: false,
                message: "Invalid doctor credentials."
            });
        }

        const token = generateToken({
            id: user.id,
            role: user.role,
            doctor_id: user.doctor_id,
            hospital_id: user.hospital_id
        });

        return res.json({
            success: true,
            message: "Doctor login successful.",
            token,
            user: {
                id: user.id,
                doctor_id: user.doctor_id,
                name: user.name,
                email: user.email,
                speciality: user.speciality,
                hospital_id: user.hospital_id,
                role: user.role
            }
        });

    } catch (error) {
        console.error("Doctor login error:", error);

        return res.status(500).json({
            success: false,
            message: "Server error during doctor login."
        });
    }
};


// ==========================================
// ADMIN LOGIN
// ==========================================

exports.adminLogin = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required."
            });
        }

        const normalizedEmail = cleanEmail(email);

        const result = await db.query(
            `SELECT * FROM users
             WHERE email = $1 AND role = 'admin'`,
            [normalizedEmail]
        );

        const user = result.rows[0];

        if (!user || !(await bcrypt.compare(password, user.password))) {
            return res.status(401).json({
                success: false,
                message: "Invalid admin credentials."
            });
        }

        const token = generateToken({
            id: user.id,
            role: user.role
        });

        return res.json({
            success: true,
            message: "Admin login successful.",
            token,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role
            }
        });

    } catch (error) {
        console.error("Admin login error:", error);

        return res.status(500).json({
            success: false,
            message: "Server error during admin login."
        });
    }
};
