// One definition of "today" and "now" for the whole app, in the hospital's time zone.
// (Render servers run in UTC, which is 5.5 hours behind India - without this,
//  "today" and appointment times would be wrong in the morning.)

const TIMEZONE = process.env.TIMEZONE || "Asia/Kolkata";

function parts(date = new Date()) {
    const f = new Intl.DateTimeFormat("en-CA", {
        timeZone: TIMEZONE, hourCycle: "h23",
        year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit"
    });
    const p = Object.fromEntries(f.formatToParts(date).map(x => [x.type, x.value]));
    return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}

const today = () => parts().date;
const nowTime = () => parts().time;

module.exports = { TIMEZONE, today, nowTime, parts };
