
// Run with: node tests/unit.test.js (no server needed)

const assert = require("assert");
const v = require("../src/appointmentValidator");
const { summarize, estimate } = require("../src/ai/waitMath");
const { keywordMatches } = require("../src/ai/keywordMatcher");

// ------------------------------------------
// 1. DATE AND TIME VALIDATION
// ------------------------------------------

const now = {
    date: "2026-12-17",
    time: "12:00"
};

const cases = [
    ["past date", v.validateDateTime("2026-12-16", "10:00", now), /past/],
    ["past time today", v.validateDateTime("2026-12-17", "11:59", now), /passed/],
    ["later today ok", v.validateDateTime("2026-12-17", "12:00", now), null],
    ["bad date", v.validateDateTime("2026-02-31", "10:00", now), /valid appointment date/],
    ["bad time", v.validateDateTime("2026-12-20", "25:00", now), /valid appointment time/],
    ["too far", v.validateDateTime("2027-03-01", "10:00", now), /30 days/],
    ["ok", v.validateDateTime("2026-12-30", "10:00", now), null]
];

cases.forEach(([name, got, expect]) => {
    if (expect === null) {
        assert.strictEqual(got, null, name);
    } else {
        assert.ok(expect.test(got), `${name}: got ${got}`);
    }
});

// ------------------------------------------
// 2. OPD SCHEDULE VALIDATION
// ------------------------------------------

const sched = [
    {
        day_of_week: "Wednesday",
        start_time: "09:00",
        end_time: "13:00",
        is_available: 1
    },
    {
        day_of_week: "Sunday",
        start_time: "09:00",
        end_time: "13:00",
        is_available: 0
    }
];

// Correct weekday
assert.strictEqual(
    v.weekdayName("2026-12-30"),
    "Wednesday"
);

// Booking within OPD timings should be allowed
assert.strictEqual(
    v.validateAgainstSchedule(sched, "2026-12-30", "10:00"),
    null
);

// Booking outside OPD timings should be rejected
assert.match(
    v.validateAgainstSchedule(sched, "2026-12-30", "15:00"),
    /09:00 to 13:00/
);

// Booking on a day without a schedule should be rejected
assert.match(
    v.validateAgainstSchedule(sched, "2026-12-29", "10:00"),
    /not available on Tuesday/
);

// Booking on an unavailable day should be rejected
assert.match(
    v.validateAgainstSchedule(sched, "2026-12-27", "10:00"),
    /not available on Sunday/
);

// No OPD schedule configured should be rejected
assert.match(
    v.validateAgainstSchedule([], "2026-12-29", "10:00"),
    /OPD schedule has not been configured/
);

// Null schedule should also be rejected
assert.match(
    v.validateAgainstSchedule(null, "2026-12-29", "10:00"),
    /OPD schedule has not been configured/
);

// Database string value "1" should be treated as available
const stringSchedule = [
    {
        day_of_week: "Wednesday",
        start_time: "09:00",
        end_time: "13:00",
        is_available: "1"
    }
];

assert.strictEqual(
    v.validateAgainstSchedule(stringSchedule, "2026-12-30", "10:00"),
    null
);

// String value "0" should be treated as unavailable
const unavailableSchedule = [
    {
        day_of_week: "Wednesday",
        start_time: "09:00",
        end_time: "13:00",
        is_available: "0"
    }
];

assert.match(
    v.validateAgainstSchedule(unavailableSchedule, "2026-12-30", "10:00"),
    /not available on Wednesday/
);

// ------------------------------------------
// 3. AI WAIT-TIME PREDICTION TESTS
// ------------------------------------------

// Slow doctors must give longer waits than fast doctors.
const slow = estimate(summarize(Array(20).fill(15)), 3);
const fast = estimate(summarize(Array(20).fill(5)), 3);

assert.ok(
    slow.minutes > fast.minutes * 1.8,
    "slow vs fast"
);

// No historical data should give low confidence
assert.strictEqual(
    estimate(summarize([]), 2).confidence,
    "low"
);

// More data should give high confidence
assert.strictEqual(
    slow.confidence,
    "high"
);

// Zero patients ahead should give zero waiting time
assert.strictEqual(
    estimate(summarize([]), 0).minutes,
    0
);

// ------------------------------------------
// 4. AI KEYWORD MATCHING TESTS
// ------------------------------------------

// "ear" should not match inside "yearly"
assert.strictEqual(
    keywordMatches("I need a yearly checkup", "ear"),
    false
);

// "ear" should match a complete word
assert.strictEqual(
    keywordMatches("I have ear pain", "ear"),
    true
);

// Partial keyword matching
assert.strictEqual(
    keywordMatches("I am pregnant", "pregnan"),
    true
);

// Full phrase matching
assert.strictEqual(
    keywordMatches("chest pain", "chest pain"),
    true
);

// ------------------------------------------
// 5. TEST RESULT
// ------------------------------------------

console.log("All unit tests passed.");
