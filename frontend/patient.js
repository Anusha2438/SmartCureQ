// SmartCure Q - Patient Dashboard

const API_URL = window.SMARTCUREQ_API;

const token = sessionStorage.getItem("patientToken");
const patientName = sessionStorage.getItem("patientName");

// Redirect if not logged in.
if (!token) {
    window.location.replace("index.html#login");
}

// Display patient name.
document.getElementById("welcomeText").textContent =
    `Welcome, ${patientName || "Patient"}!`;

// Logout
document.getElementById("logoutBtn")
    .addEventListener("click", () => {

    sessionStorage.removeItem("patientToken");
    sessionStorage.removeItem("patientName");

    window.location.href = "index.html";
});


// =====================================
// LOAD HOSPITALS
// =====================================

async function loadHospitals() {

    const hospitalList = document.getElementById("hospitalList");

    try {
        const response = await fetch(`${API_URL}/api/hospitals`);
        const data = await response.json();

        if (!response.ok) {
            throw new Error("Unable to load hospitals.");
        }

        if (!data.hospitals || data.hospitals.length === 0) {
            hospitalList.textContent = "No hospitals available.";
            return;
        }

        hospitalList.innerHTML = data.hospitals.map(hospital => `
            <div class="feature-card">
                <h3>${hospital.name}</h3>
                <p>Address: ${hospital.address}</p>
                <p>Area: ${hospital.area || "Not available"}</p>
                <p>Phone: ${hospital.phone || "Not available"}</p>
            </div>
        `).join("");

    } catch (error) {
        hospitalList.textContent =
            "Unable to load hospitals. Please try again.";

        console.error(error);
    }
}


// =====================================
// LOAD ALL DOCTORS
// =====================================

async function loadDoctors() {

    const doctorList = document.getElementById("doctorList");

    try {
        const response = await fetch(`${API_URL}/api/doctors`);
        const data = await response.json();

        if (!response.ok) {
            throw new Error("Unable to load doctors.");
        }

        if (!data.doctors || data.doctors.length === 0) {
            doctorList.textContent = "No doctors available.";
            return;
        }

        doctorList.innerHTML = data.doctors.map(doctor => `
            <div class="feature-card">
                <h3>${doctor.name || doctor.speciality}</h3>
                <p>Speciality: ${doctor.speciality}</p>
                <p>Qualification: ${doctor.qualification}</p>
                <p>Experience: ${doctor.experience} years</p>
                <p>Consultation Fee: ₹${doctor.consultation_fee}</p>
                <p>Hospital: ${doctor.hospital_name}</p>
                <p>Address: ${doctor.hospital_address || "Not available"}</p>
            </div>
        `).join("");

    } catch (error) {
        doctorList.textContent =
            "Unable to load doctors. Please try again.";

        console.error(error);
    }
}


// =====================================
// TOKEN BOOKING ELEMENTS
// =====================================

const hospitalSelect = document.getElementById("hospitalSelect");
const doctorSelect = document.getElementById("doctorSelect");


// =====================================
// LOAD BOOKING HOSPITALS
// =====================================

async function loadBookingHospitals() {

    try {
        const response = await fetch(`${API_URL}/api/hospitals`);
        const data = await response.json();

        if (!response.ok) {
            throw new Error("Unable to load hospitals.");
        }

        hospitalSelect.innerHTML =
            '<option value="">Choose Hospital</option>';

        data.hospitals.forEach(hospital => {

            const option = document.createElement("option");

            option.value = hospital.id;
            option.textContent = hospital.name;

            hospitalSelect.appendChild(option);
        });

    } catch (error) {
        console.error(error);

        document.getElementById("bookingMessage").textContent =
            "Unable to load hospitals.";
    }
}


// =====================================
// LOAD DOCTORS FOR SELECTED HOSPITAL
// =====================================

async function loadBookingDoctors(hospitalId) {

    doctorSelect.innerHTML =
        '<option value="">Choose Doctor</option>';

    if (!hospitalId) {
        return;
    }

    doctorSelect.disabled = true;

    const bookingMessage = document.getElementById("bookingMessage");
    bookingMessage.textContent = "";

    try {
        doctorSelect.innerHTML =
            '<option value="">Loading doctors...</option>';

        const response = await fetch(
            `${API_URL}/api/doctors/hospital/${hospitalId}`
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.message || "Unable to load hospital doctors."
            );
        }

        doctorSelect.innerHTML =
            '<option value="">Choose Doctor</option>';

        if (!data.doctors || data.doctors.length === 0) {

            doctorSelect.innerHTML =
                '<option value="">No doctors available</option>';

            return;
        }

        data.doctors.forEach(doctor => {

            const option = document.createElement("option");

            option.value = doctor.id;

            option.textContent = doctor.name
                ? `${doctor.name} - ${doctor.speciality}`
                : doctor.speciality;

            doctorSelect.appendChild(option);
        });

    } catch (error) {
        console.error(error);

        doctorSelect.innerHTML =
            '<option value="">Unable to load doctors</option>';

        bookingMessage.textContent = error.message;

    } finally {
        doctorSelect.disabled = false;
    }
}


