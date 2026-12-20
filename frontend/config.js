
// SmartCure Q - Backend Configuration
(function () {
    const DEPLOYED_BACKEND =
        "https://smartcureq-backend-lx1b.onrender.com";

    const isLocal = ["localhost", "127.0.0.1", ""].includes(location.hostname);

    const base = isLocal
        ? "http://localhost:5000"
        : DEPLOYED_BACKEND;

    window.SMARTCUREQ_API = base;

    // Redirect existing deployed backend calls to the selected backend.
    if (base !== DEPLOYED_BACKEND) {
        const originalFetch = window.fetch.bind(window);

        window.fetch = (input, init) => {
            if (
                typeof input === "string" &&
                input.startsWith(DEPLOYED_BACKEND)
            ) {
                input = base + input.slice(DEPLOYED_BACKEND.length);
            }

            return originalFetch(input, init);
        };
    }
})();
