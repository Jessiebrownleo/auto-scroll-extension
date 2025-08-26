// Advanced Auto-Scroll Pro - Content Script
class AdvancedAutoScroll {
    constructor() {
        this.isScrolling = false;
        this.scrollSpeed = 2;
        this.scrollInterval = null;
        this.direction = 'down';
        this.smartPause = false;
        this.readingMode = false;
        this.lastScrollPosition = 0;
        this.mousePosition = { x: 0, y: 0 };
        this.settings = {
            smoothness: 60,
            acceleration: false,
            pauseOnHover: true,
            readingOptimization: true,
            visualFeedback: true,
            soundFeedback: false,
            autoDetectContent: true,
            smartSpeed: true
        };

        this.init();
    }

    async init() {
        await this.loadSettings();
        this.createUI();
        this.bindEvents();
        this.detectContentType();
        this.setupIntersectionObserver();
    }

    async loadSettings() {
        const result = await chrome.storage.sync.get('autoScrollSettings');
        if (result.autoScrollSettings) {
            this.settings = { ...this.settings, ...result.autoScrollSettings };
            this.scrollSpeed = this.settings.defaultSpeed || 2;
        }
    }

    async saveSettings() {
        await chrome.storage.sync.set({ autoScrollSettings: this.settings });
    }

    createUI() {
        // Remove existing UI if present
        const existing = document.getElementById('advanced-autoscroll-ui');
        if (existing) existing.remove();

        // Create floating control panel
        const ui = document.createElement('div');
        ui.id = 'advanced-autoscroll-ui';
        ui.className = 'autoscroll-hidden';

        ui.innerHTML = `
      <div class="autoscroll-panel">
        <div class="autoscroll-header">
          <span class="autoscroll-logo">🔄</span>
          <span class="autoscroll-title">Auto-Scroll Pro</span>
          <button class="autoscroll-close" id="close-panel">×</button>
        </div>
        
        <div class="autoscroll-controls">
          <div class="autoscroll-speed-control">
            <label>Speed</label>
            <input type="range" id="speed-slider" min="0.5" max="10" step="0.1" value="${this.scrollSpeed}">
            <span id="speed-value">${this.scrollSpeed.toFixed(1)}</span>
          </div>
          
          <div class="autoscroll-direction">
            <button id="scroll-up" class="direction-btn ${this.direction === 'up' ? 'active' : ''}">↑</button>
            <button id="toggle-scroll" class="main-btn ${this.isScrolling ? 'active' : ''}">${this.isScrolling ? 'PAUSE' : 'START'}</button>
            <button id="scroll-down" class="direction-btn ${this.direction === 'down' ? 'active' : ''}">↓</button>
          </div>
          
          <div class="autoscroll-features">
            <button id="smart-pause" class="feature-btn ${this.smartPause ? 'active' : ''}">Smart Pause</button>
            <button id="reading-mode" class="feature-btn ${this.readingMode ? 'active' : ''}">Reading Mode</button>
            <button id="auto-speed" class="feature-btn ${this.settings.smartSpeed ? 'active' : ''}">Auto Speed</button>
          </div>
        </div>
        
        <div class="autoscroll-status">
          <div class="status-item">
            <span class="status-label">Position:</span>
            <span id="scroll-position">0%</span>
          </div>
          <div class="status-item">
            <span class="status-label">Content:</span>
            <span id="content-type">Auto-detecting...</span>
          </div>
        </div>
      </div>
      
      <div class="autoscroll-progress-bar">
        <div class="progress-fill" id="progress-fill"></div>
      </div>
    `;

        document.body.appendChild(ui);

        // Create floating toggle button
        const toggleBtn = document.createElement('div');
        toggleBtn.id = 'autoscroll-toggle';
        toggleBtn.className = 'autoscroll-toggle';
        toggleBtn.innerHTML = '🔄';
        toggleBtn.title = 'Toggle Auto-Scroll (Ctrl+Shift+A)';
        document.body.appendChild(toggleBtn);
    }

