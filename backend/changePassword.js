// Change any user's password (use this before putting the app online):
//   node changePassword.js admin@smartcure.com "MyNewStrongPassword1"
const db = require("./database/database");
const bcrypt = require("bcryptjs");

const [email, password] = process.argv.slice(2);

if (!email || !password || password.length < 8) {
    console.log('Usage: node changePassword.js <email> "<new password, 8+ characters>"');
    process.exit(1);
}

db.ready.then(async () => {
    const hash = await bcrypt.hash(password, 10);
    db.run("UPDATE Users SET password = ? WHERE email = ?", [hash, email.toLowerCase()], function (err) {
        if (err) console.log("Error:", err.message);
        else if (this.changes === 0) console.log("No user with that email.");
        else console.log("Password updated for", email);
        process.exit(0);
    });
});
