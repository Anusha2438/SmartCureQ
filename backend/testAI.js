// Verifies that the configured Anthropic API key and model work.
// Run after setting ANTHROPIC_API_KEY: npm run test:ai
require("dotenv").config();
const { isConfigured, askClaude } = require("./src/ai/aiClient");
const { ruleBasedTriage } = require("./src/ai/triage");

(async () => {
    console.log("Rule-based fallback check:", ruleBasedTriage("I need a yearly checkup").speciality);

    if (!isConfigured()) {
        console.error("LIVE AI TEST NOT RUN: ANTHROPIC_API_KEY is missing.");
        console.error("Set it in backend/.env locally and in Render -> Environment for deployment.");
        process.exit(1);
    }

    try {
        const reply = await askClaude({
            system: "Reply with the single word OK.",
            user: "ping",
            maxTokens: 10
        });
        if (!reply) throw new Error("Anthropic returned an empty response.");
        console.log("Live Anthropic AI call succeeded. Model replied:", JSON.stringify(reply));
    } catch (error) {
        console.error("Live AI call FAILED:", error.message);
        console.error("Check the API key, AI_MODEL, account access, billing and network connection.");
        process.exit(1);
    }
})();
