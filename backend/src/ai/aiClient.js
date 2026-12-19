// SmartCure Q - Gemini AI Integration

function isConfigured() {
    return Boolean(
        process.env.GEMINI_API_KEY &&
        process.env.GEMINI_API_KEY.trim()
    );
}

async function askGemini({ system, user, maxTokens = 500 }) {

    if (!isConfigured()) {
        throw new Error("Gemini API key is missing");
    }

    const model = process.env.AI_MODEL || "gemini-3.5-flash-lite";

    const url =
        "https://generativelanguage.googleapis.com/v1beta/models/" +
        model + ":generateContent";

    const response = await fetch(url, {
        method: "POST",

        headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": process.env.GEMINI_API_KEY.trim()
        },

        body: JSON.stringify({
            systemInstruction: {
                parts: [
                    {
                        text: system || "You are a helpful assistant."
                    }
                ]
            },

            contents: [
                {
                    role: "user",
                    parts: [
                        { text: user }
                    ]
                }
            ],

            generationConfig: {
                maxOutputTokens: maxTokens
            }
        }),

        signal: AbortSignal.timeout(30000)
    });

    if (!response.ok) {

        let detail = "";

        try {
            const errorData = await response.json();
            detail = errorData.error?.message || "";
        } catch {}

        throw new Error(
            "Gemini request failed (" + response.status + ") " + detail
        );
    }

    const data = await response.json();

    const parts = data.candidates?.[0]?.content?.parts || [];

    const result = parts
        .filter(part => !part.thought)
        .map(part => part.text || "")
        .join("")
        .trim();

    if (!result) {
        throw new Error("Gemini returned an empty response");
    }

    return result;
}

async function askGeminiJSON(options) {

    const text = await askGemini(options);

    const match = text.match(/\{[\s\S]*\}/);

    if (!match) {
        throw new Error("AI returned no JSON");
    }

    return JSON.parse(match[0]);
}

// Keep compatibility with existing triage.js

module.exports = {
    isConfigured,
    askGemini,
    askGeminiJSON,
    askClaude: askGemini,
    askClaudeJSON: askGeminiJSON
};