    bindEvents() {
        // Panel controls
        document.getElementById('speed-slider').addEventListener('input', (e) => {
            this.scrollSpeed = parseFloat(e.target.value);
            document.getElementById('speed-value').textContent = this.scrollSpeed.toFixed(1);
        });

        document.getElementById('toggle-scroll').addEventListener('click', () => this.toggleScroll());
        document.getElementById('scroll-up').addEventListener('click', () => this.setDirection('up'));
        document.getElementById('scroll-down').addEventListener('click', () => this.setDirection('down'));
        document.getElementById('smart-pause').addEventListener('click', () => this.toggleSmartPause());
        document.getElementById('reading-mode').addEventListener('click', () => this.toggleReadingMode());
        document.getElementById('auto-speed').addEventListener('click', () => this.toggleAutoSpeed());
        document.getElementById('close-panel').addEventListener('click', () => this.hideUI());

        // Toggle button
        document.getElementById('autoscroll-toggle').addEventListener('click', () => this.showUI());

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => this.handleKeyboard(e));

        // Mouse events
        document.addEventListener('mousemove', (e) => {
            this.mousePosition = { x: e.clientX, y: e.clientY };
            if (this.settings.pauseOnHover && this.isScrolling) {
                this.handleHoverPause(e);
            }
        });

        // Scroll events for smart features
        let scrollTimeout;
        window.addEventListener('scroll', () => {
            clearTimeout(scrollTimeout);
            scrollTimeout = setTimeout(() => this.updateScrollStatus(), 100);
        });

