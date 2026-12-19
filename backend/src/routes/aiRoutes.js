const express = require("express");
const rateLimit = require("express-rate-limit");

const router = express.Router();

const authMiddleware = require("../authMiddleware");
const adminMiddleware = require("../adminMiddleware");
const createAuditLog = require("../auditHelper");

const { isConfigured } = require("../ai/aiClient");
const { triage } = require("../ai/triage");
const { LANGUAGES, getLanguage, setLanguage } = require("../ai/alerts");
const { buildInsights } = require("../ai/insights");

const aiLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 15,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: "Too many AI requests. Please wait a minute." }
});

const { today } = require("../dateHelper");

// Is the LLM connected? (rules still work without it)
router.get("/status", (req, res) => {
    res.json({ ai_enabled: isConfigured(), languages: LANGUAGES });
});

// Symptom triage + best doctor suggestion
router.post("/triage", authMiddleware, aiLimiter, async (req, res) => {
    const text = String(req.body.symptoms || "").trim();

    if (text.length < 3) {
        return res.status(400).json({ message: "Please describe your symptoms." });
    }
    if (text.length > 600) {
        return res.status(400).json({ message: "Please keep the description under 600 characters." });
    }

    const date = /^\d{4}-\d{2}-\d{2}$/.test(req.body.date || "") ? req.body.date : today();

    try {
        const result = await triage(text, date);

        createAuditLog(
            req,
            "AI_TRIAGE",
            `Symptom triage run. Suggested: ${result.speciality}, urgency: ${result.urgency}, source: ${result.source}.`
        );

        res.json({ message: "Triage complete.", date, ...result });
    } catch (error) {
        console.error("Triage error:", error.message);
        res.status(500).json({ message: "Unable to analyse symptoms right now." });
    }
});

// Patient alert language
router.get("/language", authMiddleware, async (req, res) => {
    res.json({ language: await getLanguage(req.user.id), languages: LANGUAGES });
});

router.put("/language", authMiddleware, async (req, res) => {
    try {
        await setLanguage(req.user.id, req.body.language);
        res.json({ message: "Alert language updated.", language: req.body.language });
    } catch (error) {
        res.status(400).json({ message: "Unsupported language." });
    }
});

// Admin insights
router.get("/insights", adminMiddleware, aiLimiter, async (req, res) => {
    try {
        res.json(await buildInsights());
    } catch (error) {
        console.error("Insights error:", error.message);
        res.status(500).json({ message: "Unable to generate insights." });
    }
});

module.exports = router;
