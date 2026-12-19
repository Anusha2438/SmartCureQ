
const db = require("./database/database");
const bcrypt = require("bcryptjs");

const name = "SmartCure Admin";
const email = "admin@smartcure.com";
// Usage: node createAdmin.js [password]   (otherwise a random one is generated and printed)
const password = process.argv[2] || process.env.ADMIN_PASSWORD || require("crypto").randomBytes(6).toString("base64url") + "#9aA";

async function createAdmin() {
    try {
        const hashedPassword = await bcrypt.hash(password, 10);

        db.run(
            `INSERT INTO Users (name, email, password, role)
             VALUES (?, ?, ?, 'admin')`,
            [name, email, hashedPassword],
            function (err) {
                if (err) {
                    if (err.message.includes("UNIQUE")) {
                        console.log("Admin account already exists.");
                    } else {
                        console.log("Error:", err.message);
                    }
                } else {
                    console.log("Admin account created successfully!");
                    console.log("Email:", email);
                    console.log("Password:", password, "(save it now - it is not stored anywhere)");
                }

                db.close();
            }
        );
    } catch (error) {
        console.log("Error creating admin:", error.message);
        db.close();
    }
}

db.ready.then(createAdmin);
