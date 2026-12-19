
const doctorLoginForm = document.getElementById("doctorLoginForm");

doctorLoginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = document.getElementById("doctorEmail").value;
    const password = document.getElementById("doctorPassword").value;

    const loginMessage = document.getElementById("doctorLoginMessage");

    loginMessage.textContent = "Logging in...";

    try {
        const response = await fetch(
            "https://smartcureq-backend.onrender.com/api/auth/doctor-login",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ email, password })
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Doctor login failed.");
        }

        sessionStorage.setItem("doctorToken", data.token);
        sessionStorage.setItem("doctorName", data.user.name);

        window.location.href = "doctor-dashboard.html";

    } catch (error) {
        loginMessage.textContent = error.message;
    }
});
