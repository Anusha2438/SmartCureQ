const db = require("./database/database");

db.serialize(() => {
    db.run(
        `ALTER TABLE Users ADD COLUMN hospital_id INTEGER`,
        (err) => {
            if (err && !err.message.includes("duplicate column name")) {
                console.log("Error adding hospital_id:", err.message);
                db.close();
                return;
            }

            db.run(
                `UPDATE Users
                 SET hospital_id = 1
                 WHERE email = 'reception@smartcure.com'
                 AND role = 'receptionist'`,
                function (updateErr) {
                    if (updateErr) {
                        console.log("Assignment error:", updateErr.message);
                    } else if (this.changes === 0) {
                        console.log("Receptionist account not found.");
                    } else {
                        console.log("Receptionist assigned to hospital successfully!");
                    }

                    db.close();
                }
            );
        }
    );
});