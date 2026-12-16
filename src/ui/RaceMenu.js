import { TRACK_CONFIGS, CAR_CONFIGS } from '../world/TrackConfigs.js';

export class RaceMenu {
  constructor({ initialTrackId, initialCarId, initialAutoThrottle = false, onApply, onOpenChange }) {
    this.selectedTrackId = initialTrackId;
    this.selectedCarId = initialCarId;
    this.autoThrottle = initialAutoThrottle;
    this.onApply = onApply;
    this.onOpenChange = onOpenChange;
    this.isOpen = false;

    this._injectStyles();
    this._buildTriggerButton();
    this._buildOverlay();
    this._hookResultPanel();
  }

  _injectStyles() {
    if (document.getElementById('rally-menu-styles')) return;
    const style = document.createElement('style');
    style.id = 'rally-menu-styles';
    style.textContent = `
      .garage-trigger {
        pointer-events: auto;
        align-self: flex-start;
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
        background: rgba(15, 23, 31, 0.84);
        color: #f6be3e;
        border: 1px solid rgba(246, 190, 62, 0.55);
        border-radius: 999px;
        padding: 0.44rem 0.85rem;
        font: 800 0.72rem/1 system-ui, -apple-system, sans-serif;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        box-shadow: 0 6px 18px rgba(0, 0, 0, 0.28);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        cursor: pointer;
        transition: transform 0.12s ease, background 0.15s ease;
      }
      .garage-trigger:active { transform: scale(0.95); }

      .garage-overlay {
        position: fixed;
        inset: 0;
        z-index: 40;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: max(0.85rem, env(safe-area-inset-top)) max(0.85rem, env(safe-area-inset-right)) max(0.85rem, env(safe-area-inset-bottom)) max(0.85rem, env(safe-area-inset-left));
        background: rgba(9, 14, 18, 0.78);
        backdrop-filter: blur(10px);
        -webkit-backdrop-filter: blur(10px);
        pointer-events: auto;
      }
      .garage-overlay[hidden] { display: none !important; }

      .garage-card {
        width: min(520px, 100%);
        max-height: 100%;
        overflow-y: auto;
        background: linear-gradient(165deg, rgba(23, 32, 38, 0.96), rgba(13, 19, 23, 0.98));
        border: 1px solid rgba(255, 255, 255, 0.15);
        border-radius: 1.15rem;
        padding: 1.05rem 1.1rem;
        color: #f6f3ec;
        box-shadow: 0 22px 50px rgba(0, 0, 0, 0.55);
        display: flex;
        flex-direction: column;
        gap: 0.85rem;
      }

      .garage-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.5rem;
      }
      .garage-header h2 {
        margin: 0;
        font-size: 1.05rem;
        letter-spacing: 0.04em;
        text-transform: uppercase;
      }
      .garage-close {
        background: rgba(255, 255, 255, 0.1);
        color: #f6f3ec;
        border: none;
        border-radius: 999px;
        width: 2rem;
        height: 2rem;
        font-size: 1.1rem;
        cursor: pointer;
      }

      .garage-section-label {
        font-size: 0.72rem;
        font-weight: 700;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: #a9b7bf;
        margin-bottom: 0.35rem;
      }

      .garage-grid {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 0.45rem;
      }
      @media (max-width: 440px) {
        .garage-grid { grid-template-columns: 1fr; }
      }

      .garage-option {
        text-align: left;
        background: rgba(255, 255, 255, 0.05);
        border: 1.5px solid rgba(255, 255, 255, 0.12);
        border-radius: 0.75rem;
        padding: 0.55rem 0.65rem;
        color: #f6f3ec;
        cursor: pointer;
        display: flex;
        flex-direction: column;
        gap: 0.18rem;
        transition: border-color 0.15s ease, background 0.15s ease;
      }
      .garage-option.selected {
        border-color: #f2bd3d;
        background: rgba(242, 189, 61, 0.14);
      }
      .garage-option strong {
        font-size: 0.82rem;
        line-height: 1.2;
      }
      .garage-option span {
        font-size: 0.71rem;
        color: #b7c4cc;
      }
      .garage-option .record-tag {
        font-size: 0.68rem;
        color: #f2bd3d;
        font-weight: 600;
      }

      .car-swatch {
        display: inline-block;
        width: 0.65rem;
        height: 0.65rem;
        border-radius: 50%;
        margin-right: 0.35rem;
        vertical-align: middle;
        border: 1px solid rgba(255,255,255,0.4);
      }

      .garage-toggle-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
        background: rgba(255, 255, 255, 0.05);
        border-radius: 0.75rem;
        padding: 0.55rem 0.75rem;
        font-size: 0.8rem;
      }
      .garage-toggle-row input {
        width: 1.15rem;
        height: 1.15rem;
        accent-color: #f2bd3d;
      }

      .garage-launch {
        background: linear-gradient(135deg, #e03c2f, #b8251a);
        color: #ffffff;
        border: none;
        border-radius: 0.8rem;
        padding: 0.72rem 1rem;
        font: 800 0.88rem/1 system-ui, -apple-system, sans-serif;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        cursor: pointer;
        box-shadow: 0 8px 20px rgba(215, 53, 42, 0.38);
      }
      .garage-launch:active { transform: scale(0.98); }

      .result-garage-btn {
        margin-top: 0.55rem;
        width: 100%;
        min-height: 44px;
        background: rgba(255, 255, 255, 0.14);
        color: #f6f3ec;
        border: 1px solid rgba(255, 255, 255, 0.25);
        border-radius: 15px;
        padding: 0.6rem 1.1rem;
        font: 700 0.82rem/1 system-ui, -apple-system, sans-serif;
        letter-spacing: 0.05em;
        text-transform: uppercase;
        cursor: pointer;
      }
    `;
    document.head.appendChild(style);
  }

