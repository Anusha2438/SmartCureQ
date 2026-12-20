// SmartCure Q - Patient Authentication

const API = `${window.SMARTCUREQ_API}/api/auth`;

console.log("Authentication API:", API);

// =====================================
// PATIENT REGISTRATION
// =====================================

document.getElementById("registerForm")
    .addEventListener("submit", async (e) => {

    e.preventDefault();

    const message = document.getElementById("registerMessage");

    const data = {
        name: document.getElementById("name").value.trim(),
        email: document.getElementById("email").value.trim(),
        password: document.getElementById("password").value,
        phone: document.getElementById("phone").value.trim()
    };

    try {
        message.textContent = "Registering...";
        message.style.color = "blue";

        const response = await fetch(`${API}/register`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(data)
        });

        const result = await response.json();

        message.textContent =
            result.message || "Registration completed.";

        message.style.color = response.ok ? "green" : "red";

        if (response.ok) {
            document.getElementById("registerForm").reset();
        }

    } catch (error) {
        console.error("Registration error:", error);

        message.textContent =
            "Cannot connect to the server. Please try again.";

        message.style.color = "red";
    }
});


// =====================================
// PATIENT LOGIN
// =====================================

document.getElementById("loginForm")
    .addEventListener("submit", async (e) => {

    e.preventDefault();

    const message = document.getElementById("loginMessage");

    const data = {
        email: document.getElementById("loginEmail").value.trim(),
        password: document.getElementById("loginPassword").value
    };

    try {
        message.textContent = "Logging in...";
        message.style.color = "blue";

        const response = await fetch(`${API}/login`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(data)
        });

        const result = await response.json();

        message.textContent =
            result.message || "Login failed.";

        message.style.color = response.ok ? "green" : "red";

        if (response.ok && result.token && result.user) {

            sessionStorage.setItem(
                "patientToken",
                result.token
            );

            sessionStorage.setItem(
                "patientName",
                result.user.name
            );

            message.textContent = "Login successful!";
            message.style.color = "green";

            window.location.href = "patient.html";
        }

    } catch (error) {
        console.error("Login error:", error);

        message.textContent =
            "Cannot connect to the server. Please try again.";

        message.style.color = "red";
    }
});