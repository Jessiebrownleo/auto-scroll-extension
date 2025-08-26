if (!window.autoScrollActive) {
    window.autoScrollActive = true;

    async function autoScroll() {
        const settings = await new Promise((resolve) => {
            chrome.storage.sync.get(
                { delay: 2000, step: 1000, maxAttempts: 50, mode: "smooth" },
                (items) => resolve(items)
            );
        });

        let lastHeight = document.body.scrollHeight;
        let attempts = 0;

        window.stopAutoScroll = () => {
            window.autoScrollActive = false;
            console.log("⏹️ Auto-scroll stopped");
        };

        console.log("▶️ Auto-scroll started with settings:", settings);

        while (window.autoScrollActive && attempts < settings.maxAttempts) {
            if (settings.mode === "smooth") {
                window.scrollBy({ top: settings.step, behavior: "smooth" });
            } else if (settings.mode === "instant") {
                window.scrollTo(0, document.body.scrollHeight);
            } else if (settings.mode === "continuous") {
                window.scrollBy(0, settings.step);
            }

            await new Promise((resolve) => setTimeout(resolve, settings.delay));

            let newHeight = document.body.scrollHeight;
            if (newHeight === lastHeight) {
                attempts++;
            } else {
                attempts = 0;
            }
            lastHeight = newHeight;
        }

        console.log("✅ Finished scrolling");
        window.autoScrollActive = false;
    }

    autoScroll();
}
