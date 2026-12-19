
// ADMIN DASHBOARD

const adminToken = localStorage.getItem("token");

// CHECK ADMIN LOGIN
if (!adminToken) {
    alert("Please login first.");
    window.location.href = "index.html";
}

// LOGOUT
function logout() {
    localStorage.removeItem("token");
    window.location.href = "index.html";
}

// LOAD HOSPITALS
async function loadHospitals() {
    const hospitalList = document.getElementById("hospitalList");

    try {
        const response = await fetch("https://smartcureq-backend.onrender.com/api/hospitals");
        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Unable to load hospitals.");
        }

        hospitalList.innerHTML = data.hospitals.map(hospital => `
            <div class="feature-card">
                <h3>${hospital.name}</h3>
                <p><strong>Hospital ID:</strong> ${hospital.id}</p>
                <p><strong>Address:</strong> ${hospital.address}</p>
                <p><strong>Area:</strong> ${hospital.area || "Not specified"}</p>
                <p><strong>Phone:</strong> ${hospital.phone || "Not specified"}</p>

                <button onclick="editHospital(${hospital.id})">Edit Hospital</button>
                <button onclick="deleteHospital(${hospital.id})">Delete Hospital</button>
            </div>
        `).join("");

    } catch (error) {
        hospitalList.textContent = error.message;
        console.error(error);
    }
}

