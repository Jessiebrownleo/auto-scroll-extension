function updateStatus(msg) {
    document.getElementById("status").textContent = msg;
}

// Load settings
document.addEventListener("DOMContentLoaded", () => {
    chrome.storage.sync.get(
        { preset: "normal", delay: 2000, step: 1000, maxAttempts: 50, mode: "smooth" },
        (items) => {
            document.getElementById("preset").value = items.preset;
            document.getElementById("delay").value = items.delay;
            document.getElementById("step").value = items.step;
            document.getElementById("maxAttempts").value = items.maxAttempts;
            document.getElementById("mode").value = items.mode;
        }
    );
});

// Save settings
document.getElementById("save").addEventListener("click", () => {
    const preset = document.getElementById("preset").value;
    const delay = parseInt(document.getElementById("delay").value);
    const step = parseInt(document.getElementById("step").value);
    const maxAttempts = parseInt(document.getElementById("maxAttempts").value);
    const mode = document.getElementById("mode").value;

    chrome.storage.sync.set({ preset, delay, step, maxAttempts, mode }, () => {
        updateStatus("✅ Settings saved!");
        setTimeout(() => updateStatus(""), 2000);
    });
});

// Handle preset changes
document.getElementById("preset").addEventListener("change", (e) => {
    if (e.target.value === "normal") {
        document.getElementById("delay").value = 2000;
        document.getElementById("step").value = 1000;
    } else if (e.target.value === "fast") {
        document.getElementById("delay").value = 500;
        document.getElementById("step").value = 2000;
    } else if (e.target.value === "turbo") {
        document.getElementById("delay").value = 200;
        document.getElementById("step").value = 5000;
    }
});

// Start scrolling
document.getElementById("start").addEventListener("click", async () => {
    let [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ["content.js"]
    });
    updateStatus("▶️ Scrolling started...");
});

// Stop scrolling
document.getElementById("stop").addEventListener("click", async () => {
    let [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => window.stopAutoScroll && window.stopAutoScroll()
    });
    updateStatus("⏹️ Stopped");
});
