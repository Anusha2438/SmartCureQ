const receptionistToken = sessionStorage.getItem("receptionistToken");
const receptionistName = sessionStorage.getItem("receptionistName");

if (!receptionistToken) {
    window.location.href = "receptionist.html";
}

document.getElementById("receptionWelcome").textContent =
    `Welcome, ${receptionistName || "Receptionist"}!`;

// LOAD PATIENT QUEUE
async function loadQueue() {
    const queueList = document.getElementById("queueList");
    const queueSummary = document.getElementById("queueSummary");

    queueList.textContent = "Loading patients...";
    queueSummary.textContent = "";

    try {
        const response = await fetch(
            "http://localhost:5000/api/receptionist/queue",
            {
                headers: {
                    "Authorization": `Bearer ${receptionistToken}`
                }
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Unable to load queue.");
        }

        const patients = data.patients;

        const waitingCount = patients.filter(
            p => ["booked", "waiting"].includes(p.status)
        ).length;
        
        const calledCount = patients.filter(
            p => p.status === "called"
        ).length;
        
        const completedCount = patients.filter(
            p => p.status === "completed"
        ).length;
        
        const skippedCount = patients.filter(
            p => p.status === "skipped"
        ).length;
        
        queueSummary.innerHTML = `
            <div class="queue-stats">
        
                <div class="stat-card">
                    <h3>${patients.length}</h3>
                    <p>Total Patients</p>
                </div>
        
                <div class="stat-card">
                    <h3>${waitingCount}</h3>
                    <p>Waiting</p>
                </div>
        
                <div class="stat-card">
                    <h3>${calledCount}</h3>
                    <p>Called</p>
                </div>
        
                <div class="stat-card">
                    <h3>${completedCount}</h3>
                    <p>Completed</p>
                </div>
        
                <div class="stat-card">
                    <h3>${skippedCount}</h3>
                    <p>Skipped</p>
                </div>
        
            </div>
        `;

        if (patients.length === 0) {
            queueList.textContent = "No patients have booked tokens for today.";
            return;
        }

        
queueList.innerHTML = patients.map(patient => `
    <div class="feature-card">
        <h3>Token Number: ${patient.token_number}</h3>
        <p><strong>Patient:</strong> ${patient.patient_name}</p>
        <p><strong>Doctor:</strong> ${patient.speciality}</p>
        <p><strong>Status:</strong> ${patient.status.toUpperCase()}</p>
        <p><strong>Estimated Wait:</strong> About ${patient.estimated_wait} minutes</p>

        ${
            patient.status === "called"
            ? `<button type="button" onclick="completePatient(${patient.id})">
                Mark as Completed
               </button>`
            : ""
        }
        
        ${
            ["booked", "waiting", "called"].includes(patient.status)
            ? `<button type="button" onclick="skipPatient(${patient.id})">
                Skip Patient
               </button>`
            : ""
        }
    </div>
`).join("");


    } catch (error) {
        queueList.textContent = error.message;
        console.error(error);
    }
}

// REFRESH QUEUE
document.getElementById("refreshQueueBtn").addEventListener("click", loadQueue);

// LOGOUT
document.getElementById("receptionLogoutBtn").addEventListener("click", () => {
    sessionStorage.removeItem("receptionistToken");
    sessionStorage.removeItem("receptionistName");
    window.location.href = "receptionist.html";
});
// CALL NEXT PATIENT
document.getElementById("callNextBtn").addEventListener("click", async () => {

    const callMessage = document.getElementById("callMessage");
    const callButton = document.getElementById("callNextBtn");

    callMessage.textContent = "";

    try {
        callButton.disabled = true;
        callButton.textContent = "Calling...";

        const response = await fetch(
            "http://localhost:5000/api/receptionist/call-next",
            {
                method: "POST",
                headers: {
                    "Authorization": `Bearer ${receptionistToken}`
                }
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Unable to call patient.");
        }

        callMessage.textContent = data.patient
            ? `Now calling Token ${data.patient.token_number} - ${data.patient.patient_name}`
            : data.message;

        await loadQueue();

    } catch (error) {
        callMessage.textContent = error.message;
    } finally {
        callButton.disabled = false;
        callButton.textContent = "Call Next Patient";
    }
});
// MARK PATIENT AS COMPLETED
async function completePatient(tokenId) {
    try {
        const response = await fetch(
            `http://localhost:5000/api/receptionist/${tokenId}/complete`,
            {
                method: "POST",
                headers: {
                    "Authorization": `Bearer ${receptionistToken}`
                }
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Unable to complete patient.");
        }

        alert(data.message);
        loadQueue();

    } catch (error) {
        alert(error.message);
    }
}
// SKIP PATIENT
async function skipPatient(tokenId) {
    const confirmSkip = confirm("Are you sure you want to skip this patient?");

    if (!confirmSkip) return;

    try {
        const response = await fetch(
            `http://localhost:5000/api/receptionist/${tokenId}/skip`,
            {
                method: "POST",
                headers: {
                    "Authorization": `Bearer ${receptionistToken}`
                }
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Unable to skip patient.");
        }

        alert(data.message);
        await loadQueue();

    } catch (error) {
        alert(error.message);
    }
}
loadQueue();
// AUTOMATIC QUEUE REFRESH EVERY 5 SECONDS
setInterval(() => {
    loadQueue();
}, 5000);
// LOAD DOCTOR OPD SCHEDULES
async function loadDoctorSchedules() {
    const scheduleList = document.getElementById("doctorScheduleList");

    scheduleList.textContent = "Loading doctor schedules...";

    try {
        const response = await fetch(
            "http://localhost:5000/api/doctor-schedules",
            {
                headers: {
                    "Authorization": `Bearer ${receptionistToken}`
                }
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Unable to load schedules.");
        }

        if (!data.schedules || data.schedules.length === 0) {
            scheduleList.textContent = "No doctor schedules found.";
            return;
        }

        scheduleList.innerHTML = data.schedules.map(schedule => `
            <div class="feature-card">
                <h3>${schedule.speciality} - ${schedule.day_of_week}</h3>
        
                <p><strong>Hospital:</strong> ${schedule.hospital_name}</p>
        
                <label>Start Time:</label>
                <input type="time"
                       id="start-${schedule.doctor_id}-${schedule.day_of_week}"
                       value="${schedule.start_time}">
        
                <label>End Time:</label>
                <input type="time"
                       id="end-${schedule.doctor_id}-${schedule.day_of_week}"
                       value="${schedule.end_time}">
        
                <label>Availability:</label>
                <select id="available-${schedule.doctor_id}-${schedule.day_of_week}">
                    <option value="1" ${schedule.is_available ? "selected" : ""}>Available</option>
                    <option value="0" ${!schedule.is_available ? "selected" : ""}>Unavailable</option>
                </select>
        
                <button type="button"
                    onclick="updateDoctorSchedule(${schedule.doctor_id}, '${schedule.day_of_week}')">
                    Save Schedule
                </button>
            </div>
        `).join("");

    } catch (error) {
        scheduleList.textContent = error.message;
        console.error(error);
    }
}

loadDoctorSchedules();
// UPDATE DOCTOR OPD SCHEDULE
async function updateDoctorSchedule(doctorId, day) {

    const startTime = document.getElementById(
        `start-${doctorId}-${day}`
    ).value;

    const endTime = document.getElementById(
        `end-${doctorId}-${day}`
    ).value;

    const availability = Number(document.getElementById(
        `available-${doctorId}-${day}`
    ).value);

    try {
        const response = await fetch(
            `http://localhost:5000/api/doctor-schedules/update/${doctorId}/${day}`,
            {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${receptionistToken}`
                },
                body: JSON.stringify({
                    start_time: startTime,
                    end_time: endTime,
                    is_available: availability
                })
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Unable to update schedule.");
        }

        alert(data.message);

        await loadDoctorSchedules();

    } catch (error) {
        alert(error.message);
    }
}
