// SmartCure Q - one place to choose which backend the pages talk to.
// On your own computer (localhost or a file) it uses http://localhost:5000.
// Anywhere else (Netlify) it uses the deployed backend below.
(function () {
    const DEPLOYED_BACKEND = "https://smartcureq-backend.onrender.com";
    const isLocal = ["localhost", "127.0.0.1", ""].includes(location.hostname);
    const base = isLocal ? "http://localhost:5000" : DEPLOYED_BACKEND;

    window.SMARTCUREQ_API = base;

    // Existing code calls the deployed URL directly; redirect those calls to `base`
    if (base !== DEPLOYED_BACKEND) {
        const originalFetch = window.fetch.bind(window);
        window.fetch = (input, init) => {
            if (typeof input === "string" && input.startsWith(DEPLOYED_BACKEND)) {
                input = base + input.slice(DEPLOYED_BACKEND.length);
            }
            return originalFetch(input, init);
        };
    }
})();