// ADD HOSPITAL
document.getElementById("hospitalForm").addEventListener("submit", async function(event) {
    event.preventDefault();

    const hospital = {
        name: document.getElementById("hospitalName").value,
        address: document.getElementById("hospitalAddress").value,
        area: document.getElementById("hospitalArea").value,
        phone: document.getElementById("hospitalPhone").value
    };

    try {
        const response = await fetch("https://smartcureq-backend.onrender.com/api/hospitals", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${adminToken}`
            },
            body: JSON.stringify(hospital)
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Unable to add hospital.");
        }

        alert(data.message);
        document.getElementById("hospitalForm").reset();
        await loadHospitals();

    } catch (error) {
        alert(error.message);
    }
});

// EDIT HOSPITAL
async function editHospital(hospitalId) {
    const newName = prompt("Enter new hospital name:");
    if (!newName || !newName.trim()) return;

    const newAddress = prompt("Enter new hospital address:");
    if (!newAddress || !newAddress.trim()) return;

    const newArea = prompt("Enter hospital area:");
    const newPhone = prompt("Enter hospital phone number:");

    try {
        const response = await fetch(`https://smartcureq-backend.onrender.com/api/hospitals/${hospitalId}`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${adminToken}`
            },
            body: JSON.stringify({
                name: newName.trim(),
                address: newAddress.trim(),
                area: newArea || "",
                phone: newPhone || ""
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Unable to update hospital.");
        }

        alert(data.message);
        await loadHospitals();

    } catch (error) {
        alert(error.message);
    }
}

// DELETE HOSPITAL
async function deleteHospital(hospitalId) {
    if (!confirm("Are you sure you want to delete this hospital?")) return;

    try {
        const response = await fetch(`https://smartcureq-backend.onrender.com/api/hospitals/${hospitalId}`, {
            method: "DELETE",
            headers: {
                "Authorization": `Bearer ${adminToken}`
            }
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Unable to delete hospital.");
        }

        alert(data.message);
        await loadHospitals();

    } catch (error) {
        alert(error.message);
    }
}

// LOAD DOCTORS
async function loadDoctors() {
    const doctorList = document.getElementById("doctorList");

    try {
        const response = await fetch("https://smartcureq-backend.onrender.com/api/doctors");
        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Unable to load doctors.");
        }

        if (!data.doctors || data.doctors.length === 0) {
            doctorList.innerHTML = "<p>No doctors registered yet.</p>";
            return;
        }

        doctorList.innerHTML = data.doctors.map(doctor => `
            <div class="feature-card">
                <h3>${doctor.doctor_name}</h3>
                <p><strong>Doctor ID:</strong> ${doctor.id}</p>
                <p><strong>Email:</strong> ${doctor.email}</p>
                <p><strong>Phone:</strong> ${doctor.phone || "Not provided"}</p>
                <p><strong>Specialization:</strong> ${doctor.speciality}</p>
                <p><strong>Qualification:</strong> ${doctor.qualification}</p>
                <p><strong>Experience:</strong> ${doctor.experience} years</p>
                <p><strong>Consultation Fee:</strong> ₹${doctor.consultation_fee}</p>
                <p><strong>Hospital:</strong> ${doctor.hospital_name}</p>
                <p><strong>Address:</strong> ${doctor.hospital_address}</p>

                <button onclick="editDoctor(${doctor.id})">Edit Doctor</button>
                <button onclick="deleteDoctor(${doctor.id})">Delete Doctor</button>
            </div>
        `).join("");

    } catch (error) {
        doctorList.textContent = error.message;
        console.error(error);
    }
}

// EDIT DOCTOR

// EDIT DOCTOR - FLEXIBLE PARTIAL UPDATES
async function editDoctor(doctorId) {

    try {
        // Get current doctor details
        const response = await fetch("https://smartcureq-backend.onrender.com/api/doctors");
        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Unable to fetch doctor details.");
        }

        const doctor = data.doctors.find(d => Number(d.id) === Number(doctorId));

        if (!doctor) {
            throw new Error("Doctor not found.");
        }

        // Ask which details to change
        const name = prompt(
            "Doctor Name (leave blank to keep unchanged):",
            doctor.doctor_name || ""
        );

        if (name === null) return;

        const email = prompt(
            "Email (leave blank to keep unchanged):",
            doctor.email || ""
        );

        if (email === null) return;

        const phone = prompt(
            "Phone (leave blank to keep unchanged):",
            doctor.phone || ""
        );

        if (phone === null) return;

        const hospitalId = prompt(
            "Hospital ID (leave blank to keep unchanged):",
            doctor.hospital_id || ""
        );

        if (hospitalId === null) return;

        const speciality = prompt(
            "Speciality (leave blank to keep unchanged):",
            doctor.speciality || ""
        );

        if (speciality === null) return;

        const qualification = prompt(
            "Qualification (leave blank to keep unchanged):",
            doctor.qualification || ""
        );

        if (qualification === null) return;

        const experience = prompt(
            "Experience in years (leave blank to keep unchanged):",
            doctor.experience
        );

        if (experience === null) return;

        const fee = prompt(
            "Consultation Fee (leave blank to keep unchanged):",
            doctor.consultation_fee
        );

        if (fee === null) return;

        // Send only fields that the admin actually changed
        const updates = {};

        if (name.trim() !== (doctor.doctor_name || "")) {
            updates.name = name.trim();
        }

        if (email.trim() !== (doctor.email || "")) {
            updates.email = email.trim();
        }

        if (phone.trim() !== (doctor.phone || "")) {
            updates.phone = phone.trim();
        }

        if (hospitalId.trim() !== String(doctor.hospital_id)) {
            if (!Number.isInteger(Number(hospitalId)) || Number(hospitalId) <= 0) {
                alert("Please enter a valid Hospital ID.");
                return;
            }
            updates.hospital_id = Number(hospitalId);
        }

        if (speciality.trim() !== doctor.speciality) {
            updates.speciality = speciality.trim();
        }

        if (qualification.trim() !== doctor.qualification) {
            updates.qualification = qualification.trim();
        }

        if (experience.trim() !== String(doctor.experience)) {
            if (experience.trim() === "" ||
                !Number.isInteger(Number(experience)) ||
                Number(experience) < 0) {
                alert("Please enter valid experience.");
                return;
            }
            updates.experience = Number(experience);
        }

        if (fee.trim() !== String(doctor.consultation_fee)) {
            if (fee.trim() === "" ||
                !Number.isFinite(Number(fee)) ||
                Number(fee) < 0) {
                alert("Please enter a valid consultation fee.");
                return;
            }
            updates.consultation_fee = Number(fee);
        }

        if (Object.keys(updates).length === 0) {
            alert("No changes were made.");
            return;
        }

        const updateResponse = await fetch(
            `https://smartcureq-backend.onrender.com/api/doctors/${doctorId}`,
            {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${adminToken}`
                },
                body: JSON.stringify(updates)
            }
        );

        const result = await updateResponse.json();

        if (!updateResponse.ok) {
            throw new Error(result.message || "Unable to update doctor.");
        }

        alert(result.message);
        await loadDoctors();

    } catch (error) {
        alert(error.message);
        console.error("Doctor update error:", error);
    }
}


// DELETE DOCTOR
async function deleteDoctor(doctorId) {
    if (!confirm("Are you sure you want to delete this doctor?")) return;

    try {
        const response = await fetch(`https://smartcureq-backend.onrender.com/api/doctors/${doctorId}`, {
            method: "DELETE",
            headers: {
                "Authorization": `Bearer ${adminToken}`
            }
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Unable to delete doctor.");
        }

        alert(data.message);
        await loadDoctors();

    } catch (error) {
        alert(error.message);
    }
}

// LOAD STAFF
async function loadStaff() {
    const staffList = document.getElementById("staffList");

    try {
        const response = await fetch("https://smartcureq-backend.onrender.com/api/staff", {
            headers: {
                "Authorization": `Bearer ${adminToken}`
            }
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Unable to load staff.");
        }

        if (!data.staff || data.staff.length === 0) {
            staffList.innerHTML = "<p>No receptionists registered yet.</p>";
            return;
        }

        staffList.innerHTML = data.staff.map(staff => `
            <div class="feature-card">
                <h3>${staff.name}</h3>
                <p><strong>Staff ID:</strong> ${staff.id}</p>
                <p><strong>Email:</strong> ${staff.email}</p>
                <p><strong>Phone:</strong> ${staff.phone || "Not provided"}</p>
                <p><strong>Hospital:</strong> ${staff.hospital_name || "Not assigned"}</p>

                <button onclick="editStaff(${staff.id})">Edit Staff</button>
                <button onclick="deleteStaff(${staff.id})">Delete Staff</button>
            </div>
        `).join("");

    } catch (error) {
        staffList.textContent = error.message;
        console.error(error);
    }
}

// LOAD HOSPITAL OPTIONS
async function loadHospitalOptions() {
    const staffHospitalSelect = document.getElementById("staffHospital");
    const doctorHospitalSelect = document.getElementById("doctorHospital");

    try {
        const response = await fetch("https://smartcureq-backend.onrender.com/api/hospitals");
        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Unable to load hospitals.");
        }

        if (staffHospitalSelect) {
            staffHospitalSelect.innerHTML =
                '<option value="">Select Hospital</option>';
        }

        if (doctorHospitalSelect) {
            doctorHospitalSelect.innerHTML =
                '<option value="">Select Hospital</option>';
        }

        data.hospitals.forEach(hospital => {
            const option = `<option value="${hospital.id}">${hospital.name}</option>`;

            if (staffHospitalSelect) {
                staffHospitalSelect.innerHTML += option;
            }

            if (doctorHospitalSelect) {
                doctorHospitalSelect.innerHTML += option;
            }
        });

    } catch (error) {
        console.error("Hospital loading error:", error);
    }
}
// REGISTER NEW RECEPTIONIST
document.getElementById("staffForm").addEventListener("submit", async function(event) {
    event.preventDefault();

    const message = document.getElementById("staffMessage");

    const receptionist = {
        name: document.getElementById("staffName").value.trim(),
        email: document.getElementById("staffEmail").value.trim(),
        phone: document.getElementById("staffPhone").value.trim(),
        password: document.getElementById("staffPassword").value,
        hospital_id: document.getElementById("staffHospital").value
    };

    try {
        const response = await fetch("https://smartcureq-backend.onrender.com/api/staff", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${adminToken}`
            },
            body: JSON.stringify(receptionist)
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Unable to register receptionist.");
        }

        message.textContent = data.message;
        message.style.color = "green";

        document.getElementById("staffForm").reset();
        await loadStaff();

    } catch (error) {
        message.textContent = error.message;
        message.style.color = "red";
    }
});

// EDIT STAFF
async function editStaff(staffId) {
    const name = prompt("Enter new receptionist name:");
    if (!name || !name.trim()) return;

    const phone = prompt("Enter new phone number:");
    if (phone === null) return;

    const hospitalId = prompt("Enter new Hospital ID:");
    if (!hospitalId || isNaN(hospitalId)) {
        alert("Please enter a valid Hospital ID.");
        return;
    }

    try {
        const response = await fetch(`https://smartcureq-backend.onrender.com/api/staff/${staffId}`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${adminToken}`
            },
            body: JSON.stringify({
                name: name.trim(),
                phone: phone.trim(),
                hospital_id: Number(hospitalId)
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Unable to update receptionist.");
        }

        alert(data.message);
        await loadStaff();

    } catch (error) {
        alert(error.message);
    }
}

// DELETE STAFF
async function deleteStaff(staffId) {
    if (!confirm("Are you sure you want to delete this receptionist?")) return;

    try {
        const response = await fetch(`https://smartcureq-backend.onrender.com/api/staff/${staffId}`, {
            method: "DELETE",
            headers: {
                "Authorization": `Bearer ${adminToken}`
            }
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Unable to delete receptionist.");
        }

        alert(data.message);
        await loadStaff();

    } catch (error) {
        alert(error.message);
    }
}
// REGISTER NEW DOCTOR
document.getElementById("doctorForm").addEventListener("submit", async function(event) {
    event.preventDefault();

    const message = document.getElementById("doctorMessage");

    const doctor = {
        name: document.getElementById("doctorName").value.trim(),
        email: document.getElementById("doctorEmail").value.trim(),
        password: document.getElementById("doctorPassword").value,
        phone: document.getElementById("doctorPhone").value.trim(),
        hospital_id: Number(document.getElementById("doctorHospital").value),
        speciality: document.getElementById("doctorSpeciality").value.trim(),
        qualification: document.getElementById("doctorQualification").value.trim(),
        experience: Number(document.getElementById("doctorExperience").value),
        consultation_fee: Number(document.getElementById("doctorFee").value)
    };

    try {
        const response = await fetch("https://smartcureq-backend.onrender.com/api/doctors", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${adminToken}`
            },
            body: JSON.stringify(doctor)
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Unable to register doctor.");
        }

        message.textContent = data.message;
        message.style.color = "green";

        document.getElementById("doctorForm").reset();

        await loadDoctors();

    } catch (error) {
        message.textContent = error.message;
        message.style.color = "red";
    }
});
// INITIAL LOAD
loadHospitals();
loadDoctors();
loadStaff();
loadHospitalOptions();

// ======================================
// REPORTS & ANALYTICS
// ======================================

(function () {
    let dailyChart = null;
    let statusChart = null;
    let hospitalChart = null;
    let doctorChart = null;

    const reportFrom = document.getElementById("reportFrom");
    const reportTo = document.getElementById("reportTo");

    function getValue(obj, keys, fallback = 0) {
        for (const key of keys) {
            if (obj && obj[key] !== undefined && obj[key] !== null) {
                return obj[key];
            }
        }
        return fallback;
    }

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, function (char) {
            return {
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#039;"
            }[char];
        });
    }

    function showMessage(message, isError = false) {
        const element = document.getElementById("reportMessage");
        if (!element) return;

        element.textContent = message;
        element.style.color = isError ? "#d65b5b" : "#087f8c";
    }

    function setText(id, value) {
        const element = document.getElementById(id);
        if (element) element.textContent = value ?? 0;
    }

    function makeChart(oldChart, canvasId, config) {
        const canvas = document.getElementById(canvasId);

        if (!canvas || typeof Chart === "undefined") {
            return oldChart;
        }

        if (oldChart) oldChart.destroy();

        return new Chart(canvas, config);
    }

    async function loadReports() {
        try {
            showMessage("Loading reports...");

            let url = "https://smartcureq-backend.onrender.com/api/reports/summary";
            const params = new URLSearchParams();

            if (reportFrom && reportFrom.value) {
                params.append("from", reportFrom.value);
            }

            if (reportTo && reportTo.value) {
                params.append("to", reportTo.value);
            }

            if (params.toString()) {
                url += "?" + params.toString();
            }

            const response = await fetch(url, {
                headers: {
                    "Authorization": "Bearer " + adminToken
                }
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Unable to load reports.");
            }

            const overview = data.overview || {};

            // SUMMARY CARDS
            setText("reportPatients", overview.totalPatients);
            setText("reportDoctors", overview.totalDoctors);
            setText("reportHospitals", overview.totalHospitals);
            setText("reportTokens", overview.totalTokens);

            setText("reportWaiting", overview.waiting);
            setText("reportCalled", overview.called);
            setText("reportCompleted", overview.completed);
            setText("reportSkipped", overview.skipped);

            // DAILY BOOKINGS CHART
            const daily = data.dailyBookings || [];

            dailyChart = makeChart(dailyChart, "dailyBookingsChart", {
                type: "line",
                data: {
                    labels: daily.map(item =>
                        getValue(item, ["appointment_date", "date", "day"], "")
                    ),
                    datasets: [{
                        label: "Bookings",
                        data: daily.map(item =>
                            Number(getValue(item, ["total", "count", "total_tokens", "bookings"]))
                        ),
                        borderWidth: 2,
                        tension: 0.3,
                        fill: false
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: true,
                    scales: {
                        y: {
                            beginAtZero: true,
                            ticks: { precision: 0 }
                        }
                    }
                }
            });

            // TOKEN STATUS CHART
            const statusLabels = ["Waiting", "Called", "Completed", "Skipped"];
            const statusValues = [
                Number(overview.waiting || 0),
                Number(overview.called || 0),
                Number(overview.completed || 0),
                Number(overview.skipped || 0)
            ];

            statusChart = makeChart(statusChart, "tokenStatusChart", {
                type: "doughnut",
                data: {
                    labels: statusLabels,
                    datasets: [{
                        data: statusValues,
                        borderWidth: 1
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: true
                }
            });

            // HOSPITAL STATISTICS
            const hospitals = data.hospitalStats || [];

            hospitalChart = makeChart(hospitalChart, "hospitalStatsChart", {
                type: "bar",
                data: {
                    labels: hospitals.map(item =>
                        getValue(item, ["hospital_name", "name"], "Hospital")
                    ),
                    datasets: [{
                        label: "Total Tokens",
                        data: hospitals.map(item =>
                            Number(getValue(item, ["total_tokens", "token_count", "total", "count"]))
                        ),
                        borderWidth: 1
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: true,
                    scales: {
                        y: {
                            beginAtZero: true,
                            ticks: { precision: 0 }
                        }
                    }
                }
            });

            // DOCTOR STATISTICS
            const doctors = data.doctorStats || [];

            doctorChart = makeChart(doctorChart, "doctorStatsChart", {
                type: "bar",
                data: {
                    labels: doctors.map(item =>
                        getValue(item, ["doctor_name", "name"], "Doctor")
                    ),
                    datasets: [{
                        label: "Total Tokens",
                        data: doctors.map(item =>
                            Number(getValue(item, ["total_tokens", "token_count", "total", "count"]))
                        ),
                        borderWidth: 1
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: true,
                    scales: {
                        y: {
                            beginAtZero: true,
                            ticks: { precision: 0 }
                        }
                    }
                }
            });

            // HOSPITAL REPORT TABLE
            const hospitalTable = document.getElementById("hospitalReportTable");

            if (hospitalTable) {
                hospitalTable.innerHTML = hospitals.map(item => `
                    <tr>
                        <td>${escapeHTML(getValue(item, ["hospital_name", "name"], "Hospital"))}</td>
                        <td>${escapeHTML(getValue(item, ["total_tokens", "token_count", "total", "count"]))}</td>
                    </tr>
                `).join("") || `<tr><td colspan="2">No hospital data available.</td></tr>`;
            }

            // DOCTOR REPORT TABLE
            const doctorTable = document.getElementById("doctorReportTable");

            if (doctorTable) {
                doctorTable.innerHTML = doctors.map(item => `
                    <tr>
                        <td>${escapeHTML(getValue(item, ["doctor_name", "name"], "Doctor"))}</td>
                        <td>${escapeHTML(getValue(item, ["speciality", "specialty"], "-"))}</td>
                        <td>${escapeHTML(getValue(item, ["hospital_name"], "-"))}</td>
                        <td>${escapeHTML(getValue(item, ["total_tokens", "token_count", "total", "count"]))}</td>
                    </tr>
                `).join("") || `<tr><td colspan="4">No doctor data available.</td></tr>`;
            }

            showMessage("Reports loaded successfully.");

        } catch (error) {
            console.error("Reports error:", error);
            showMessage(error.message || "Unable to load reports.", true);
        }
    }

    // FILTER BUTTON
    const filterButton = document.getElementById("filterReportsBtn");

    if (filterButton) {
        filterButton.addEventListener("click", function () {
            if (reportFrom?.value && reportTo?.value &&
                reportFrom.value > reportTo.value) {
                showMessage("From date cannot be after To date.", true);
                return;
            }

            loadReports();
        });
    }

    // RESET BUTTON
    const resetButton = document.getElementById("resetReportsBtn");

    if (resetButton) {
        resetButton.addEventListener("click", function () {
            if (reportFrom) reportFrom.value = "";
            if (reportTo) reportTo.value = "";
            loadReports();
        });
    }

    // REFRESH BUTTON
    const refreshButton = document.getElementById("refreshReportsBtn");

    if (refreshButton) {
        refreshButton.addEventListener("click", loadReports);
    }

    // LOAD REPORTS WHEN ADMIN DASHBOARD OPENS
    loadReports();

})();

// LOAD AUDIT LOGS
async function loadAuditLogs() {
    const auditLogsList = document.getElementById("auditLogsList");
    const auditMessage = document.getElementById("auditMessage");

    auditLogsList.innerHTML = `
        <tr>
            <td colspan="7">Loading audit logs...</td>
        </tr>
    `;

    try {
        const response = await fetch("https://smartcureq-backend.onrender.com/api/audit", {
            headers: {
                "Authorization": `Bearer ${adminToken}`
            }
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Unable to load audit logs.");
        }

        if (!data.logs || data.logs.length === 0) {
            auditLogsList.innerHTML = `
                <tr>
                    <td colspan="7">No audit records found.</td>
                </tr>
            `;
            auditMessage.textContent = "";
            return;
        }

        function escapeAuditText(value) {
            return String(value ?? "").replace(/[&<>"']/g, character => ({
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#39;"
            })[character]);
        }

        auditLogsList.innerHTML = data.logs.map(log => `
            <tr>
                <td>${escapeAuditText(log.id)}</td>
                <td>${escapeAuditText(log.user_name || "Unknown")}</td>
                <td>${escapeAuditText(log.user_role)}</td>
                <td>${escapeAuditText(log.action)}</td>
                <td>${escapeAuditText(log.description)}</td>
                <td>${escapeAuditText(log.ip_address)}</td>
                <td>${escapeAuditText(log.created_at)}</td>
            </tr>
        `).join("");

        auditMessage.textContent = `Showing ${data.logs.length} audit records.`;

    } catch (error) {
        auditLogsList.innerHTML = `
            <tr>
                <td colspan="7">Unable to load audit logs.</td>
            </tr>
        `;

        auditMessage.textContent = error.message;
    }
}
