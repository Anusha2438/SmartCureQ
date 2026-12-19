
const loginForm = document.getElementById("receptionistLoginForm");

loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = document.getElementById("receptionEmail").value;
    const password = document.getElementById("receptionPassword").value;
    const loginMessage = document.getElementById("loginMessage");

    loginMessage.textContent = "Logging in...";

    try {
        const response = await fetch(
            "https://smartcureq-backend.onrender.com/api/auth/receptionist-login",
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
            throw new Error(data.message || "Login failed.");
        }

        sessionStorage.setItem("receptionistToken", data.token);
        sessionStorage.setItem("receptionistName", data.user.name);

        window.location.href = "receptionist-dashboard.html";

    } catch (error) {
        loginMessage.textContent = error.message;
    }
});