        // Intersection observer for reading optimization
        this.setupReadingOptimization();
    }

    setupIntersectionObserver() {
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting && this.settings.readingOptimization) {
                    this.adjustSpeedForContent(entry.target);
                }
            });
        }, { threshold: 0.5 });

        // Observe text content
        document.querySelectorAll('p, article, .content, main').forEach(el => {
            if (el.textContent.length > 100) {
                observer.observe(el);
            }
        });
    }

    adjustSpeedForContent(element) {
        if (!this.settings.smartSpeed || !this.isScrolling) return;

        const text = element.textContent;
        const wordCount = text.split(' ').length;
        const avgWordsPerLine = 12;
        const lines = Math.ceil(wordCount / avgWordsPerLine);

        // Adjust speed based on content density
        const originalSpeed = this.scrollSpeed;
        if (lines > 5) {
            this.scrollSpeed = Math.max(0.5, originalSpeed * 0.7); // Slow down for dense content
        } else {
            this.scrollSpeed = Math.min(5, originalSpeed * 1.2); // Speed up for sparse content
        }

        // Animate speed change
        this.animateSpeedChange(originalSpeed, this.scrollSpeed);
    }

    animateSpeedChange(from, to) {
        const steps = 10;
        const diff = (to - from) / steps;
        let current = from;
        let step = 0;

        const animate = () => {
            if (step < steps) {
                current += diff;
                this.applyScrollSpeed(current);
                step++;
                setTimeout(animate, 50);
            }
        };

        animate();
    }

    detectContentType() {
        const selectors = {
            article: 'article, .article, .post-content, .entry-content',
            social: '.tweet, .post, .story, .feed-item',
            news: '.news-article, .article-body, .story-body',
            documentation: '.documentation, .docs, code, pre',
            shopping: '.product-list, .search-results, .catalog'
        };

        let contentType = 'general';

        for (const [type, selector] of Object.entries(selectors)) {
            if (document.querySelector(selector)) {
                contentType = type;
                break;
            }
        }

        document.getElementById('content-type').textContent = contentType.charAt(0).toUpperCase() + contentType.slice(1);
        this.optimizeForContentType(contentType);
    }

    optimizeForContentType(type) {
        const optimizations = {
            article: { speed: 1.5, smoothness: 80, pauseOnHover: true },
            social: { speed: 3, smoothness: 60, pauseOnHover: false },
            news: { speed: 2, smoothness: 70, pauseOnHover: true },
            documentation: { speed: 1, smoothness: 90, pauseOnHover: true },
            shopping: { speed: 4, smoothness: 50, pauseOnHover: false }
        };

        const settings = optimizations[type] || optimizations.general || {};
        Object.assign(this.settings, settings);

        if (settings.speed) {
            this.scrollSpeed = settings.speed;
            const slider = document.getElementById('speed-slider');
            if (slider) slider.value = this.scrollSpeed;
            const speedValue = document.getElementById('speed-value');
            if (speedValue) speedValue.textContent = this.scrollSpeed.toFixed(1);
        }
    }

    setupReadingOptimization() {
        if (!this.settings.readingOptimization) return;

        // Create reading progress indicator
        const indicator = document.createElement('div');
        indicator.id = 'reading-progress';
        indicator.className = 'reading-progress';
        document.body.appendChild(indicator);
    }

    toggleScroll() {
        if (this.isScrolling) {
            this.stopScroll();
        } else {
            this.startScroll();
        }
    }

    startScroll() {
        this.isScrolling = true;
        this.updateUI();

        const frameRate = this.settings.smoothness || 60;
        const scrollAmount = this.scrollSpeed / (frameRate / 60);

        this.scrollInterval = setInterval(() => {
            if (this.smartPause && this.shouldPause()) {
                return;
            }

            const scrollY = this.direction === 'down' ? scrollAmount : -scrollAmount;
            window.scrollBy(0, scrollY);

            this.checkScrollLimits();
            this.updateScrollStatus();
        }, 1000 / frameRate);

        if (this.settings.visualFeedback) {
            this.showScrollIndicator();
        }
    }

    stopScroll() {
        this.isScrolling = false;
        if (this.scrollInterval) {
            clearInterval(this.scrollInterval);
            this.scrollInterval = null;
        }
        this.updateUI();
        this.hideScrollIndicator();
    }

    shouldPause() {
        // Smart pause logic - detect if user is likely reading
        const currentTime = Date.now();
        const timeSinceLastScroll = currentTime - this.lastScrollTime;

        // Pause if mouse hasn't moved recently (user might be reading)
        if (timeSinceLastScroll > 3000) {
            return true;
        }

        // Pause if we're in a dense text area
        const element = document.elementFromPoint(window.innerWidth / 2, window.innerHeight / 2);
        if (element && this.isTextHeavy(element)) {
            return true;
        }

        return false;
    }

    isTextHeavy(element) {
        const text = element.textContent || '';
        return text.length > 200 && text.split(' ').length > 30;
    }

    checkScrollLimits() {
        const scrollTop = window.pageYOffset;
        const windowHeight = window.innerHeight;
        const documentHeight = document.documentElement.scrollHeight;

        if (this.direction === 'down' && scrollTop + windowHeight >= documentHeight - 10) {
            if (this.settings.autoLoop) {
                window.scrollTo(0, 0);
            } else {
                this.stopScroll();
                this.showNotification('Reached bottom of page');
            }
        } else if (this.direction === 'up' && scrollTop <= 0) {
            if (this.settings.autoLoop) {
                window.scrollTo(0, documentHeight);
            } else {
                this.stopScroll();
                this.showNotification('Reached top of page');
            }
        }
    }

    updateScrollStatus() {
        const scrollTop = window.pageYOffset;
        const windowHeight = window.innerHeight;
        const documentHeight = document.documentElement.scrollHeight;
        const scrollPercent = Math.round((scrollTop / (documentHeight - windowHeight)) * 100);

        const positionEl = document.getElementById('scroll-position');
        const progressEl = document.getElementById('progress-fill');

        if (positionEl) positionEl.textContent = `${scrollPercent}%`;
        if (progressEl) progressEl.style.width = `${scrollPercent}%`;
    }

    setDirection(direction) {
        this.direction = direction;
        this.updateDirectionButtons();
    }

    updateDirectionButtons() {
        document.getElementById('scroll-up').classList.toggle('active', this.direction === 'up');
        document.getElementById('scroll-down').classList.toggle('active', this.direction === 'down');
    }

    toggleSmartPause() {
        this.smartPause = !this.smartPause;
        document.getElementById('smart-pause').classList.toggle('active', this.smartPause);
    }

    toggleReadingMode() {
        this.readingMode = !this.readingMode;
        document.getElementById('reading-mode').classList.toggle('active', this.readingMode);

        if (this.readingMode) {
            this.enableReadingMode();
        } else {
            this.disableReadingMode();
        }
    }

    enableReadingMode() {
        document.body.classList.add('autoscroll-reading-mode');
        this.scrollSpeed = Math.min(this.scrollSpeed, 2); // Limit speed in reading mode
        this.settings.pauseOnHover = true;
    }

    disableReadingMode() {
        document.body.classList.remove('autoscroll-reading-mode');
    }

    toggleAutoSpeed() {
        this.settings.smartSpeed = !this.settings.smartSpeed;
        document.getElementById('auto-speed').classList.toggle('active', this.settings.smartSpeed);
        this.saveSettings();
    }

    showScrollIndicator() {
        const indicator = document.createElement('div');
        indicator.id = 'scroll-indicator';
        indicator.className = 'scroll-indicator';
        indicator.innerHTML = `<div class="scroll-arrow ${this.direction}">${this.direction === 'down' ? '↓' : '↑'}</div>`;
        document.body.appendChild(indicator);
    }

    hideScrollIndicator() {
        const indicator = document.getElementById('scroll-indicator');
        if (indicator) indicator.remove();
    }

    handleKeyboard(e) {
        if (e.ctrlKey && e.shiftKey) {
            switch (e.key) {
                case 'A':
                    e.preventDefault();
                    this.toggleScroll();
                    break;
                case '+':
                case '=':
                    e.preventDefault();
                    this.increaseSpeed();
                    break;
                case '-':
                case '_':
                    e.preventDefault();
                    this.decreaseSpeed();
                    break;
                case 'P':
                    e.preventDefault();
                    this.toggleSmartPause();
                    break;
            }
        }

        // ESC to stop
        if (e.key === 'Escape' && this.isScrolling) {
            this.stopScroll();
        }
    }

    increaseSpeed() {
        this.scrollSpeed = Math.min(this.scrollSpeed + 0.5, 10);
        this.updateSpeedDisplay();
        this.showNotification(`Speed: ${this.scrollSpeed.toFixed(1)}`);
    }

    decreaseSpeed() {
        this.scrollSpeed = Math.max(this.scrollSpeed - 0.5, 0.5);
        this.updateSpeedDisplay();
        this.showNotification(`Speed: ${this.scrollSpeed.toFixed(1)}`);
    }

    updateSpeedDisplay() {
        const slider = document.getElementById('speed-slider');
        const speedValue = document.getElementById('speed-value');

        if (slider) slider.value = this.scrollSpeed;
        if (speedValue) speedValue.textContent = this.scrollSpeed.toFixed(1);
    }

    handleHoverPause(e) {
        // Pause when hovering over text content
        const element = document.elementFromPoint(e.clientX, e.clientY);
        if (element && this.isTextHeavy(element.closest('p, article, div'))) {
            if (!this.hoverPaused) {
                this.hoverPaused = true;
                this.stopScroll();
            }
        } else if (this.hoverPaused) {
            this.hoverPaused = false;
            setTimeout(() => {
                if (!this.hoverPaused) this.startScroll();
            }, 500);
        }
    }

    showNotification(message, duration = 2000) {
        const notification = document.createElement('div');
        notification.className = 'autoscroll-notification';
        notification.textContent = message;
        document.body.appendChild(notification);

        setTimeout(() => notification.classList.add('show'), 100);
        setTimeout(() => {
            notification.classList.remove('show');
            setTimeout(() => notification.remove(), 300);
        }, duration);
    }

    showUI() {
        const ui = document.getElementById('advanced-autoscroll-ui');
        if (ui) {
            ui.classList.remove('autoscroll-hidden');
            ui.classList.add('autoscroll-visible');
        }
    }

    hideUI() {
        const ui = document.getElementById('advanced-autoscroll-ui');
        if (ui) {
            ui.classList.remove('autoscroll-visible');
            ui.classList.add('autoscroll-hidden');
        }
    }

    updateUI() {
        const toggleBtn = document.getElementById('toggle-scroll');
        if (toggleBtn) {
            toggleBtn.textContent = this.isScrolling ? 'PAUSE' : 'START';
            toggleBtn.classList.toggle('active', this.isScrolling);
        }
    }

    applyScrollSpeed(speed) {
        // This method is used for smooth speed transitions
        if (this.scrollInterval) {
            clearInterval(this.scrollInterval);
            this.scrollSpeed = speed;
            if (this.isScrolling) {
                this.startScroll();
            }
        }
    }
}

// Initialize the extension
let autoScroller;
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        autoScroller = new AdvancedAutoScroll();
    });
} else {
    autoScroller = new AdvancedAutoScroll();
}

// Handle extension messages
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (autoScroller) {
        switch (message.action) {
            case 'toggle':
                autoScroller.toggleScroll();
                break;
            case 'start':
                autoScroller.startScroll();
                break;
            case 'stop':
                autoScroller.stopScroll();
                break;
            case 'setSpeed':
                autoScroller.scrollSpeed = message.speed;
                autoScroller.updateSpeedDisplay();
                break;
        }
    }
    sendResponse({ success: true });
});