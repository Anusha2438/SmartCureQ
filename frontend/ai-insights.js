// SmartCure Q - AI Insights panel (admin dashboard)
(function () {
    const API = "https://smartcureq-backend.onrender.com/api/ai/insights";
    const adminToken = localStorage.getItem("token");

    const button = document.getElementById("loadInsightsBtn");
    const output = document.getElementById("aiInsights");
    if (!button || !adminToken) return;

    const esc = value => String(value ?? "").replace(/[&<>"']/g, c =>
        ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

    button.addEventListener("click", async () => {
        button.disabled = true;
        output.textContent = "Analysing hospital data...";

        try {
            const response = await fetch(API, { headers: { Authorization: `Bearer ${adminToken}` } });
            const data = await response.json();
            if (!response.ok) throw new Error(data.message || "Unable to load insights.");

            const s = data.stats;
            output.innerHTML = `
                <div class="feature-card">
                    <h3>🧠 Recommendations ${data.source === "ai" ? "(AI)" : "(rule-based)"}</h3>
                    <ul>${data.recommendations.map(r => `<li>${esc(r)}</li>`).join("")}</ul>
                </div>
                <div class="feature-card">
                    <h3>Crowd patterns</h3>
                    <p><strong>Total tokens:</strong> ${esc(s.total_tokens)} | <strong>No-show rate:</strong> ${esc(s.no_show_rate_percent)}%</p>
                    <p><strong>Peak hours:</strong> ${s.peak_hours.map(h => `${esc(h.hour)} (${esc(h.tokens)})`).join(", ") || "-"}</p>
                    <p><strong>Busiest days:</strong> ${s.busiest_days.map(d => `${esc(d.day)} (${esc(d.tokens)})`).join(", ") || "-"}</p>
                </div>
                <div class="feature-card">
                    <h3>Doctor pace (learned from real consultations)</h3>
                    ${s.doctors.map(d => `
                        <p><strong>${esc(d.speciality)}</strong> - ${esc(d.hospital)}:
                        ${d.avg_consultation_minutes ? esc(d.avg_consultation_minutes) + " min avg" : "no timing data yet"},
                        ${esc(d.tokens)} tokens, ${esc(d.no_show_rate_percent)}% skipped</p>`).join("")}
                </div>`;
        } catch (error) {
            output.textContent = error.message;
        } finally {
            button.disabled = false;
        }
    });
})();
