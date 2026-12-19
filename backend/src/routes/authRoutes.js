
const express = require("express");
const router = express.Router();

const {
    register,
    login,
    receptionistLogin,
    doctorLogin,
    adminLogin
} = require("../controllers/authController");

router.post("/register", register);
router.post("/login", login);

// Receptionist login
router.post("/receptionist-login", receptionistLogin);

// Doctor login
router.post("/doctor-login", doctorLogin);

// Admin login
router.post("/admin-login", adminLogin);

module.exports = router;
