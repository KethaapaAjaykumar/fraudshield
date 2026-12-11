(function () {
    const localHost = ["localhost", "127.0.0.1"].includes(window.location.hostname);
    window.FRAUDSHIELD_API_URL = localHost
        ? "http://localhost:8080"
        : "https://fraudshield-app.onrender.com";
})();
