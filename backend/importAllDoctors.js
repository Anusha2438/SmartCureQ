
const db = require("./database/database");

// Verified hospital IDs from the current SmartCure Q database.
const doctors = [

    // ==========================================
    // HOSPITAL 16 - AARAIKE SUPER SPECIALITY
    // Source: Official Aaraike doctor directory
    // ==========================================

    { hospital_id: 16, name: "Dr. T.G. Ravikumar", speciality: "General Surgeon", qualification: "MBBS, MS" },
    { hospital_id: 16, name: "Dr. Sreenivas S.", speciality: "General & Laparoscopic Surgeon", qualification: "MBBS, MS" },
    { hospital_id: 16, name: "Dr. Ashok Kumar V", speciality: "Physician & Nephrologist", qualification: "MBBS, MD" },
    { hospital_id: 16, name: "Dr. Laksmidevi K", speciality: "Obstetrician & Gynecologist", qualification: "MBBS, MS" },
    { hospital_id: 16, name: "Dr. Halesha B", speciality: "Obstetrician & Gynecologist", qualification: "MBBS, MS" },
    { hospital_id: 16, name: "Dr. Girish D.C", speciality: "Orthopedician", qualification: "MBBS, D Ortho" },
    { hospital_id: 16, name: "Dr. Mallikarjuna Reddy", speciality: "Orthopedician", qualification: "MBBS, MS" },
    { hospital_id: 16, name: "Dr. Dhruva V", speciality: "Orthopedician (Arthroscopy)", qualification: "MBBS, MS, FIJR" },
    { hospital_id: 16, name: "Dr. Lingaraj A.P", speciality: "Joint Replacement Specialist", qualification: "MBBS, MS" },
    { hospital_id: 16, name: "Dr. Abhishek R.G", speciality: "Pediatrician & Neonatologist", qualification: "MBBS, MD" },
    { hospital_id: 16, name: "Dr. Pragya Pradhan", speciality: "Pediatrician & Neonatologist", qualification: "MBBS, MD" },
    { hospital_id: 16, name: "Dr. Harsha Bullapur", speciality: "Pediatric Surgeon", qualification: "MBBS, MS, DNB" },
    { hospital_id: 16, name: "Dr. Manjunath L", speciality: "Pediatric Surgeon", qualification: "MBBS, MS, MCh" },
    { hospital_id: 16, name: "Dr. Lingaraj Gowda C. Patil", speciality: "Pediatrician & Neonatologist", qualification: "MBBS, DCH, DNB" },
    { hospital_id: 16, name: "Dr. Jemima", speciality: "ENT Specialist", qualification: "MBBS, MS, DNB" },
    { hospital_id: 16, name: "Dr. Manjunatha H.A", speciality: "ENT Specialist", qualification: "MBBS, MS, DNB" },
    { hospital_id: 16, name: "Dr. Shivakumar N", speciality: "Cardiologist", qualification: "MBBS, MD, DM (Cardiology)" },
    { hospital_id: 16, name: "Dr. Naveen H.N", speciality: "Urologist", qualification: "MBBS, MS, MCh, MRCS" },
    { hospital_id: 16, name: "Dr. Amaresh D.G", speciality: "Urologist", qualification: "MBBS, MS, MCh" },
    { hospital_id: 16, name: "Dr. Satyanrayana M.V.V", speciality: "Neurosurgeon", qualification: "MBBS, MS, MCh" },
    { hospital_id: 16, name: "Dr. Basavaraj S", speciality: "Physiotherapist", qualification: "MPT" },
    { hospital_id: 16, name: "Dr. Sanjay Kumar H.Y", speciality: "Physiotherapist", qualification: "MPT" },
    { hospital_id: 16, name: "Dr. Yashwanth C. Yaligar", speciality: "Physiotherapist", qualification: "BPT, MPT" },
    { hospital_id: 16, name: "Dr. Deepak Kumar R.M", speciality: "Anesthesiologist", qualification: "MBBS, MD" },
    { hospital_id: 16, name: "Dr. Aneesa .G", speciality: "Intensivist", qualification: "MBBS, MD, FNB" },
    { hospital_id: 16, name: "Dr. Ajay.C", speciality: "Oncologist", qualification: "MBBS, MS" },
    { hospital_id: 16, name: "Dr. Krithika Sekar", speciality: "Oncologist", qualification: "MBBS, MD" },
    { hospital_id: 16, name: "Dr. Basant Mahadevappa", speciality: "Hepato-Pancreato-Biliary Surgeon", qualification: "MBBS, MS, MRCS" },
    { hospital_id: 16, name: "Dr. Chandan Giriyappa", speciality: "Radiologist", qualification: "MBBS, MD" },
    { hospital_id: 16, name: "Dr. Kishan Ashok Bhagwath", speciality: "Radiologist", qualification: "MBBS, MD" },
    { hospital_id: 16, name: "Dr. Deepashree Kambalimath", speciality: "Facio-Maxillary Surgeon", qualification: "MDS" },
    { hospital_id: 16, name: "Dr. Thippeswamy S.H", speciality: "Maxillofacial Specialist", qualification: "MDS" },
    { hospital_id: 16, name: "Dr. Nandish.C", speciality: "Pulmonologist", qualification: "MBBS, DTCD, DNB" },
    { hospital_id: 16, name: "Dr. Shashidhara Barki", speciality: "Psychiatrist", qualification: "MBBS, MD" },
    { hospital_id: 16, name: "Dr. K.M Kavya", speciality: "Dermatologist", qualification: "MBBS, MD" },
    { hospital_id: 16, name: "Dr. Rajendra Prasad", speciality: "Vascular Surgeon", qualification: "MBBS, MS, DNB, FVES" },

    // ==========================================
    // HOSPITAL 10 - SS NARAYANA
    // Source: Official Narayana Health directory
    // Existing doctors are automatically skipped.
    // ==========================================

    { hospital_id: 10, name: "Dr. Naveen H N", speciality: "Urology", qualification: "MBBS, MS, MCh (Urology)" },
    { hospital_id: 10, name: "Dr. Krishnamurthy L", speciality: "Neurology", qualification: "MBBS, MD, DM (Neurology)" },
    { hospital_id: 10, name: "Dr. Patre Rachita Dutt", speciality: "Neurology", qualification: "MBBS, MD, DM (Neurology)" },
    { hospital_id: 10, name: "Dr. Sreenivasa B", speciality: "Adult Cardiology", qualification: "MBBS, MD, DM (Cardiology)" },
    { hospital_id: 10, name: "Dr. Pradeep N", speciality: "Neurosurgery", qualification: "MBBS, MS, MCh (Neurosurgery)" },
    { hospital_id: 10, name: "Dr. Sathyanarayana M V V", speciality: "Neurosurgery", qualification: "MBBS, MS, MCh (Neurosurgery)" },
    { hospital_id: 10, name: "Dr. Pramod GR", speciality: "Nephrology", qualification: "MBBS, MD, DM (Nephrology)" },
    { hospital_id: 10, name: "Dr. Guruprasad S Pujar", speciality: "Neurology", qualification: "MBBS, MD, DM (Neurology)" },
    { hospital_id: 10, name: "Dr. Sridatta Gurudatta Pawar", speciality: "Nephrology", qualification: "MBBS, MD, DM (Nephrology)" },
    { hospital_id: 10, name: "Dr. R K Hanumantha Naik", speciality: "Surgical Gastroenterology", qualification: "MBBS, MS, MCh" },
    { hospital_id: 10, name: "Dr. Mallesh P", speciality: "Adult Cardiology", qualification: "MBBS, MD, DM (Cardiology)" },
    { hospital_id: 10, name: "Dr. Karthik U S", speciality: "Urology", qualification: "MBBS, MS, DrNB (Urology)" },
    { hospital_id: 10, name: "Dr. Veeranna Mohan Gadad", speciality: "Neurology", qualification: "MBBS, MD, DM (Neurology)" },

    // ==========================================
    // HOSPITAL 13 - SUKSHEMA
    // Source: Publicly listed hospital doctor details
    // ==========================================

    { hospital_id: 13, name: "Dr. Shreeshail M. Byadgi", speciality: "Medical Director", qualification: null },
    { hospital_id: 13, name: "Dr. Sunil S. Byadgi", speciality: "Director", qualification: null },
    { hospital_id: 13, name: "Dr. Manjunath L.", speciality: "Pediatric Surgeon", qualification: "MBBS, MS, MCh" },
    { hospital_id: 13, name: "Dr. Nandish C.", speciality: "Pulmonologist", qualification: "MBBS, DTCD, DNB" },
    { hospital_id: 13, name: "Dr. Nitin S. Bandekar", speciality: "Burns & Plastic Surgeon", qualification: null },
    { hospital_id: 13, name: "Dr. Renuka B. G.", speciality: "Physician & Diabetologist", qualification: null },
    { hospital_id: 13, name: "Dr. Veerendra H. S.", speciality: "Genito Urinary Surgeon", qualification: null },
    { hospital_id: 13, name: "Dr. Shivanand", speciality: "Anesthesiology", qualification: "MBBS, MD, DA" },
    { hospital_id: 13, name: "Dr. Shantha Bhatt", speciality: "Obstetrics & Gynecology", qualification: "MBBS, DGO, MD, DNB" },

    // ==========================================
    // HOSPITAL 14 - SPARSH
    // Source: Official SPARSH Davangere directory
    // ==========================================

    { hospital_id: 14, name: "Dr. Ravikumar Mukartihal", speciality: "Orthopaedics", qualification: null }
];

