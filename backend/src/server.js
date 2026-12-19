
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const http = require("http");
const { Server } = require("socket.io");

const db = require("../database/database");
const { parts: nowParts } = require("./dateHelper");

const authRoutes = require("./routes/authRoutes");
const hospitalRoutes = require("./routes/hospitalRoutes");
const doctorRoutes = require("./routes/doctorRoutes");
const tokenRoutes = require("./routes/tokenRoutes");
const receptionistRoutes = require("./routes/receptionistRoutes");
const staffRoutes = require("./routes/staffRoutes");
const doctorPortalRoutes = require("./routes/doctorPortalRoutes");
const doctorScheduleRoutes = require("./routes/doctorScheduleRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const reportsRoutes = require("./routes/reportsRoutes");
const auditRoutes = require("./routes/auditRoutes");
const aiRoutes = require("./routes/aiRoutes");

const app = express();
app.set("trust proxy", 1);

// ---------- STARTUP SAFETY CHECKS ----------
const weakSecrets = [
    "",
    "secret",
    "changeme",
    "change-me-to-a-long-random-string"
];

if (
    !process.env.JWT_SECRET ||
    process.env.JWT_SECRET.length < 16 ||
    weakSecrets.includes(process.env.JWT_SECRET)
) {
    console.error(
        "STOP: JWT_SECRET is missing or too weak. Put a long random value in backend/.env"
    );
    console.error(
        'Generate one with: node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))"'
    );
    process.exit(1);
}

// ---------- CORS ----------
const allowedOrigins = [
    "https://smartcureq-backend.netlify.app",
    ...(process.env.CORS_ORIGINS || "")
        .split(",")
        .map(o => o.trim())
        .filter(Boolean)
];

function originAllowed(origin) {
    if (!origin || origin === "null") return true;

    if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
        return true;
    }

    return allowedOrigins.includes(origin);
}

const corsOptions = {
    origin: (origin, callback) =>
        callback(null, originAllowed(origin))
};

// ---------- CREATE HTTP SERVER ----------
const server = http.createServer(app);

// ---------- INITIALIZE SOCKET.IO ----------
const io = new Server(server, {
    cors: {
        origin: (origin, callback) =>
            callback(null, originAllowed(origin)),
        methods: ["GET", "POST", "PUT", "DELETE"]
    }
});

// MAKE SOCKET.IO AVAILABLE TO ROUTES
app.set("io", io);

// ---------- SOCKET AUTHENTICATION ----------
const jwt = require("jsonwebtoken");

io.use((socket, next) => {
    const token = socket.handshake.auth.token;

    if (!token) {
        return next(new Error("Authentication required"));
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        if (decoded.role !== "patient") {
            return next(new Error("Only patients can join this room"));
        }

        socket.patientId = decoded.id;
        next();

    } catch (error) {
        next(new Error("Invalid or expired session"));
    }
});

// ---------- SOCKET.IO CONNECTION ----------
io.on("connection", (socket) => {
    const patientId = socket.patientId;

    socket.join(`patient-${patientId}`);

    console.log(`Patient ${patientId} connected to notifications`);

    socket.on("disconnect", () => {
        console.log(`Patient ${patientId} disconnected`);
    });
});

// ---------- SECURITY HEADERS ----------
app.use(helmet({
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: "cross-origin" }
}));

app.use(cors(corsOptions));
app.use(express.json({ limit: "100kb" }));

// ---------- AUTH RATE LIMIT ----------
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    skipSuccessfulRequests: true,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        message: "Too many attempts. Please try again in 15 minutes."
    }
});

app.use("/api/auth", authLimiter);

// ---------- SERVE WEBSITE ----------
app.use(
    "/app",
    express.static(require("path").join(__dirname, "../../frontend"))
);

// ---------- BASIC ROUTES ----------
app.get("/", (req, res) => {
    res.send("Welcome to SmartCure Q Backend!");
});

app.get("/api/status", (req, res) => {
    res.json({
        message: "SmartCure Q API is working",
        status: "success"
    });
});

app.get("/api/database-status", (req, res) => {
    db.get("SELECT 1 AS result", (err, row) => {
        if (err) {
            return res.status(500).json({
                status: "error",
                message: err.message
            });
        }

        res.json({
            status: "success",
            message: "Database is connected!",
            result: row.result
        });
    });
});

// ---------- APPLICATION ROUTES ----------
app.use("/api/auth", authRoutes);
app.use("/api/hospitals", hospitalRoutes);
app.use("/api/doctors", doctorRoutes);
app.use("/api/tokens", tokenRoutes);
app.use("/api/receptionist", receptionistRoutes);
app.use("/api/staff", staffRoutes);
app.use("/api/doctor-portal", doctorPortalRoutes);
app.use("/api/doctor-schedules", doctorScheduleRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/reports", reportsRoutes);
app.use("/api/audit", auditRoutes);
app.use("/api/ai", aiRoutes);

const PORT = process.env.PORT || 5000;

// ---------- WARN ABOUT DEMO PASSWORDS ----------
async function warnAboutDemoPasswords() {
    const bcrypt = require("bcryptjs");

    const demo = {
        "admin@smartcure.com": "Admin@123",
        "reception@smartcure.com": "Reception@123",
        "doctor@smartcure.com": "Doctor@123"
    };

    for (const [email, password] of Object.entries(demo)) {
        db.get(
            "SELECT password FROM Users WHERE email = ?",
            [email],
            async (err, row) => {
                if (!err && row && await bcrypt.compare(password, row.password)) {
                    console.warn(
                        `WARNING: ${email} still uses the demo password. Change it: node changePassword.js ${email} "NewPassword1"`
                    );
                }
            }
        );
    }
}

// ---------- AUTOMATIC APPOINTMENT EXPIRY ----------
function expireOldAppointments(callback) {
    const current = nowParts();

    const sql = `
        UPDATE Tokens
        SET status = 'skipped'
        WHERE status = 'booked'
        AND appointment_date IS NOT NULL
        AND (
            appointment_date < ?
            OR (
                appointment_date = ?
                AND appointment_time IS NOT NULL
                AND appointment_time < ?
            )
        )
    `;

    db.run(
        sql,
        [current.date, current.date, current.time],
        function (err) {
            if (err) {
                console.error(
                    "Appointment expiry failed:",
                    err.message
                );
            } else {
                console.log(
                    "Expired appointments updated:",
                    this.changes
                );
            }

            callback();
        }
    );
}

// ---------- START SERVER ----------
db.ready.then(() => {

    // Expire past appointments for ALL patients before starting server.
    expireOldAppointments(() => {

        server.listen(PORT, () => {
            console.log(
                `SmartCure Q server running on http://localhost:${PORT}`
            );

            console.log("Socket.IO notification service is running!");

            // GEMINI AI CONFIGURATION CHECK
            if (
                !process.env.GEMINI_API_KEY ||
                !process.env.GEMINI_API_KEY.trim()
            ) {
                console.log(
                    "AI: Gemini key missing - using built-in rules."
                );
            } else {
                console.log("AI: Gemini configured successfully.");
            }

            warnAboutDemoPasswords();
        });

    });

}).catch(err => {
    console.error("Database startup failed:", err.message);
    process.exit(1);
});
