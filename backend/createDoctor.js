
const db = require("./database/database");
const bcrypt = require("bcryptjs");

const name = "SmartCure Doctor";
const email = "doctor@smartcure.com";
// Usage: node createDoctor.js [password]
const password = process.argv[2] || process.env.DOCTOR_PASSWORD || require("crypto").randomBytes(6).toString("base64url") + "#9aA";

async function createDoctor() {
    try {
        const hashedPassword = await bcrypt.hash(password, 10);

        db.get(
            "SELECT id FROM Users WHERE email = ?",
            [email],
            (err, existingUser) => {
                if (err) {
                    console.log("Database error:", err.message);
                    return db.close();
                }

                if (existingUser) {
                    db.run(
                        "UPDATE Doctors SET user_id = ? WHERE id = 1",
                        [existingUser.id],
                        function (updateErr) {
                            if (updateErr) {
                                console.log(updateErr.message);
                            } else {
                                console.log("Doctor account already exists and is linked!");
                            }
                            db.close();
                        }
                    );
                    return;
                }

                db.run(
                    `INSERT INTO Users (name, email, password, role)
                     VALUES (?, ?, ?, 'doctor')`,
                    [name, email, hashedPassword],
                    function (insertErr) {
                        if (insertErr) {
                            console.log("Account creation error:", insertErr.message);
                            return db.close();
                        }

                        const userId = this.lastID;

                        db.run(
                            "UPDATE Doctors SET user_id = ? WHERE id = 1",
                            [userId],
                            function (updateErr) {
                                if (updateErr) {
                                    console.log("Doctor linking error:", updateErr.message);
                                } else if (this.changes === 0) {
                                    console.log("Doctor profile with ID 1 was not found.");
                                } else {
                                    console.log("Doctor account created and linked successfully!");
                                    console.log("Email:", email);
                                    console.log("Password:", password);
                                }

                                db.close();
                            }
                        );
                    }
                );
            }
        );
    } catch (error) {
        console.log("Error:", error.message);
        db.close();
    }
}

db.ready.then(createDoctor);
