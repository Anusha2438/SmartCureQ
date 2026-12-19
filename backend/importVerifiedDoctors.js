const db = require("./database/database");
const fs = require("fs");

const doctors = [
    // NANJAPPA HOSPITALS - ID 30
    { name: "Dr. Nanda K.S", hospital: 30, speciality: "Anaesthesiology", qualification: "MD, IDCCM, FCPM" },
    { name: "Dr. Manudeep A.R", hospital: 30, speciality: "Anaesthesiology", qualification: "MD, IDCCM" },
    { name: "Dr. Vijay Chandrappa B", hospital: 30, speciality: "Anaesthesiology", qualification: "MBBS, MD, IDCCM" },
    { name: "Dr. Ajeya Kashyap C. A.", hospital: 30, speciality: "Cardiology", qualification: "MBBS, MD General Medicine, DM Cardiology" },
    { name: "Dr. Ashwini Tatawati", hospital: 30, speciality: "Dermatology", qualification: "MD Dermatology" },
    { name: "Dr. Shivaraj Afzalpurkar", hospital: 30, speciality: "Gastroenterology", qualification: "MD General Medicine, DNB Gastroenterology, MNAMS" },
    { name: "Dr. Akash V Bhagoji", hospital: 30, speciality: "General Medicine", qualification: "MBBS, MD" },
    { name: "Dr. Ganeshgouda Majigoudra", hospital: 30, speciality: "Neurology", qualification: "MD General Medicine, DM Neurology" },
    { name: "Dr. Leela Sravanthi Veeradhi", hospital: 30, speciality: "Obstetrics and Gynaecology", qualification: "Fellowship in Gynaec Endoscopy, RGUHS" },
    { name: "Dr. Kiran Kumar K G", hospital: 30, speciality: "Orthopaedics", qualification: "MBBS, MS Orthopaedics, Fellowship in Hip and Knee Surgery" },
    { name: "Dr. Noothan P.T", hospital: 30, speciality: "Orthopaedics", qualification: "MS Orthopaedics" },

    // SS NARAYANA HEALTH SUPER SPECIALITY CENTRE - ID 10
    { name: "Dr. Anil Kumar J S", hospital: 10, speciality: "Paediatric Cardiology", qualification: "MBBS, MD Paediatric Cardiology, DrNB Paediatric Cardiology" },
    { name: "Dr. Ashwin D K", hospital: 10, speciality: "Medical Gastroenterology", qualification: "MBBS, MD General Medicine, DrNB Medical Gastroenterology" },
    { name: "Dr. Avinash K S", hospital: 10, speciality: "Neurosurgery", qualification: "MBBS, MS General Surgery, MCh Neurosurgery" },
    { name: "Dr. Dhananjay R S", hospital: 10, speciality: "Adult Cardiology", qualification: "MBBS, MD General Medicine, DrNB Cardiology" },
    { name: "Dr. Gautham A", hospital: 10, speciality: "Cardiac Surgery", qualification: "MBBS, DNB General Surgery, MCh Cardiothoracic and Vascular Surgery" },
    { name: "Dr. Girish C S", hospital: 10, speciality: "Urology", qualification: "MBBS, DNB General Surgery, MS General Surgery, MCh Urology" }
];

const run = (sql, params = []) =>
    new Promise((resolve, reject) =>
        db.run(sql, params, function (err) {
            if (err) reject(err);
            else resolve(this);
        })
    );

const get = (sql, params = []) =>
    new Promise((resolve, reject) =>
        db.get(sql, params, (err, row) =>
            err ? reject(err) : resolve(row)
        )
    );

async function main() {
    await db.ready;

    // Add booking control without changing existing doctors.
    const columns = await new Promise((resolve, reject) =>
        db.all("PRAGMA table_info(Doctors)", (err, rows) =>
            err ? reject(err) : resolve(rows)
        )
    );

    if (!columns.some(c => c.name === "booking_enabled")) {
        await run(
            "ALTER TABLE Doctors ADD COLUMN booking_enabled INTEGER NOT NULL DEFAULT 1"
        );
        console.log("Booking control column added.");
    }

    // Keep imported public-directory doctors out of appointment booking.
    // Existing and future admin-registered doctors retain booking_enabled = 1.
    const routeFile = "./src/routes/doctorRoutes.js";
    let route = fs.readFileSync(routeFile, "utf8");

    const oldCondition = "WHERE Doctors.hospital_id = ?";
    const newCondition =
        "WHERE Doctors.hospital_id = ? AND Doctors.booking_enabled = 1";

    if (!route.includes(newCondition)) {
        if (!route.includes(oldCondition)) {
            throw new Error("Could not safely locate hospital doctor query. No doctors imported.");
        }

        fs.copyFileSync(routeFile, routeFile + ".backup");
        route = route.replace(oldCondition, newCondition);
        fs.writeFileSync(routeFile, route, "utf8");
        console.log("Appointment API protected. Backup created.");
    }

    await run("BEGIN IMMEDIATE TRANSACTION");

    try {
        let added = 0;
        let skipped = 0;

        for (const d of doctors) {
            const hospital = await get(
                "SELECT id FROM Hospitals WHERE id = ?",
                [d.hospital]
            );

            if (!hospital) {
                console.log("Hospital not found. Skipped:", d.name);
                skipped++;
                continue;
            }

            const existing = await get(
                `SELECT id FROM Doctors
                 WHERE hospital_id = ? AND LOWER(name) = LOWER(?)`,
                [d.hospital, d.name]
            );

            if (existing) {
                skipped++;
                continue;
            }

            await run(
                `INSERT INTO Doctors
                (name, user_id, hospital_id, speciality, qualification,
                 experience, consultation_fee, booking_enabled)
                VALUES (?, NULL, ?, ?, ?, NULL, NULL, 0)`,
                [d.name, d.hospital, d.speciality, d.qualification]
            );

            added++;
            console.log("Added:", d.name);
        }

        await run("COMMIT");

        console.log("\nBULK IMPORT COMPLETED");
        console.log("Added:", added);
        console.log("Skipped:", skipped);
        console.log("Total source records:", doctors.length);
        console.log("Public-directory doctors are not enabled for booking.");
    } catch (error) {
        await run("ROLLBACK");
        throw error;
    }
}

main()
    .catch(error => {
        console.error("IMPORT FAILED:", error.message);
        process.exitCode = 1;
    });
