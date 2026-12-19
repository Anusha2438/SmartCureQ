const db = require("./database/database");

db.all(
    "SELECT id, doctor_id, called_at, completed_at FROM Tokens WHERE status = ? ORDER BY id DESC LIMIT 5",
    ["completed"],
    (err, rows) => {
        if (err) console.error(err);
        else console.table(rows);
    }
);
