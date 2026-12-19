// SmartCure Q - AI Symptom Assistant + alert language (patient dashboard)
(function () {
    const API = "https://smartcureq-backend.onrender.com/api/ai";
    const authToken = sessionStorage.getItem("patientToken");

    const input = document.getElementById("symptomInput");
    const button = document.getElementById("triageBtn");
    const result = document.getElementById("triageResult");
    const langSelect = document.getElementById("alertLanguage");
    const langMessage = document.getElementById("languageMessage");

    if (!input || !authToken) return;

    const esc = value => String(value ?? "").replace(/[&<>"']/g, c =>
        ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

    const headers = { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` };

    function waitText(w) {
        if (!w) return "Not available";
        if (w.minutes === 0) return "No wait right now";
        return `~${w.minutes} min (${w.low}-${w.high})`;
    }

    function render(data) {
        const urgencyClass = { high: "#c62828", medium: "#ef6c00", low: "#2e7d32" }[data.urgency] || "#555";

        const emergency = data.emergency ? `
            <div class="feature-card" style="border:2px solid #c62828;background:#ffebee">
                <h3>🚨 This may be an emergency</h3>
                <p>${esc(data.advice || "Please go to the nearest emergency department or call your local emergency number now.")}</p>
            </div>` : "";

        const cards = data.suggestions.length ? data.suggestions.map((d, i) => `
            <div class="feature-card">
                <h3>${i === 0 ? "⭐ Best match: " : ""}${esc(d.speciality)}${d.doctor_name ? " - Dr. " + esc(d.doctor_name) : ""}</h3>
                <p><strong>Hospital:</strong> ${esc(d.hospital_name)}</p>
                <p><strong>Patients waiting:</strong> ${esc(d.patients_waiting)}</p>
                <p><strong>Predicted wait:</strong> ${esc(waitText(d.predicted_wait))}</p>
                ${d.consultation_fee ? `<p><strong>Fee:</strong> ₹${esc(d.consultation_fee)}</p>` : ""}
                <button type="button" class="ai-book-btn" data-hospital="${esc(d.hospital_id)}" data-doctor="${esc(d.doctor_id)}">
                    Use this doctor for booking
                </button>
            </div>`).join("") : "<p>No matching doctor is available right now.</p>";

        result.innerHTML = `
            ${emergency}
            <div class="feature-card">
                <h3>🤖 Suggested speciality: ${esc(data.speciality)}</h3>
                <p><strong>Urgency:</strong> <span style="color:${urgencyClass};font-weight:bold">${esc(data.urgency.toUpperCase())}</span></p>
                <p>${esc(data.reason)}</p>
                ${!data.emergency && data.advice ? `<p>${esc(data.advice)}</p>` : ""}
                <small>${esc(data.disclaimer)} (${data.source === "ai" ? "AI analysis" : "rule-based analysis"})</small>
            </div>
            ${cards}`;

        result.querySelectorAll(".ai-book-btn").forEach(btn => {
            btn.addEventListener("click", () => {
                const hospitalSelect = document.getElementById("hospitalSelect");
                const doctorSelect = document.getElementById("doctorSelect");
                hospitalSelect.value = btn.dataset.hospital;
                hospitalSelect.dispatchEvent(new Event("change"));   // fills the doctor list
                doctorSelect.value = btn.dataset.doctor;
                doctorSelect.dispatchEvent(new Event("change"));     // loads OPD timings
                document.getElementById("tokens").scrollIntoView({ behavior: "smooth" });
            });
        });
    }

    button.addEventListener("click", async () => {
        const symptoms = input.value.trim();
        if (symptoms.length < 3) {
            result.innerHTML = "<p>Please describe your symptoms first.</p>";
            return;
        }

        button.disabled = true;
        button.textContent = "Analysing...";
        result.innerHTML = "";

        try {
            const dateInput = document.getElementById("appointmentDate");
            const response = await fetch(`${API}/triage`, {
                method: "POST",
                headers,
                body: JSON.stringify({ symptoms, date: dateInput && dateInput.value ? dateInput.value : undefined })
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.message || "Unable to analyse symptoms.");
            render(data);
        } catch (error) {
            result.textContent = error.message;
        } finally {
            button.disabled = false;
            button.textContent = "Find the right doctor";
        }
    });

    // Alert language
    async function loadLanguages() {
        try {
            const response = await fetch(`${API}/language`, { headers });
            const data = await response.json();
            if (!response.ok) return;
            langSelect.innerHTML = Object.entries(data.languages)
                .map(([code, name]) => `<option value="${esc(code)}">${esc(name)}</option>`).join("");
            langSelect.value = data.language;
        } catch (error) {
            console.error(error);
        }
    }

    langSelect.addEventListener("change", async () => {
        try {
            const response = await fetch(`${API}/language`, {
                method: "PUT", headers, body: JSON.stringify({ language: langSelect.value })
            });
            const data = await response.json();
            langMessage.textContent = response.ok ? "Saved. New alerts will arrive in this language." : data.message;
        } catch (error) {
            langMessage.textContent = "Unable to save language.";
        }
    });

    loadLanguages();
})();

(function () {
    const section = document.getElementById("ai-assistant");
    const input = document.getElementById("symptomInput");
    const button = document.getElementById("triageBtn");
    const result = document.getElementById("triageResult");

    if (!section || !input || !button || !result) return;
    if (document.getElementById("smartcure-chat-toggle")) return;

    const style = document.createElement("style");

    style.textContent = `
        #smartcure-chat-toggle {
            position: fixed;
            bottom: 24px;
            right: 24px;
            width: 64px;
            height: 64px;
            border-radius: 50%;
            background: #16a34a;
            color: white;
            border: none;
            cursor: pointer;
            z-index: 10000;
            box-shadow: 0 4px 15px rgba(0,0,0,0.25);
            display: flex;
            align-items: center;
            justify-content: center;
        }

        #smartcure-chat-toggle:hover {
            background: #15803d;
        }

        #smartcure-chat-panel {
            position: fixed;
            bottom: 100px;
            right: 24px;
            width: 380px;
            max-width: calc(100vw - 32px);
            max-height: 75vh;
            background: white;
            border-radius: 18px;
            box-shadow: 0 8px 35px rgba(0,0,0,0.25);
            z-index: 9999;
            overflow: hidden;
            display: flex;
            flex-direction: column;
            color: #222;
        }

        #smartcure-chat-panel[hidden] {
            display: none !important;
        }

        .sc-chat-header {
            background: #15803d;
            color: white;
            padding: 16px;
            display: flex;
            align-items: center;
            justify-content: space-between;
        }

        .sc-chat-header h3 {
            margin: 0;
            color: white;
        }

        .sc-chat-close {
            background: transparent;
            color: white;
            border: none;
            font-size: 25px;
            cursor: pointer;
        }

        .sc-chat-body {
            padding: 16px;
            overflow-y: auto;
        }

        #smartcure-chat-panel textarea {
            width: 100%;
            box-sizing: border-box;
            min-height: 85px;
            padding: 12px;
            border: 1px solid #ccc;
            border-radius: 10px;
            resize: vertical;
        }

        #smartcure-chat-panel #triageBtn {
            width: 100%;
            margin-top: 10px;
            background: #16a34a;
            color: white;
            border: none;
            padding: 12px;
            border-radius: 8px;
            cursor: pointer;
        }

        #smartcure-chat-panel .feature-card {
            margin-top: 12px;
            padding: 12px;
            border: 1px solid #ddd;
            border-radius: 10px;
        }

        @media (max-width: 600px) {
            #smartcure-chat-panel {
                right: 12px;
                bottom: 90px;
            }

            #smartcure-chat-toggle {
                right: 16px;
                bottom: 16px;
            }
        }
    `;

    document.head.appendChild(style);

    const toggle = document.createElement("button");
    toggle.id = "smartcure-chat-toggle";
    toggle.type = "button";
    toggle.title = "AI Symptom Assistant";
    toggle.setAttribute("aria-label", "Open AI Symptom Assistant");

    toggle.innerHTML = `
        <svg width="32" height="32" viewBox="0 0 24 24"
             fill="none" stroke="white" stroke-width="2">
            <path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5
                     H4l2-4a8.5 8.5 0 1 1 15-4.5Z"/>
            <path d="M12 7v8M8 11h8"/>
        </svg>
    `;

    const panel = document.createElement("div");
    panel.id = "smartcure-chat-panel";
    panel.hidden = true;

    panel.innerHTML = `
        <div class="sc-chat-header">
            <div>
                <h3>AI Symptom Assistant</h3>
                <small>SmartCure Q</small>
            </div>
            <button type="button" class="sc-chat-close"
                    aria-label="Close assistant">&times;</button>
        </div>
        <div class="sc-chat-body">
            <p>Describe your symptoms in any language.
            I will help you find the right doctor.</p>
        </div>
    `;

    const body = panel.querySelector(".sc-chat-body");

    // Move existing elements into the chatbot
    body.appendChild(input);
    body.appendChild(button);
    body.appendChild(result);

    // Keep alert language on the dashboard
    const heading = section.querySelector("h2");
    if (heading) heading.textContent = "Alert Language";

    const description = section.querySelector("p");
    if (description && description !==
        document.getElementById("languageMessage")) {
        description.remove();
    }

    document.body.appendChild(panel);
    document.body.appendChild(toggle);

    function closeChat() {
        panel.hidden = true;
        toggle.setAttribute("aria-expanded", "false");
    }

    toggle.addEventListener("click", function () {
        panel.hidden = !panel.hidden;
        toggle.setAttribute("aria-expanded", String(!panel.hidden));
        if (!panel.hidden) input.focus();
    });

    panel.querySelector(".sc-chat-close")
        .addEventListener("click", closeChat);

    result.addEventListener("click", function (event) {
        if (event.target.closest(".ai-book-btn")) {
            closeChat();
        }
    });

    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape") closeChat();
    });

})();
