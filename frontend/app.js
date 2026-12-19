
const API = "https://smartcureq-backend.onrender.com/api/auth";

// PATIENT REGISTRATION
document.getElementById("registerForm").addEventListener("submit", async (e) => {
    e.preventDefault();

    const data = {
        name: document.getElementById("name").value,
        email: document.getElementById("email").value,
        password: document.getElementById("password").value,
        phone: document.getElementById("phone").value
    };

    try {
        const response = await fetch(`${API}/register`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(data)
        });

        const result = await response.json();

        document.getElementById("registerMessage").textContent =
            result.message;

        document.getElementById("registerMessage").style.color =
            response.ok ? "green" : "red";

        if (response.ok) {
            document.getElementById("registerForm").reset();
        }

    } catch (error) {
        document.getElementById("registerMessage").textContent =
            "Cannot connect to server. Check whether backend is running.";
    }
});


// PATIENT LOGIN
document.getElementById("loginForm").addEventListener("submit", async (e) => {
    e.preventDefault();

    const data = {
        email: document.getElementById("loginEmail").value,
        password: document.getElementById("loginPassword").value
    };

    try {
        const response = await fetch(`${API}/login`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(data)
        });

        const result = await response.json();

        document.getElementById("loginMessage").textContent =
            result.message;

        document.getElementById("loginMessage").style.color =
            response.ok ? "green" : "red";

        if (response.ok) {
            // Keep the token for this local prototype.
            sessionStorage.setItem("patientToken", result.token);
            sessionStorage.setItem("patientName", result.user.name);

            window.location.href = "patient.html";
        }

    } catch (error) {
        document.getElementById("loginMessage").textContent =
            "Cannot connect to server. Check whether backend is running.";
    }
});
