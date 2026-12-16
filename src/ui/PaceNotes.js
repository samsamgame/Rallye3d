export class PaceNotes {
  constructor() {
    this.lastCallKey = '';
    this.cooldown = 0;
    try {
      this.voiceEnabled = localStorage.getItem('rallye3d-voice') === '1';
    } catch {
      this.voiceEnabled = false;
    }
    this._injectStyles();
    this._buildBanner();
  }

  setVoiceEnabled(enabled) {
    this.voiceEnabled = Boolean(enabled);
    try {
      localStorage.setItem('rallye3d-voice', this.voiceEnabled ? '1' : '0');
    } catch {}
    if (this.voiceBtn) {
      this.voiceBtn.textContent = this.voiceEnabled ? '🎙' : '🔇';
      this.voiceBtn.classList.toggle('active', this.voiceEnabled);
    }
    if (!this.voiceEnabled && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch {}
    }
  }

  _injectStyles() {
    if (document.getElementById('rally-pacenotes-styles')) return;
    const style = document.createElement('style');
    style.id = 'rally-pacenotes-styles';
    style.textContent = `
      .pacenote-pill {
        position: fixed;
        top: max(7.2rem, calc(env(safe-area-inset-top) + 6.8rem));
        left: 50%;
        transform: translateX(-50%) scale(0.96);
        z-index: 15;
        display: flex;
        align-items: center;
        gap: 0.45rem;
        padding: 0.34rem 0.78rem;
        border-radius: 999px;
        background: rgba(12, 19, 26, 0.84);
        border: 1.5px solid rgba(255, 255, 255, 0.18);
        color: #f6f3ec;
        font: 800 0.74rem/1 system-ui, -apple-system, sans-serif;
        letter-spacing: 0.05em;
        text-transform: uppercase;
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        pointer-events: none;
        opacity: 0;
        transition: opacity 0.18s ease, transform 0.18s ease, border-color 0.18s ease;
        white-space: nowrap;
      }
      .pacenote-pill.visible {
        opacity: 1;
        transform: translateX(-50%) scale(1);
      }
      .pacenote-pill.sev-1 {
        border-color: #ff453a;
        background: rgba(74, 14, 14, 0.88);
      }
      .pacenote-pill.sev-2 {
        border-color: #ff9f0a;
        background: rgba(66, 38, 8, 0.86);
      }
      .pacenote-pill.sev-3 {
        border-color: #ffd60a;
      }
      .pacenote-pill.sev-finish {
        border-color: #32d74b;
        background: rgba(14, 54, 24, 0.88);
      }
      .pacenote-arrow {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 1.3rem;
        height: 1.3rem;
        border-radius: 50%;
        background: rgba(255, 255, 255, 0.14);
        font-size: 0.9rem;
      }
      .pacenote-grade {
        padding: 0.16rem 0.4rem;
        border-radius: 0.4rem;
        background: rgba(255, 255, 255, 0.16);
        font-size: 0.68rem;
      }
      .pacenote-voice-btn {
        pointer-events: auto;
        border: none;
        background: rgba(255, 255, 255, 0.12);
        color: #fff;
        border-radius: 999px;
        width: 1.35rem;
        height: 1.35rem;
        font-size: 0.72rem;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }
      .pacenote-voice-btn.active {
        background: rgba(246, 190, 62, 0.35);
      }
    `;
    document.head.appendChild(style);
  }

  _buildBanner() {
    this.el = document.createElement('div');
    this.el.className = 'pacenote-pill';
    this.el.setAttribute('aria-live', 'polite');
    this.el.innerHTML = `
      <span class="pacenote-arrow" id="pn-arrow">▲</span>
      <span id="pn-text">À FOND</span>
      <span class="pacenote-grade" id="pn-grade">6</span>
      <button type="button" class="pacenote-voice-btn ${this.voiceEnabled ? 'active' : ''}" id="pn-voice-toggle" aria-label="Voix du copilote">${this.voiceEnabled ? '🎙' : '🔇'}</button>
    `;
    document.body.appendChild(this.el);
    this.arrowEl = this.el.querySelector('#pn-arrow');
    this.textEl = this.el.querySelector('#pn-text');
    this.gradeEl = this.el.querySelector('#pn-grade');
    this.voiceBtn = this.el.querySelector('#pn-voice-toggle');

    this.voiceBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.setVoiceEnabled(!this.voiceEnabled);
    });
  }

  reset() {
    this.lastCallKey = '';
    this.cooldown = 0;
    this.el.className = 'pacenote-pill';
  }

  _speak(phrase) {
    if (!this.voiceEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(phrase);
      utter.lang = 'fr-FR';
      utter.rate = 1.28;
      utter.pitch = 1.05;
      utter.volume = 0.78;
      window.speechSynthesis.speak(utter);
    } catch {}
  }

  update(dt, { z, speed, road, active = true }) {
    if (!active || !road) {
      this.el.classList.remove('visible');
      return;
    }

    this.cooldown = Math.max(0, this.cooldown - dt);
    const distToFinish = z + road.length;

    if (distToFinish <= 130 && distToFinish > 0) {
      this.el.className = 'pacenote-pill visible sev-finish';
      this.arrowEl.textContent = '🏁';
      this.textEl.textContent = 'ARRIVÉE EN VUE';
      this.gradeEl.textContent = `${Math.max(1, Math.round(distToFinish))} m`;
      if (this.lastCallKey !== 'finish') {
        this.lastCallKey = 'finish';
        this._speak('Arrivée en vue !');
      }
      return;
    }

    const lookAhead = Math.min(105, Math.max(42, speed * 2.1));
    const sampleZ = z - lookAhead;
    const d2 = (road.centerAt(sampleZ - 3) - 2 * road.centerAt(sampleZ) + road.centerAt(sampleZ + 3)) / 9;
    const absCurv = Math.abs(d2);

    let maxCurv = absCurv;
    let peakD2 = d2;
    let peakDist = Math.round(lookAhead);

    for (let offset = 35; offset <= 95; offset += 15) {
      const probeZ = z - offset;
      const c = (road.centerAt(probeZ - 3) - 2 * road.centerAt(probeZ) + road.centerAt(probeZ + 3)) / 9;
      if (Math.abs(c) > maxCurv) {
        maxCurv = Math.abs(c);
        peakD2 = c;
        peakDist = offset;
      }
    }

    const dir = peakD2 < 0 ? 'GAUCHE' : 'DROITE';
    const arrow = peakD2 < 0 ? '↰' : '↱';

    let grade = 6;
    let label = 'À FOND';
    let sevClass = '';
    let key = 'straight';

    if (maxCurv > 0.00058) {
      grade = 1;
      label = `${dir} ÉPINGLE · ${peakDist}m`;
      sevClass = 'sev-1';
      key = `${dir}-1`;
    } else if (maxCurv > 0.00043) {
      grade = 2;
      label = `${dir} SERRÉ · ${peakDist}m`;
      sevClass = 'sev-2';
      key = `${dir}-2`;
    } else if (maxCurv > 0.00028) {
      grade = 3;
      label = `${dir} MOYEN · ${peakDist}m`;
      sevClass = 'sev-3';
      key = `${dir}-3`;
    } else if (maxCurv > 0.00016) {
      grade = 4;
      label = `${dir} RAPIDE`;
      sevClass = '';
      key = `${dir}-4`;
    }

    if (grade <= 4) {
      this.el.className = `pacenote-pill visible ${sevClass}`.trim();
      this.arrowEl.textContent = arrow;
      this.textEl.textContent = label;
      this.gradeEl.textContent = `${grade}`;

      if (key !== this.lastCallKey && this.cooldown === 0 && grade <= 3) {
        this.lastCallKey = key;
        this.cooldown = 1.6;
        this._speak(label.split('·')[0].trim().toLowerCase());
      }
    } else {
      this.el.classList.remove('visible');
      if (this.cooldown === 0) {
        this.lastCallKey = 'straight';
      }
    }
  }
}