  _buildTriggerButton() {
    this.triggerBtn = document.createElement('button');
    this.triggerBtn.type = 'button';
    this.triggerBtn.className = 'garage-trigger';
    this.triggerBtn.textContent = '⚙ Garage · Spéciales';
    this.triggerBtn.addEventListener('click', () => this.open());

    const topHeader = document.querySelector('.top-header');
    const progressEl = document.querySelector('.race-progress');
    if (topHeader && progressEl) {
      topHeader.insertBefore(this.triggerBtn, progressEl);
    } else if (topHeader) {
      topHeader.appendChild(this.triggerBtn);
    } else {
      Object.assign(this.triggerBtn.style, {
        position: 'fixed',
        top: '12px',
        left: '12px',
        zIndex: '25',
      });
      document.body.appendChild(this.triggerBtn);
    }
  }

  _hookResultPanel() {
    const resultCard = document.querySelector('#race-result .result-card') || document.getElementById('race-result');
    if (!resultCard) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'result-garage-btn';
    btn.textContent = 'Changer de spéciale / voiture';
    btn.addEventListener('click', () => this.open());
    resultCard.appendChild(btn);
  }

  _buildOverlay() {
    this.overlay = document.createElement('div');
    this.overlay.className = 'garage-overlay';
    this.overlay.hidden = true;

    this.overlay.innerHTML = `
      <div class="garage-card" role="dialog" aria-modal="true" aria-label="Sélection de spéciale et voiture">
        <div class="garage-header">
          <h2>Spéciales & Garage</h2>
          <button type="button" class="garage-close" aria-label="Fermer">✕</button>
        </div>
        <div>
          <div class="garage-section-label">1. Choisir la spéciale</div>
          <div class="garage-grid" id="garage-tracks"></div>
        </div>
        <div>
          <div class="garage-section-label">2. Choisir la voiture</div>
          <div class="garage-grid" id="garage-cars"></div>
        </div>
        <label class="garage-toggle-row">
          <span><strong>Accélération auto (1 pouce)</strong><br><small style="color:#a9b7bf">Gaz maintenu automatiquement hors freinage</small></span>
          <input type="checkbox" id="garage-auto-throttle" ${this.autoThrottle ? 'checked' : ''}>
        </label>
        <button type="button" class="garage-launch" id="garage-launch-btn">Lancer la spéciale</button>
      </div>
    `;

    document.body.appendChild(this.overlay);

    this.tracksContainer = this.overlay.querySelector('#garage-tracks');
    this.carsContainer = this.overlay.querySelector('#garage-cars');
    this.autoThrottleCheckbox = this.overlay.querySelector('#garage-auto-throttle');

    this.overlay.querySelector('.garage-close').addEventListener('click', () => this.close());
    this.overlay.addEventListener('click', (e) => {
      if (e.target === this.overlay) this.close();
    });

    this.overlay.querySelector('#garage-launch-btn').addEventListener('click', () => {
      this.autoThrottle = this.autoThrottleCheckbox.checked;
      this.close();
      this.onApply?.({
        trackId: this.selectedTrackId,
        carId: this.selectedCarId,
        autoThrottle: this.autoThrottle,
      });
    });

    this._renderOptions();
  }

  _renderOptions() {
    this.tracksContainer.innerHTML = '';
    for (const track of TRACK_CONFIGS) {
      let best = '';
      try {
        const saved = Number(localStorage.getItem(`rallye3d-best-${track.id}`));
        if (saved > 0) best = `Record : ${saved.toFixed(1)} s`;
      } catch {}

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `garage-option ${track.id === this.selectedTrackId ? 'selected' : ''}`;
      btn.innerHTML = `
        <strong>${track.name}</strong>
        <span>${track.subtitle} · ${track.length} m</span>
        ${best ? `<span class="record-tag">${best}</span>` : ''}
      `;
      btn.addEventListener('click', () => {
        this.selectedTrackId = track.id;
        this._renderOptions();
      });
      this.tracksContainer.appendChild(btn);
    }

    this.carsContainer.innerHTML = '';
    for (const car of CAR_CONFIGS) {
      const hex = `#${car.color.toString(16).padStart(6, '0')}`;
      const kmh = Math.round(car.maxSpeed * 3.6);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `garage-option ${car.id === this.selectedCarId ? 'selected' : ''}`;
      btn.innerHTML = `
        <strong><span class="car-swatch" style="background:${hex}"></span>${car.name}</strong>
        <span>${car.tag} · ${kmh} km/h</span>
      `;
      btn.addEventListener('click', () => {
        this.selectedCarId = car.id;
        this._renderOptions();
      });
      this.carsContainer.appendChild(btn);
    }
  }

  open() {
    this._renderOptions();
    this.autoThrottleCheckbox.checked = this.autoThrottle;
    this.overlay.hidden = false;
    this.isOpen = true;
    this.onOpenChange?.(true);
  }

  close() {
    this.overlay.hidden = true;
    this.isOpen = false;
    this.onOpenChange?.(false);
  }
}
