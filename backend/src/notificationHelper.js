
const db = require("../database/database");
const { localize } = require("./ai/alerts");

// Translates the alert into the patient's chosen language (AI), then saves + sends it.
function createNotification(io, patientId, tokenId, title, message, type) {
    localize(patientId, title, message)
        .catch(() => ({ title, message }))
        .then(localized =>
            saveAndSend(io, patientId, tokenId, localized.title, localized.message, type)
        );
}

function saveAndSend(
    io,
    patientId,
    tokenId,
    title,
    message,
    type
) {
    db.run(
        `INSERT INTO Notifications
         (patient_id, token_id, title, message, type)
         VALUES (?, ?, ?, ?, ?)`,
        [patientId, tokenId, title, message, type],
        function (err) {

            if (err) {
                console.error(
                    "Notification save error:",
                    err.message
                );
                return;
            }

            const notification = {
                id: this.lastID,
                patient_id: patientId,
                token_id: tokenId,
                title,
                message,
                type,
                is_read: 0,
                created_at: new Date().toISOString()
            };

            // SEND REAL-TIME NOTIFICATION
            if (io) {
                io.to(`patient-${patientId}`).emit(
                    "new-notification",
                    notification
                );
            }

            console.log(
                `Notification sent to patient ${patientId}`
            );
        }
    );
}

module.exports = createNotification;
