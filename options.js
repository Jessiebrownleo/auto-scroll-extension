// Load saved settings
document.addEventListener("DOMContentLoaded", () => {
    chrome.storage.sync.get(
        { delay: 2000, step: 1000, maxAttempts: 50 },
        (items) => {
            document.getElementById("delay").value = items.delay;
            document.getElementById("step").value = items.step;
            document.getElementById("maxAttempts").value = items.maxAttempts;
        }
    );
});

// Save settings
document.getElementById("save").addEventListener("click", () => {
    const delay = parseInt(document.getElementById("delay").value);
    const step = parseInt(document.getElementById("step").value);
    const maxAttempts = parseInt(document.getElementById("maxAttempts").value);

    chrome.storage.sync.set({ delay, step, maxAttempts }, () => {
        document.getElementById("status").textContent = "✅ Settings saved!";
        setTimeout(() => (document.getElementById("status").textContent = ""), 2000);
    });
});
