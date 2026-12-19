
const doctorToken = sessionStorage.getItem("doctorToken");
const doctorName = sessionStorage.getItem("doctorName");

if (!doctorToken) {
    window.location.href = "doctor.html";
}

document.getElementById("doctorWelcome").textContent =
    `Welcome, Dr. ${doctorName || "Doctor"}`;

const doctorQueue = document.getElementById("doctorQueue");
const doctorQueueSummary = document.getElementById("doctorQueueSummary");
const doctorMessage = document.getElementById("doctorMessage");

// LOAD DOCTOR'S PATIENT QUEUE
async function loadDoctorQueue() {
    doctorQueue.textContent = "Loading patients...";

    try {
        const response = await fetch(
            "http://localhost:5000/api/doctor-portal/queue",
            {
                headers: {
                    "Authorization": `Bearer ${doctorToken}`
                }
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Unable to load queue.");
        }

        const patients = data.patients;

        const waiting = patients.filter(
            p => p.status === "booked" || p.status === "waiting"
        ).length;

        const called = patients.filter(
            p => p.status === "called"
        ).length;

        const completed = patients.filter(
            p => p.status === "completed"
        ).length;

        const skipped = patients.filter(
            p => p.status === "skipped"
        ).length;

        doctorQueueSummary.innerHTML = `
            <div class="queue-stats">
                <div class="stat-card">
                    <h3>${patients.length}</h3>
                    <p>Total Patients</p>
                </div>

                <div class="stat-card">
                    <h3>${waiting}</h3>
                    <p>Waiting</p>
                </div>

                <div class="stat-card">
                    <h3>${called}</h3>
                    <p>In Consultation</p>
                </div>

                <div class="stat-card">
                    <h3>${completed}</h3>
                    <p>Completed</p>
                </div>

                <div class="stat-card">
                    <h3>${skipped}</h3>
                    <p>Skipped</p>
                </div>
            </div>
        `;

        if (patients.length === 0) {
            doctorQueue.innerHTML =
                "<p>No patients scheduled for today.</p>";
            return;
        }

        doctorQueue.innerHTML = patients.map(patient => `
            <div class="booking-card">
                <h3>Token #${patient.token_number}</h3>

                <p><strong>Patient:</strong> ${escapeHTML(patient.patient_name)}</p>

                <p><strong>Status:</strong> ${escapeHTML(patient.status)}</p>

                <p><strong>Estimated Wait:</strong> ${patient.estimated_wait} minutes</p>

                ${
                    patient.status === "called"
                    ? `<button onclick="completeConsultation(${patient.id})">
                           Mark as Completed
                       </button>`
                    : ""
                }
            </div>
        `).join("");

    } catch (error) {
        doctorQueue.textContent = error.message;
    }
}

// SAFELY DISPLAY PATIENT NAMES AND STATUS
function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

// MARK CONSULTATION AS COMPLETED
async function completeConsultation(tokenId) {
    try {
        const response = await fetch(
            `http://localhost:5000/api/doctor-portal/${tokenId}/complete`,
            {
                method: "POST",
                headers: {
                    "Authorization": `Bearer ${doctorToken}`
                }
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Unable to update status.");
        }

        doctorMessage.textContent = data.message;
        loadDoctorQueue();

    } catch (error) {
        doctorMessage.textContent = error.message;
    }
}

// REFRESH QUEUE
document.getElementById("refreshDoctorQueueBtn")
    .addEventListener("click", loadDoctorQueue);

// LOGOUT
document.getElementById("doctorLogoutBtn")
    .addEventListener("click", () => {
        sessionStorage.removeItem("doctorToken");
        sessionStorage.removeItem("doctorName");
        window.location.href = "doctor.html";
    });

// INITIAL LOAD
loadDoctorQueue();

