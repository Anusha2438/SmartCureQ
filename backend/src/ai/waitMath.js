// Pure statistical functions shared by the adaptive wait predictor and unit tests.
const PRIOR_MINUTES = 10;
const PRIOR_WEIGHT = 2;      // how many "virtual" consultations the prior is worth
const DECAY = 0.85;          // older consultations count less
const MIN_MINUTES = 1;
const MAX_MINUTES = 90;      // ignore forgotten "complete" clicks
const Z80 = 1.28;            // 80% interval

const parseUTC = value => new Date(String(value).replace(" ", "T") + "Z");

function minutesBetween(start, end) {
    return (parseUTC(end) - parseUTC(start)) / 60000;
}

// Pure function: durations are ordered newest first.
function summarize(durations, todayDurations = []) {
    const n = durations.length;

    let weightSum = 0, weighted = 0;
    durations.forEach((d, i) => {
        const w = Math.pow(DECAY, i);
        weightSum += w;
        weighted += w * d;
    });

    // Shrink towards the prior when there is little data
    let avg = (weighted + PRIOR_WEIGHT * PRIOR_MINUTES) / (weightSum + PRIOR_WEIGHT);

    // Blend in today's pace (needs at least 2 consultations today)
    if (todayDurations.length >= 2) {
        const todayAvg = todayDurations.reduce((a, b) => a + b, 0) / todayDurations.length;
        const w = Math.min(0.5, todayDurations.length / 10);
        avg = (1 - w) * avg + w * todayAvg;
    }

    let sd = 4; // default spread while data is thin
    if (n >= 3) {
        const mean = durations.reduce((a, b) => a + b, 0) / n;
        const variance = durations.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1);
        sd = Math.max(1.5, Math.sqrt(variance));
    }

    const confidence = n >= 15 ? "high" : n >= 5 ? "medium" : "low";
    return { avg, sd, sampleSize: n, confidence };
}

function estimate({ avg, sd, sampleSize, confidence }, patientsAhead, elapsedForCurrent = null) {
    let remainingCurrent = 0;
    if (elapsedForCurrent !== null) {
        remainingCurrent = Math.max(1, avg - elapsedForCurrent);
    }

    const minutes = patientsAhead * avg + remainingCurrent;
    const spread = Z80 * sd * Math.sqrt(Math.max(1, patientsAhead + (elapsedForCurrent !== null ? 1 : 0)));

    return {
        minutes: Math.round(minutes),
        low: Math.max(0, Math.round(minutes - spread)),
        high: Math.round(minutes + spread),
        confidence,
        avg_consultation_minutes: Math.round(avg * 10) / 10,
        sample_size: sampleSize
    };
}


module.exports = { PRIOR_MINUTES, MINUTES_BETWEEN: minutesBetween, MIN_MINUTES, MAX_MINUTES, summarize, estimate };
