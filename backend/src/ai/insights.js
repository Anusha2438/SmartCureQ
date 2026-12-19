// Admin insights: crowd patterns, doctor pace, no-show rate, plus a short
// AI-written summary with concrete recommendations (rules-based fallback).

const { all } = require("./aiData");
const { isConfigured, askClaude } = require("./aiClient");

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

async function gatherStats() {
    const [byHour, byDoctor, byDay, totals] = await Promise.all([
        all(`SELECT substr(appointment_time, 1, 2) AS hour, COUNT(*) AS tokens
             FROM Tokens WHERE appointment_time IS NOT NULL
             GROUP BY hour ORDER BY tokens DESC`),
        all(`SELECT d.id AS doctor_id, d.speciality, h.name AS hospital,
                    COUNT(t.id) AS tokens,
                    SUM(CASE WHEN t.status = 'completed' THEN 1 ELSE 0 END) AS completed,
                    SUM(CASE WHEN t.status = 'skipped' THEN 1 ELSE 0 END) AS skipped,
                    AVG(CASE WHEN t.called_at IS NOT NULL AND t.completed_at IS NOT NULL
                             THEN (julianday(t.completed_at) - julianday(t.called_at)) * 1440 END) AS avg_minutes
             FROM Doctors d
             JOIN Hospitals h ON h.id = d.hospital_id
             LEFT JOIN Tokens t ON t.doctor_id = d.id
             GROUP BY d.id ORDER BY tokens DESC`),
        all(`SELECT strftime('%w', appointment_date) AS dow, COUNT(*) AS tokens
             FROM Tokens GROUP BY dow ORDER BY tokens DESC`),
        all(`SELECT COUNT(*) AS tokens,
                    SUM(CASE WHEN status = 'skipped' THEN 1 ELSE 0 END) AS skipped
             FROM Tokens`)
    ]);

    const t = totals[0] || { tokens: 0, skipped: 0 };

    return {
        total_tokens: t.tokens,
        no_show_rate_percent: t.tokens ? Math.round((t.skipped / t.tokens) * 1000) / 10 : 0,
        peak_hours: byHour.slice(0, 3).map(r => ({ hour: `${r.hour}:00`, tokens: r.tokens })),
        busiest_days: byDay.slice(0, 3).map(r => ({ day: DAYS[Number(r.dow)], tokens: r.tokens })),
        doctors: byDoctor.map(d => ({
            doctor_id: d.doctor_id,
            speciality: d.speciality,
            hospital: d.hospital,
            tokens: d.tokens,
            completed: d.completed || 0,
            skipped: d.skipped || 0,
            no_show_rate_percent: d.tokens ? Math.round((d.skipped / d.tokens) * 1000) / 10 : 0,
            avg_consultation_minutes: d.avg_minutes ? Math.round(d.avg_minutes * 10) / 10 : null
        }))
    };
}

function ruleBasedRecommendations(stats) {
    const out = [];
    if (stats.total_tokens === 0) return ["No bookings yet. Insights appear once patients start booking tokens."];

    if (stats.peak_hours[0]) {
        out.push(`Peak demand is around ${stats.peak_hours[0].hour} (${stats.peak_hours[0].tokens} tokens). Consider adding reception staff or spreading slots at that hour.`);
    }
    if (stats.busiest_days[0]) {
        out.push(`${stats.busiest_days[0].day} is the busiest day. Make sure doctors' OPD schedules cover it.`);
    }
    if (stats.no_show_rate_percent >= 10) {
        out.push(`${stats.no_show_rate_percent}% of tokens are skipped. Send reminder alerts earlier to cut no-shows.`);
    }
    const slow = stats.doctors.filter(d => d.avg_consultation_minutes).sort((a, b) => b.avg_consultation_minutes - a.avg_consultation_minutes)[0];
    if (slow) {
        out.push(`${slow.speciality} (${slow.hospital}) has the longest average consultation at ${slow.avg_consultation_minutes} min. Allow more time per token there.`);
    }
    return out;
}

async function buildInsights() {
    const stats = await gatherStats();
    let summary = null;
    let source = "rules";

    if (isConfigured() && stats.total_tokens > 0) {
        try {
            summary = await askClaude({
                system:
`You are an operations analyst for a hospital queue system. From the JSON statistics, write 3-4 short bullet points
(each starting with "- ") of concrete, actionable recommendations for the hospital admin. Mention real numbers from the data.
Do not invent data. No medical advice.`,
                user: JSON.stringify(stats),
                maxTokens: 400
            });
            source = "ai";
        } catch (error) {
            console.error("AI insights failed, using rules:", error.message);
        }
    }

    const recommendations = summary
        ? summary.split("\n").map(l => l.replace(/^[-*•]\s*/, "").trim()).filter(Boolean)
        : ruleBasedRecommendations(stats);

    return { stats, recommendations, source };
}

module.exports = { buildInsights };
