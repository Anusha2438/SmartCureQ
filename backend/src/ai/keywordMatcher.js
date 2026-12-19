// Unicode-aware whole-word keyword matching for rule-based symptom triage.
// A small explicit list retains intentional medical word stems.
const WORD_PREFIXES = new Set(["pregnan", "menstrua", "gynec", "depress", "suicid"]);

function keywordMatches(text, keyword) {
    const normalized = String(text).toLocaleLowerCase().replace(/\s+/g, " ").trim();
    const term = String(keyword).toLocaleLowerCase().replace(/\s+/g, " ").trim();
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
    const suffix = WORD_PREFIXES.has(term) ? "[\\p{L}\\p{N}]*" : "";
    return new RegExp(`(?<![\\p{L}\\p{N}])${escaped}${suffix}(?![\\p{L}\\p{N}])`, "u").test(normalized);
}

module.exports = { keywordMatches };
