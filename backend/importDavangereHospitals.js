
const db = require("./database/database");

const hospitals = [
  ["Bapuji Hospital", "Bapuji Hospital Road, MCC B Block, Davangere"],
  ["Women and Children Hospital", "Chamarajpet Circle, Davangere"],
  ["City Central Hospital", "17, Akkamahadevi Road, PJ Extension, Davangere"],
  ["SS Narayana Heart Centre", "SSIMS Campus, NH 4 Bypass Road, Davangere"],
  ["Drishti Speciality Eye Hospital", "280/2, 4th Main, PJ Extension, Davangere"],
  ["Soukhyada Hospital", "308/7, Pavilion Road, Davangere"],
  ["Sukshema Hospital", "Shamanur Road, Davangere"],
  ["Sparsh Hospital", "NH 4 Bypass Road, Davangere"],
  ["Employees State Insurance Hospital", "Nittuvalli Road, Davangere"],
  ["Aaraike Super Speciality Hospital", "Hadadi Road, KTJ Nagar, Davangere"],
  ["Ravi Nursing Home", "136, Mahaveer Road, Davangere"],
  ["Nandi Hospital", "371, 4th Main, PJ Extension, Davangere"],
  ["Apoorva Hospital", "180, 3rd Main, PJ Extension, Davangere"],
  ["Srushti Speciality Hospital", "605/A, Hadadi Road, Davangere"],
  ["Anugraha Hospital", "MCC B Block, Davangere"],
  ["Spandana Urology Centre", "8th Main Road, PJ Extension, Davangere"],
  ["Davanagere Nethralaya", "MCC B Block, Davangere"],
  ["Pooja Hospital", "3rd Main, PJ Extension, Davangere"],
  ["Davanagere Heart Hospital", "MCC B Block, Davangere"],
  ["Ashwini Nursing Home", "AVK College Road, PJ Extension, Davangere"],
  ["Bapuji Child Health Institute", "Bapuji Hospital Road, Davangere"],
  ["Navodaya Hospital", "Vinayaka Complex, MCC A Block, Davangere"],
  ["Gurushree Hospital", "3rd Main Road, PJ Extension, Davangere"],
  ["Nanjappa Hospitals", "Maganur Basappa Road, Davangere"],
  ["Tawakkul Hospital", "321/1, Pavilion Road, Davangere"],
  ["Mavintop Hospital", "Shamanur Road, MCC B Block, Davangere"]
];

db.ready.then(async () => {
  const get = (sql, params) =>
    new Promise((resolve, reject) =>
      db.get(sql, params, (err, row) =>
        err ? reject(err) : resolve(row)
      )
    );

  const run = (sql, params) =>
    new Promise((resolve, reject) =>
      db.run(sql, params, function (err) {
        err ? reject(err) : resolve();
      })
    );

  let added = 0;
  let skipped = 0;

  try {
    for (const [name, address] of hospitals) {
      const existing = await get(
        "SELECT id FROM Hospitals WHERE lower(name) = lower(?)",
        [name]
      );

      if (existing) {
        skipped++;
        continue;
      }

      await run(
        "INSERT INTO Hospitals (name, address, area, phone) VALUES (?, ?, ?, ?)",
        [name, address, "Davangere", null]
      );

      added++;
    }

    console.log("Hospital import completed!");
    console.log("Added:", added);
    console.log("Already existing:", skipped);

    db.close();
  } catch (error) {
    console.error("Import failed:", error.message);
    db.close();
    process.exitCode = 1;
  }
}).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
