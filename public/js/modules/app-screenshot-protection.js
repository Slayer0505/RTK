// Admin-controlled screenshot & capture protection for moderators and members.
// Only the workspace administrator (user.isAdmin === true) is exempt when enabled.

export default {

  _applyScreenshotProtection() {
    const enabled = this.serverSettings?.block_screenshots === 'true';
    const isAdmin = !!this.user?.isAdmin;
    const active = enabled && !isAdmin;

    if (active) {
      document.documentElement.setAttribute('data-screenshot-blocked', 'true');
      document.body.classList.add('screenshot-protected');
      this._installScreenshotGuards();
      this._ensureScreenshotWatermark();
      this._ensurePrivacyVeil();
    } else {
      document.documentElement.removeAttribute('data-screenshot-blocked');
      document.body.classList.remove('screenshot-protected', 'screenshot-veil-active');
      document.getElementById('screenshot-watermark-overlay')?.remove();
      document.getElementById('screenshot-privacy-veil')?.remove();
    }

    // Expose status for native desktop/mobile wrappers (Electron setContentProtection / Android FLAG_SECURE)
    window.HavenScreenshotProtection = { active, enabled, exempt: isAdmin };
    window.dispatchEvent(new CustomEvent('haven:screenshot-protection', {
      detail: { active, enabled, exempt: isAdmin }
    }));
  },

  _installScreenshotGuards() {
    if (this._screenshotGuardsInstalled) return;
    this._screenshotGuardsInstalled = true;

    const isProtected = () =>
      this.serverSettings?.block_screenshots === 'true' && !this.user?.isAdmin;

    const triggerBriefVeil = (reason) => {
      document.body.classList.add('screenshot-veil-active');
      clearTimeout(this._screenshotVeilTimer);
      this._screenshotVeilTimer = setTimeout(() => {
        if (document.hasFocus() && document.visibilityState === 'visible') {
          document.body.classList.remove('screenshot-veil-active');
        }
      }, 1500);
      if (reason) {
        this._showToast?.(reason, 'error');
      }
    };

    window.addEventListener('keydown', (e) => {
      if (!isProtected()) return;
      const key = (e.key || '').toLowerCase();
      const mod = e.metaKey || e.ctrlKey;

      const isPrintScreen = e.key === 'PrintScreen' || e.code === 'PrintScreen';
      const isMacCapture = e.metaKey && e.shiftKey && ['3', '4', '5', '6'].includes(key);
      const isSnip = mod && e.shiftKey && key === 's';
      const isPrint = mod && key === 'p';

      if (isPrintScreen || isMacCapture || isSnip || isPrint) {
        e.preventDefault();
        e.stopPropagation();
        try { navigator.clipboard?.writeText?.(''); } catch { /* ignore clipboard permission */ }
        triggerBriefVeil('Screenshots and printing are disabled by your workspace administrator.');
      }
    }, true);

    window.addEventListener('keyup', (e) => {
      if (!isProtected()) return;
      if (e.key === 'PrintScreen' || e.code === 'PrintScreen') {
        try { navigator.clipboard?.writeText?.(''); } catch { /* ignore */ }
        triggerBriefVeil('Screenshots are disabled by your workspace administrator.');
      }
    }, true);

    window.addEventListener('blur', () => {
      if (isProtected()) document.body.classList.add('screenshot-veil-active');
    });

    window.addEventListener('focus', () => {
      if (document.visibilityState === 'visible') {
        document.body.classList.remove('screenshot-veil-active');
      }
    });

    document.addEventListener('visibilitychange', () => {
      if (!isProtected()) return;
      if (document.visibilityState !== 'visible') {
        document.body.classList.add('screenshot-veil-active');
      } else if (document.hasFocus()) {
        document.body.classList.remove('screenshot-veil-active');
      }
    });

    document.addEventListener('contextmenu', (e) => {
      if (!isProtected()) return;
      const target = e.target;
      if (target && target.closest('input, textarea, [contenteditable="true"]')) return;
      if (target && target.closest('.message-list, .media-gallery, .image-zoom-overlay, .webcam-container, .screen-share-tile, img, video')) {
        e.preventDefault();
      }
    }, true);

    document.addEventListener('dragstart', (e) => {
      if (!isProtected()) return;
      if (e.target && e.target.closest('img, video, .message-attachment')) {
        e.preventDefault();
      }
    }, true);
  },

  _ensureScreenshotWatermark() {
    if (document.getElementById('screenshot-watermark-overlay')) return;
    const username = (this.user?.username || 'member').replace(/[<>&"']/g, '');
    const label = `${username} • RKlick Protected`;
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='280' height='180'><text x='20' y='100' transform='rotate(-28 140 90)' fill='rgba(148,163,184,0.11)' font-family='sans-serif' font-size='14' font-weight='600'>${label}</text></svg>`;
    const overlay = document.createElement('div');
    overlay.id = 'screenshot-watermark-overlay';
    overlay.setAttribute('aria-hidden', 'true');
    overlay.style.backgroundImage = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
    document.body.appendChild(overlay);
  },

  _ensurePrivacyVeil() {
    if (document.getElementById('screenshot-privacy-veil')) return;
    const veil = document.createElement('div');
    veil.id = 'screenshot-privacy-veil';
    veil.setAttribute('aria-hidden', 'true');
    veil.innerHTML = '<div class="screenshot-veil-card"><span class="screenshot-veil-icon">🛡️</span><strong>Protected Workspace</strong><p>Content is hidden while the window is inactive.</p></div>';
    document.body.appendChild(veil);
  },

};

