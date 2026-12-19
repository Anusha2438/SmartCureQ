const db = require("../database/database");

db.all("PRAGMA index_list(Tokens)", [], (err, rows) => {
    if (err) {
        console.error("Error:", err.message);
        return;
    }

    console.log("=== TOKENS DATABASE INDEXES ===");
    console.table(rows);

    const found = rows.some(
        index => index.name === "unique_active_patient_booking"
    );

    console.log(
        found
            ? "SUCCESS: Duplicate booking protection exists."
            : "WARNING: Duplicate booking protection not found."
    );
});
