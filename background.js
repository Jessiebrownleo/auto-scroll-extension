// Advanced Auto-Scroll Pro - Background Script
chrome.runtime.onInstalled.addListener((details) => {
    if (details.reason === 'install') {
        // Set default settings on first install
        const defaultSettings = {
            smartSpeed: true,
            pauseOnHover: true,
            visualFeedback: true,
            readingOptimization: true,
            soundFeedback: false,
            autoDetectContent: true,
            acceleration: false,
            smoothness: 60,
            defaultSpeed: 2,
            autoLoop: false
        };

        chrome.storage.sync.set({ autoScrollSettings: defaultSettings });

        // Show welcome notification
        chrome.action.setBadgeText({ text: 'NEW' });
        chrome.action.setBadgeBackgroundColor({ color: '#667eea' });

        // Open welcome page
        chrome.tabs.create({
            url: chrome.runtime.getURL('welcome.html')
        });
    }
});

// Handle keyboard commands
chrome.commands.onCommand.addListener(async (command) => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (!tab) return;

    try {
        let message;

        switch (command) {
            case 'toggle-autoscroll':
                message = { action: 'toggle' };
                break;
            case 'increase-speed':
                message = { action: 'increaseSpeed' };
                break;
            case 'decrease-speed':
                message = { action: 'decreaseSpeed' };
                break;
            case 'smart-pause':
                message = { action: 'smartPause' };
                break;
        }

        if (message) {
            await chrome.tabs.sendMessage(tab.id, message);
        }
    } catch (error) {
        console.log('Could not send command to content script:', error);
    }
});

// Handle extension icon click
chrome.action.onClicked.addListener(async (tab) => {
    try {
        await chrome.tabs.sendMessage(tab.id, { action: 'toggle' });
    } catch (error) {
        // If content script isn't loaded, inject it
        try {
            await chrome.scripting.executeScript({
                target: { tabId: tab.id },
                files: ['content.js']
            });

            await chrome.scripting.insertCSS({
                target: { tabId: tab.id },
                files: ['content.css']
            });

            // Try sending the message again after a short delay
            setTimeout(async () => {
                try {
                    await chrome.tabs.sendMessage(tab.id, { action: 'toggle' });
                } catch (e) {
                    console.log('Still could not send message after injection:', e);
                }
            }, 100);
        } catch (injectionError) {
            console.log('Could not inject content script:', injectionError);
        }
    }
});

// Handle messages from content script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    switch (message.action) {
        case 'updateBadge':
            chrome.action.setBadgeText({
                text: message.isScrolling ? '▶' : '',
                tabId: sender.tab.id
            });
            chrome.action.setBadgeBackgroundColor({
                color: message.isScrolling ? '#4CAF50' : '#667eea',
                tabId: sender.tab.id
            });
            break;

        case 'showNotification':
            chrome.notifications.create({
                type: 'basic',
                iconUrl: 'icons/icon48.png',
                title: 'Auto-Scroll Pro',
                message: message.text
            });
            break;

        case 'logAnalytics':
            // Log usage analytics (privacy-friendly)
            logUsage(message.event, message.data);
            break;
    }

    sendResponse({ success: true });
});

// Tab change handling
chrome.tabs.onActivated.addListener(async (activeInfo) => {
    // Reset badge when switching tabs
    chrome.action.setBadgeText({ text: '', tabId: activeInfo.tabId });
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
    if (changeInfo.status === 'complete') {
        // Reset badge when page loads
        chrome.action.setBadgeText({ text: '', tabId: tabId });
    }
});

// Privacy-friendly usage analytics
function logUsage(event, data) {
    // Only log essential usage patterns for improvement
    const analytics = {
        timestamp: Date.now(),
        event: event,
        // Remove any personal data
        data: data ? sanitizeData(data) : null
    };

    // Store locally (not sent anywhere)
    chrome.storage.local.get('usageStats').then(result => {
        const stats = result.usageStats || [];
        stats.push(analytics);

        // Keep only last 100 events
        if (stats.length > 100) {
            stats.splice(0, stats.length - 100);
        }

        chrome.storage.local.set({ usageStats: stats });
    });
}

function sanitizeData(data) {
    // Remove any potentially personal information
    const sanitized = { ...data };
    delete sanitized.url;
    delete sanitized.title;
    delete sanitized.userAgent;
    return sanitized;
}

// Context menu integration
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
    if (info.menuItemId === 'toggle-autoscroll') {
        try {
            await chrome.tabs.sendMessage(tab.id, { action: 'toggle' });
        } catch (error) {
            console.log('Context menu action failed:', error);
        }
    }
});

// Create context menu on startup
chrome.runtime.onStartup.addListener(() => {
    createContextMenu();
});

chrome.runtime.onInstalled.addListener(() => {
    createContextMenu();
});

function createContextMenu() {
    chrome.contextMenus.create({
        id: 'toggle-autoscroll',
        title: 'Toggle Auto-Scroll',
        contexts: ['page']
    });
}

// Handle extension updates
chrome.runtime.onUpdateAvailable.addListener((details) => {
    // Notify user of update
    chrome.action.setBadgeText({ text: 'UP' });
    chrome.action.setBadgeBackgroundColor({ color: '#FF9800' });
    chrome.action.setTitle({ title: 'Auto-Scroll Pro - Update Available!' });
});

// Cleanup on extension disable/uninstall
chrome.management.onDisabled.addListener((info) => {
    if (info.id === chrome.runtime.id) {
        // Clean up any persistent data if needed
        chrome.storage.local.clear();
    }
});

// Performance monitoring
let performanceMetrics = {
    startTime: Date.now(),
    messagesSent: 0,
    errorsEncountered: 0
};

chrome.runtime.onMessage.addListener(() => {
    performanceMetrics.messagesSent++;
});

// Health check endpoint for debugging
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === 'healthCheck') {
        sendResponse({
            status: 'healthy',
            metrics: performanceMetrics,
            uptime: Date.now() - performanceMetrics.startTime
        });
    }
});

// Error handling and logging
chrome.runtime.onSuspend.addListener(() => {
    // Save any important state before suspension
    console.log('Extension suspending...');
});

// Handle storage quota
chrome.storage.onChanged.addListener((changes, namespace) => {
    if (namespace === 'sync') {
        // Monitor sync storage usage
        chrome.storage.sync.getBytesInUse(null, (bytesInUse) => {
            if (bytesInUse > chrome.storage.sync.QUOTA_BYTES * 0.8) {
                console.warn('Sync storage quota nearly full:', bytesInUse);
            }
        });
    }
});

console.log('Advanced Auto-Scroll Pro background script loaded');