// =====================================
// HOSPITAL SELECTION EVENT
// =====================================

hospitalSelect.addEventListener("change", async () => {

    const selectedHospital = hospitalSelect.value;

    document.getElementById("opdSchedule").innerHTML =
        "<p>Select a doctor to view OPD timings.</p>";

    await loadBookingDoctors(selectedHospital);
});


// =====================================
// LOAD DOCTOR OPD SCHEDULE
// =====================================

async function loadDoctorSchedule(doctorId) {

    const opdSchedule = document.getElementById("opdSchedule");

    if (!doctorId) {

        opdSchedule.innerHTML =
            "<p>Select a doctor to view OPD timings.</p>";

        return;
    }

    opdSchedule.innerHTML = "<p>Loading OPD schedule...</p>";

    try {
        const response = await fetch(
            `${API_URL}/api/doctor-schedules/${doctorId}`
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error("Unable to load OPD schedule.");
        }

        const schedules = data.schedules.filter(
            schedule => schedule.is_available === 1
        );

        if (schedules.length === 0) {

            opdSchedule.innerHTML =
                "<p>No OPD schedule currently available for this doctor.</p>";

            return;
        }

        opdSchedule.innerHTML = `
            <h3>🗓️ Doctor OPD Schedule</h3>

            ${schedules.map(schedule => `
                <p>
                    <strong>${schedule.day_of_week}:</strong>
                    ${schedule.start_time} - ${schedule.end_time}
                </p>
            `).join("")}
        `;

    } catch (error) {

        opdSchedule.innerHTML =
            "<p>Unable to load OPD schedule. Please try again.</p>";

        console.error(error);
    }
}

doctorSelect.addEventListener("change", () => {
    loadDoctorSchedule(doctorSelect.value);
});


// =====================================
// BOOK DIGITAL TOKEN
// =====================================

