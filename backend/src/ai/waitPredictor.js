// Adaptive waiting-time predictor.
//
// Instead of the old fixed "patients ahead x 10 min", this learns each
// doctor's real consultation pace from completed tokens (called_at ->
// completed_at), then:
//   1. weights recent consultations more (exponential decay),
//   2. shrinks towards a 10-minute prior when data is thin,
//   3. blends in today's pace so a slow day is noticed quickly,
//   4. subtracts time already spent on the patient currently inside,
//   5. returns an 80% range and a confidence level.

const { all, get } = require("./aiData");

const { PRIOR_MINUTES, MINUTES_BETWEEN: minutesBetween, MIN_MINUTES, MAX_MINUTES, summarize, estimate } = require("./waitMath");

const cache = new Map(); // doctorId -> { at, value }
const CACHE_MS = 20000;

async function loadStats(doctorId, date) {
    const key = `${doctorId}|${date}`;
    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < CACHE_MS) return hit.value;

    const rows = await all(
        `SELECT called_at, completed_at, appointment_date, estimated_wait
         FROM Tokens
         WHERE doctor_id = ? AND status = 'completed'
           AND called_at IS NOT NULL AND completed_at IS NOT NULL
         ORDER BY completed_at DESC LIMIT 60`,
        [doctorId]
    );

    const durations = [], todayDurations = [];
    let demoSampleSize = 0;
    rows.forEach(row => {
        const d = minutesBetween(row.called_at, row.completed_at);
        if (d >= MIN_MINUTES && d <= MAX_MINUTES) {
            durations.push(d);
            if (Number(row.estimated_wait) === -1) demoSampleSize++;
            if (row.appointment_date === date) todayDurations.push(d);
        }
    });

    const current = await get(
        `SELECT called_at FROM Tokens
         WHERE doctor_id = ? AND appointment_date = ? AND status = 'called'
           AND called_at IS NOT NULL
         ORDER BY called_at DESC LIMIT 1`,
        [doctorId, date]
    );

    const value = {
        summary: summarize(durations, todayDurations),
        current,
        demoSampleSize,
        realSampleSize: durations.length - demoSampleSize
    };
    cache.set(key, { at: Date.now(), value });
    return value;
}

// Main entry point
async function predictWait({ doctorId, date, patientsAhead }) {
    try {
        const { summary, current, demoSampleSize, realSampleSize } = await loadStats(doctorId, date);
        const elapsed = current ? Math.max(0, minutesBetween(current.called_at, new Date().toISOString().replace("T", " ").slice(0, 19))) : null;
        return {
            ...estimate(summary, patientsAhead, elapsed),
            demo_sample_size: demoSampleSize,
            real_sample_size: realSampleSize,
            data_source: demoSampleSize > 0 && realSampleSize > 0 ? "mixed data" : demoSampleSize > 0 ? "demo data" : realSampleSize > 0 ? "real consultation data" : "default estimate"
        };
    } catch (error) {
        console.error("Wait prediction failed, using default:", error.message);
        return {
            minutes: patientsAhead * PRIOR_MINUTES,
            low: Math.max(0, patientsAhead * PRIOR_MINUTES - 5),
            high: patientsAhead * PRIOR_MINUTES + 5,
            confidence: "low",
            avg_consultation_minutes: PRIOR_MINUTES,
            sample_size: 0,
            demo_sample_size: 0,
            real_sample_size: 0,
            data_source: "default estimate"
        };
    }
}

// Number of active tokens in front of a given token number
async function countActiveAhead(doctorId, date, tokenNumber) {
    const row = await get(
        `SELECT COUNT(*) AS n FROM Tokens
         WHERE doctor_id = ? AND appointment_date = ?
           AND token_number < ? AND status IN ('booked', 'waiting')`,
        [doctorId, date, tokenNumber]
    );
    return row ? row.n : 0;
}

// Number waiting right now for a doctor/date (for "if I book now")
async function countWaiting(doctorId, date) {
    const row = await get(
        `SELECT COUNT(*) AS n FROM Tokens
         WHERE doctor_id = ? AND appointment_date = ?
           AND status IN ('booked', 'waiting')`,
        [doctorId, date]
    );
    return row ? row.n : 0;
}

function clearPredictionCache() {
    cache.clear();
    console.log("AI prediction cache refreshed.");
}

module.exports = {
    predictWait,
    summarize,
    estimate,
    countActiveAhead,
    countWaiting,
    clearPredictionCache
};
