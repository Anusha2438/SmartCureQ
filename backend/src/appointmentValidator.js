
// Pure validation rules for booking a token.

const DAY_NAMES = [
    "Sunday", "Monday", "Tuesday", "Wednesday",
    "Thursday", "Friday", "Saturday"
];

const MAX_DAYS_AHEAD = 30;

function isRealDate(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

    const [y, m, d] = value.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));

    return dt.getUTCFullYear() === y &&
        dt.getUTCMonth() === m - 1 &&
        dt.getUTCDate() === d;
}

function weekdayName(dateString) {
    const [y, m, d] = dateString.split("-").map(Number);

    return DAY_NAMES[
        new Date(Date.UTC(y, m - 1, d)).getUTCDay()
    ];
}

function daysBetween(fromDate, toDate) {
    const a = fromDate.split("-").map(Number);
    const b = toDate.split("-").map(Number);

    return Math.round(
        (Date.UTC(b[0], b[1] - 1, b[2]) -
         Date.UTC(a[0], a[1] - 1, a[2])) / 86400000
    );
}

function validateDateTime(date, time, now) {
    if (!isRealDate(date)) {
        return "Please choose a valid appointment date.";
    }

    if (!/^([01]\d|2[0-3]):([0-5]\d)$/.test(time || "")) {
        return "Please choose a valid appointment time.";
    }

    const diff = daysBetween(now.date, date);

    if (diff < 0) {
        return "You cannot book an appointment in the past.";
    }

    if (diff > MAX_DAYS_AHEAD) {
        return `Appointments can be booked up to ${MAX_DAYS_AHEAD} days in advance.`;
    }

    if (diff === 0 && time < now.time) {
        return "That time has already passed today. Please choose a later time.";
    }

    return null;
}

function validateAgainstSchedule(schedules, date, time) {

    // No schedule means appointment booking is not available.
    if (!schedules || schedules.length === 0) {
        return "OPD schedule has not been configured for this doctor.";
    }

    const day = weekdayName(date);

    const entry = schedules.find(
        s => s.day_of_week === day
    );

    if (!entry || Number(entry.is_available) !== 1) {
        return `The doctor is not available on ${day}s. Please check the OPD schedule.`;
    }

    if (time < entry.start_time || time > entry.end_time) {
        return `On ${day}s the doctor sees patients from ${entry.start_time} to ${entry.end_time}.`;
    }

    return null;
}

module.exports = {
    isRealDate,
    weekdayName,
    validateDateTime,
    validateAgainstSchedule,
    MAX_DAYS_AHEAD
};
