
const db = require("./database/database");
const bcrypt = require("bcryptjs");

function run(sql, params = []) {
    return new Promise((resolve, reject) => {
        db.run(sql, params, function (err) {
            if (err) reject(err);
            else resolve(this);
        });
    });
}

function get(sql, params = []) {
    return new Promise((resolve, reject) => {
        db.get(sql, params, (err, row) => {
            if (err) reject(err);
            else resolve(row);
        });
    });
}

async function createHospitalStaff() {
    try {
        // Hospital 2 and Hospital 3
        const hospitals = [
            {
                id: 2,
                name: "Sanjeevini",
                speciality: "Dermatologist",
                receptionistEmail: "reception.sanjeevini@smartcure.com",
                doctorEmail: "doctor.sanjeevini@smartcure.com"
            },
            {
                id: 3,
                name: "Government District",
                speciality: "General Physician",
                receptionistEmail: "reception.government@smartcure.com",
                doctorEmail: "doctor.government@smartcure.com"
            }
        ];

        // Correct the existing City Care doctor's hospital assignment
        await run(`
            UPDATE Users
            SET hospital_id = 1
            WHERE id = (
                SELECT user_id FROM Doctors WHERE id = 1
            )
        `);

        for (const hospital of hospitals) {
            // Generate a one-time random password unless an operator explicitly
            // supplies one through the environment. Never ship shared defaults.

            // CREATE RECEPTIONIST
            let receptionist = await get(
                "SELECT id FROM Users WHERE email = ?",
                [hospital.receptionistEmail]
            );

            if (!receptionist) {
                const receptionistPassword = process.env.RECEPTIONIST_PASSWORD
                    || require("crypto").randomBytes(12).toString("base64url") + "Aa1!";
                const hashedPassword = await bcrypt.hash(receptionistPassword, 10);

                await run(
                    `INSERT INTO Users
                     (name, email, password, role, hospital_id)
                     VALUES (?, ?, ?, 'receptionist', ?)`,
                    [
                        hospital.name + " Receptionist",
                        hospital.receptionistEmail,
                        hashedPassword,
                        hospital.id
                    ]
                );
                console.log(`Created receptionist ${hospital.receptionistEmail}; one-time password: ${receptionistPassword}`);
            } else {
                await run(
                    "UPDATE Users SET hospital_id = ? WHERE id = ?",
                    [hospital.id, receptionist.id]
                );
            }

            // CREATE DOCTOR LOGIN
            const doctorProfile = await get(
                "SELECT id, user_id FROM Doctors WHERE hospital_id = ?",
                [hospital.id]
            );

            if (!doctorProfile) {
                console.log(
                    "No doctor profile found for " + hospital.name
                );
                continue;
            }

            let doctorUser = await get(
                "SELECT id FROM Users WHERE email = ?",
                [hospital.doctorEmail]
            );

            if (!doctorUser) {
                const doctorPassword = process.env.DOCTOR_PASSWORD
                    || require("crypto").randomBytes(12).toString("base64url") + "Aa1!";
                const hashedPassword = await bcrypt.hash(doctorPassword, 10);

                const result = await run(
                    `INSERT INTO Users
                     (name, email, password, role, hospital_id)
                     VALUES (?, ?, ?, 'doctor', ?)`,
                    [
                        hospital.name + " Doctor",
                        hospital.doctorEmail,
                        hashedPassword,
                        hospital.id
                    ]
                );

                doctorUser = { id: result.lastID };
                console.log(`Created doctor ${hospital.doctorEmail}; one-time password: ${doctorPassword}`);
            }

            await run(
                "UPDATE Users SET hospital_id = ? WHERE id = ?",
                [hospital.id, doctorUser.id]
            );

            await run(
                "UPDATE Doctors SET user_id = ? WHERE id = ?",
                [doctorUser.id, doctorProfile.id]
            );

            console.log(hospital.name + " staff configured!");
        }

        console.log("Hospital staff setup completed!");

    } catch (error) {
        console.log("Setup error:", error.message);
    } finally {
        db.close();
    }
}

db.ready.then(createHospitalStaff);
