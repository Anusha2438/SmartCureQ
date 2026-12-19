const db = require("./database/database");

db.ready.then(() => {
    db.all(
        "SELECT sql FROM sqlite_master WHERE type='table' AND name='Tokens'",
        [],
        (err, rows) => {
            console.log("\n--- TOKENS TABLE ---");
            if (err) console.log(err.message);
            else console.log(rows);
        }
    );

    db.all(
        "SELECT DISTINCT status FROM Tokens",
        [],
        (err, rows) => {
            console.log("\n--- EXISTING STATUSES ---");
            if (err) console.log(err.message);
            else console.table(rows);
        }
    );
});