document.getElementById("bookTokenBtn")
    .addEventListener("click", async () => {

    const hospital_id = hospitalSelect.value;
    const doctor_id = doctorSelect.value;

    const appointment_date =
        document.getElementById("appointmentDate").value;

    const appointment_time =
        document.getElementById("appointmentTime").value;

    const bookingMessage =
        document.getElementById("bookingMessage");

    const tokenResult =
        document.getElementById("tokenResult");

    const bookButton =
        document.getElementById("bookTokenBtn");

    bookingMessage.textContent = "";
    tokenResult.innerHTML = "";

    if (!hospital_id || !doctor_id ||
        !appointment_date || !appointment_time) {

        bookingMessage.textContent =
            "Please select a hospital, doctor and appointment date and time.";

        return;
    }

    try {
        bookButton.disabled = true;
        bookButton.textContent = "Booking...";

        const response = await fetch(`${API_URL}/api/tokens/book`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify({
                hospital_id: Number(hospital_id),
                doctor_id: Number(doctor_id),
                appointment_date,
                appointment_time
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Token booking failed.");
        }

        bookingMessage.textContent = data.message;

        tokenResult.innerHTML = `
            <div class="feature-card">
                <h3>Your Token is Confirmed!</h3>

                <h2>Token Number: ${data.token.token_number}</h2>

                <p>Appointment Date: ${data.token.appointment_date}</p>

                <p>Appointment Time: ${appointment_time}</p>

                <p>
                    Estimated Waiting Time:
                    About ${data.token.estimated_wait} minutes
                    ${data.token.prediction
                        ? `(likely ${data.token.prediction.low}-${data.token.prediction.high} min, ${data.token.prediction.confidence} confidence)`
                        : ""}
                </p>

                <p>Status: ${data.token.status}</p>
            </div>
        `;

        loadMyBookings();

    } catch (error) {

        bookingMessage.textContent = error.message;

    } finally {

        bookButton.disabled = false;
        bookButton.textContent = "Book My Token";
    }
});


// =====================================
// LOAD PATIENT BOOKING HISTORY
// =====================================

async function loadMyBookings() {

    const myBookings = document.getElementById("myBookings");

    try {
        const response = await fetch(`${API_URL}/api/tokens/my`, {
            method: "GET",
            headers: {
                "Authorization": `Bearer ${token}`
            }
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Unable to load bookings.");
        }

        if (!data.bookings || data.bookings.length === 0) {

            myBookings.textContent =
                "You haven't booked any tokens yet.";

            return;
        }

        myBookings.innerHTML = data.bookings.map(booking => `
            <div class="feature-card">

                <h3>🎫 Token Number: ${booking.token_number}</h3>

                <p><strong>Hospital:</strong> ${booking.hospital_name}</p>

                <p><strong>Doctor:</strong> ${booking.speciality}</p>

                <p>
                    <strong>Appointment Date:</strong>
                    ${booking.appointment_date}
                </p>

                <p>
                    <strong>Appointment Time:</strong>
                    ${booking.appointment_time || "Not available"}
                </p>

                <p>
                    <strong>Current Status:</strong>
                    ${(booking.status || "").toUpperCase()}
                </p>

                <p>
                    <strong>Currently Serving Token:</strong>
                    ${booking.currently_serving || "No patient called yet"}
                </p>

                <p>
                    <strong>Patients Ahead:</strong>
                    ${booking.patients_ahead}
                </p>

                <p>
                    <strong>Estimated Waiting Time:</strong>
                    About ${booking.estimated_live_wait} minutes

                    ${booking.prediction
                        ? `<small>
                            (likely ${booking.prediction.low}-${booking.prediction.high} min,
                            ${booking.prediction.confidence} confidence)
                           </small>`
                        : ""}
                </p>
            </div>
        `).join("");

    } catch (error) {

        myBookings.textContent = error.message;
        console.error(error);
    }
}

document.getElementById("refreshBookingsBtn")
    .addEventListener("click", loadMyBookings);


// =====================================
// PATIENT NOTIFICATIONS
// =====================================

async function loadNotifications() {

    const notificationList =
        document.getElementById("notificationList");

    const unreadCount =
        document.getElementById("unreadCount");

    if (!notificationList || !unreadCount) {
        return;
    }

    try {
        const response = await fetch(`${API_URL}/api/notifications`, {
            headers: {
                "Authorization": `Bearer ${token}`
            }
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.message || "Unable to load notifications."
            );
        }

        const notifications = data.notifications || [];

        const unread = notifications.filter(
            notification => notification.is_read === 0
        ).length;

        unreadCount.textContent =
            `Unread notifications: ${unread}`;

        notificationList.innerHTML = "";

        if (notifications.length === 0) {

            notificationList.textContent =
                "You have no notifications yet.";

            return;
        }

        notifications.forEach(notification => {

            const card = document.createElement("div");
            card.className = "feature-card";

            const heading = document.createElement("h3");
            heading.textContent = notification.title;

            const message = document.createElement("p");
            message.textContent = notification.message;

            const date = document.createElement("small");

            date.textContent = new Date(
                notification.created_at
            ).toLocaleString();

            const status = document.createElement("p");

            status.textContent =
                notification.is_read === 1 ? "Read" : "Unread";

            card.appendChild(heading);
            card.appendChild(message);
            card.appendChild(date);
            card.appendChild(status);

            if (notification.is_read === 0) {

                const button = document.createElement("button");
                button.textContent = "Mark as Read";

                button.addEventListener("click", async () => {
                    await markNotificationRead(notification.id);
                });

                card.appendChild(button);
            }

            notificationList.appendChild(card);
        });

    } catch (error) {

        notificationList.textContent = error.message;
        console.error("Notification error:", error);
    }
}


// =====================================
// MARK ONE NOTIFICATION AS READ
// =====================================

async function markNotificationRead(notificationId) {

    try {
        const response = await fetch(
            `${API_URL}/api/notifications/${notificationId}/read`,
            {
                method: "PUT",
                headers: {
                    "Authorization": `Bearer ${token}`
                }
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Unable to mark as read.");
        }

        loadNotifications();

    } catch (error) {
        alert(error.message);
    }
}


// =====================================
// MARK ALL NOTIFICATIONS AS READ
// =====================================

document.getElementById("markAllReadBtn")
    ?.addEventListener("click", async () => {

    try {
        const response = await fetch(
            `${API_URL}/api/notifications/read-all`,
            {
                method: "PUT",
                headers: {
                    "Authorization": `Bearer ${token}`
                }
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.message || "Unable to update notifications."
            );
        }

        loadNotifications();

    } catch (error) {
        alert(error.message);
    }
});


// =====================================
// REAL-TIME NOTIFICATIONS
// =====================================

if (typeof io !== "undefined") {

    const notificationSocket = io(API_URL, {
        auth: {
            token: token
        }
    });

    notificationSocket.on("new-notification", notification => {

        console.log("New notification received:", notification);

        loadNotifications();

        alert(notification.title + "\n" + notification.message);
    });

    notificationSocket.on("connect_error", error => {
        console.error("Notification connection error:", error.message);
    });
}


// =====================================
// APPOINTMENT DATE LIMIT
// =====================================

(function limitAppointmentDates() {

    const input = document.getElementById("appointmentDate");

    if (!input) {
        return;
    }

    const fmt = d =>
        d.getFullYear() + "-" +
        String(d.getMonth() + 1).padStart(2, "0") + "-" +
        String(d.getDate()).padStart(2, "0");

    const start = new Date();
    const end = new Date();

    end.setDate(end.getDate() + 30);

    input.min = fmt(start);
    input.max = fmt(end);

})();


// =====================================
// INITIAL DASHBOARD LOADING
// =====================================

if (token) {

    loadHospitals();
    loadDoctors();
    loadBookingHospitals();
    loadMyBookings();
    loadNotifications();

    // Refresh queue every 5 seconds.
    setInterval(loadMyBookings, 5000);
}