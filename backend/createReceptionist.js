
const db = require("./database/database");
const bcrypt = require("bcryptjs");

const name = "SmartCure Receptionist";
const email = "reception@smartcure.com";
// Usage: node createReceptionist.js [password]
const password = process.argv[2] || process.env.RECEPTIONIST_PASSWORD || require("crypto").randomBytes(6).toString("base64url") + "#9aA";

async function createReceptionist() {
    try {
        const hashedPassword = await bcrypt.hash(password, 10);

        db.run(
            `INSERT INTO Users (name, email, password, role)
             VALUES (?, ?, ?, 'receptionist')`,
            [name, email, hashedPassword],
            function (err) {
                if (err) {
                    if (err.message.includes("UNIQUE")) {
                        console.log("Receptionist account already exists.");
                    } else {
                        console.log("Error:", err.message);
                    }
                } else {
                    console.log("Receptionist account created successfully!");
                    console.log("Email:", email);
                    console.log("Password:", password);
                }

                db.close();
            }
        );
    } catch (error) {
        console.log("Error creating receptionist:", error.message);
        db.close();
    }
}

db.ready.then(createReceptionist);