// One bulk transaction. No login accounts or schedules are created.
const insertSQL = `
    INSERT INTO Doctors (
        user_id,
        hospital_id,
        speciality,
        qualification,
        experience,
        consultation_fee,
        name,
        booking_enabled
    )
    SELECT NULL, ?, ?, ?, NULL, NULL, ?, 0
    WHERE NOT EXISTS (
        SELECT 1
        FROM Doctors D
        LEFT JOIN Users U ON U.id = D.user_id
        WHERE D.hospital_id = ?
        AND LOWER(TRIM(COALESCE(D.name, U.name, '')))
            = LOWER(TRIM(?))
    )
`;

db.serialize(() => {
    let inserted = 0;
    let skipped = 0;
    let failed = false;

    db.run("BEGIN IMMEDIATE TRANSACTION", (beginError) => {
        if (beginError) {
            console.error("Could not start transaction:", beginError.message);
            db.close();
            return;
        }

        const stmt = db.prepare(insertSQL);

        doctors.forEach((doctor) => {
            stmt.run(
                [
                    doctor.hospital_id,
                    doctor.speciality,
                    doctor.qualification,
                    doctor.name,
                    doctor.hospital_id,
                    doctor.name
                ],
                function (error) {
                    if (error) {
                        failed = true;
                        console.error("Error:", doctor.name, error.message);
                    } else if (this.changes === 1) {
                        inserted++;
                    } else {
                        skipped++;
                    }
                }
            );
        });

        stmt.finalize((finalizeError) => {
            if (finalizeError) failed = true;

            if (failed) {
                db.run("ROLLBACK", () => {
                    console.log("Import rolled back. No partial import was kept.");
                    db.close();
                });
                return;
            }

            db.run("COMMIT", (commitError) => {
                if (commitError) {
                    console.error("Commit failed:", commitError.message);
                    db.run("ROLLBACK", () => db.close());
                    return;
                }

                console.log("\n========== BULK IMPORT RESULT ==========");
                console.log("Total records processed:", doctors.length);
                console.log("New doctors inserted:", inserted);
                console.log("Existing doctors skipped:", skipped);
                console.log("Booking enabled: 0 for all imported doctors");
                console.log("========================================\n");

                db.all(`
                    SELECT H.id, H.name, COUNT(D.id) AS doctor_count
                    FROM Hospitals H
                    LEFT JOIN Doctors D ON H.id = D.hospital_id
                    GROUP BY H.id, H.name
                    ORDER BY H.id
                `, (error, rows) => {
                    if (error) {
                        console.error(error.message);
                    } else {
                        console.table(rows);
                    }

                    db.close();
                });
            });
        });
    });
});
