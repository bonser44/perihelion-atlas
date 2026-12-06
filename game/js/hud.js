// HUD updater, live 2D orbital/surface radar, Discovery Log, Dilemma Comms, and 3-column Codex.
import { formatCountdown, getShipCapabilities, TOTAL_ATLAS_DISCOVERIES } from './state.js';
import { ARTIFACT_CATALOG, MEDAL_CATALOG, UPGRADE_CATALOG } from './catalog.js';
import { getWorldById } from './starSystem.js';

export class HudController {
  constructor(handlers) {
    this.handlers = handlers;
    this.el = {
      modeBadge: document.getElementById('mode-badge'),
      valFuel: document.getElementById('val-fuel'),
      barFuel: document.getElementById('bar-fuel'),
      valHull: document.getElementById('val-hull'),
      barHull: document.getElementById('bar-hull'),
      valIsotopes: document.getElementById('val-isotopes'),
      valCredits: document.getElementById('val-credits'),
      subDiscoveries: document.getElementById('sub-discoveries'),
      valArtifacts: document.getElementById('val-artifacts'),
      subMedals: document.getElementById('sub-medals'),
      valClock: document.getElementById('val-clock'),
      subSector: document.getElementById('sub-sector'),

      targetTier: document.getElementById('target-tier'),
      targetName: document.getElementById('target-name'),
      targetBiome: document.getElementById('target-biome'),
      targetDist: document.getElementById('target-dist'),
      targetFuel: document.getElementById('target-fuel'),
      targetSites: document.getElementById('target-sites'),
      targetHint: document.getElementById('target-hint'),

      hazardBanner: document.getElementById('hazard-banner'),
      hazardTitle: document.getElementById('hazard-title'),
      hazardDetail: document.getElementById('hazard-detail'),

      logCount: document.getElementById('log-count'),
      discoveryList: document.getElementById('discovery-list'),
      artifactMiniRow: document.getElementById('artifact-mini-row'),
      activeUpgrades: document.getElementById('active-upgrades'),

      radarTitle: document.getElementById('radar-title'),
      radarSpeed: document.getElementById('radar-speed'),
      radarCanvas: document.getElementById('radar-canvas'),
      worldLabels: document.getElementById('world-labels'),

      dilemmaPanel: document.getElementById('dilemma-panel'),
      dilemmaCode: document.getElementById('dilemma-code'),
      dilemmaSender: document.getElementById('dilemma-sender'),
      dilemmaTitle: document.getElementById('dilemma-title'),
      dilemmaPrompt: document.getElementById('dilemma-prompt'),
      dilemmaChoices: document.getElementById('dilemma-choices'),

      toast: document.getElementById('discovery-toast'),
      toastBadge: document.getElementById('toast-badge'),
      toastTitle: document.getElementById('toast-title'),
      toastDetail: document.getElementById('toast-detail'),

      btnScan: document.getElementById('btn-scan'),
      btnRover: document.getElementById('btn-rover'),
      btnRoverLabel: document.getElementById('btn-rover-label'),
      btnDock: document.getElementById('btn-dock'),
      btnDockLabel: document.getElementById('btn-dock-label'),
      btnCodex: document.getElementById('btn-codex'),
      btnAudio: document.getElementById('btn-audio'),
      btnAudioLabel: document.getElementById('btn-audio-label'),

      titleOverlay: document.getElementById('title-overlay'),
      btnLaunch: document.getElementById('btn-launch'),
      codexOverlay: document.getElementById('codex-overlay'),
      btnCloseCodex: document.getElementById('btn-close-codex'),
      btnRefuel: document.getElementById('btn-refuel'),
      dockStatusNote: document.getElementById('dock-status-note'),
      codexResReadout: document.getElementById('codex-res-readout'),
      codexPillWorlds: document.getElementById('codex-pill-worlds'),
      codexPillArtifacts: document.getElementById('codex-pill-artifacts'),
      codexPillMedals: document.getElementById('codex-pill-medals'),
      codexWorlds: document.getElementById('codex-worlds'),
      codexUpgrades: document.getElementById('codex-upgrades'),
      codexArtifacts: document.getElementById('codex-artifacts'),
      codexMedals: document.getElementById('codex-medals'),

      outcomeOverlay: document.getElementById('outcome-overlay'),
      outcomeEyebrow: document.getElementById('outcome-eyebrow'),
      outcomeTitle: document.getElementById('outcome-title'),
      outcomeSummary: document.getElementById('outcome-summary'),
      outcomeStats: document.getElementById('outcome-stats'),
      btnRestart: document.getElementById('btn-restart'),
    };

    this.radarCtx = this.el.radarCanvas.getContext('2d');
    this.lastLogSignature = '';
    this.lastDilemmaId = '';
    this._bindButtons();
  }

  _bindButtons() {
    this.el.btnLaunch.addEventListener('click', () => this.handlers.onLaunch());
    this.el.btnScan.addEventListener('click', () => this.handlers.onScan());
    this.el.btnRover.addEventListener('click', () => this.handlers.onToggleRover());
    this.el.btnDock.addEventListener('click', () => this.handlers.onInteract());
    this.el.btnCodex.addEventListener('click', () => this.handlers.onToggleCodex());
    this.el.btnCloseCodex.addEventListener('click', () => this.handlers.onToggleCodex());
    this.el.btnAudio.addEventListener('click', () => this.handlers.onToggleAudio());
    this.el.btnRefuel.addEventListener('click', () => this.handlers.onRefuel());
    this.el.btnRestart.addEventListener('click', () => this.handlers.onRestart());
  }

  render(state, system, context) {
    const caps = getShipCapabilities(state);
    const fuelPct = Math.round((state.fuel / caps.maxFuel) * 100);
    const hullPct = Math.round((state.hull / caps.maxHull) * 100);

    this.el.valFuel.textContent = String(Math.max(0, Math.round(state.fuel)));
    this.el.barFuel.style.width = `${Math.max(0, Math.min(100, fuelPct))}%`;
    this.el.valHull.textContent = String(Math.max(0, Math.round(state.hull)));
    this.el.barHull.style.width = `${Math.max(0, Math.min(100, hullPct))}%`;
    this.el.valIsotopes.textContent = String(state.isotopes);
    this.el.valCredits.textContent = state.credits.toLocaleString('en-US');
    this.el.valArtifacts.textContent = String(state.artifacts.size);
    this.el.subMedals.textContent = `${state.medals.size} / ${MEDAL_CATALOG.length} MEDALS`;
    this.el.valClock.textContent = formatCountdown(state.flareSecondsLeft);

    this.el.subDiscoveries.textContent = `${state.discoveries.length} / ${TOTAL_ATLAS_DISCOVERIES} LOGGED`;
    this.el.logCount.textContent = `${state.discoveries.length} / ${TOTAL_ATLAS_DISCOVERIES}`;

    const starDist = Math.hypot(state.ship.x, state.ship.z);
    this.el.subSector.textContent =
      state.mode === 'rover'
        ? `SURFACE · ${getWorldById(system, state.rover.worldId).name.toUpperCase()}`
        : starDist < 58
          ? 'CORONA HEAT ZONE'
          : starDist < 175
            ? 'INNER BELT'
            : starDist < 285
              ? 'OUTER RINGS'
              : 'DEEP RELIC VERGE';

    this.el.modeBadge.textContent =
      state.mode === 'rover'
        ? `SURFACE ROVER · SRV-4 ON ${getWorldById(system, state.rover.worldId).name.toUpperCase()}`
        : `ORBITAL FLIGHT · ISV SOLSTICE-9 · HARMONICS ${state.harmonicsDecoded}/3`;

    // Target panel
    const target = getWorldById(system, state.mode === 'rover' ? state.rover.worldId : state.targetWorldId);
    const distToTarget = Math.hypot(target.x - state.ship.x, target.z - state.ship.z);
    const estFuel = Math.max(1, Math.round((distToTarget / 9.2) * caps.fuelBurnScale));
    const foundSites = target.surfaceSites.filter((s) => s.collected).length;

    this.el.targetTier.textContent = target.tier;
    this.el.targetName.textContent = target.name;
    this.el.targetBiome.textContent = target.biome;
    this.el.targetDist.textContent = state.mode === 'rover' ? 'LANDED' : `${(distToTarget / 25).toFixed(1)} AU`;
    this.el.targetFuel.textContent = state.mode === 'rover' ? '0%' : `${estFuel}%`;
    this.el.targetSites.textContent =
      target.surfaceSites.length > 0
        ? `${foundSites} / ${target.surfaceSites.length}`
        : target.dockable
          ? 'DOCK'
          : 'ORBIT';

    if (state.mode === 'rover') {
      this.el.targetHint.textContent = context.nearestSite
        ? `In range of ${context.nearestSite.name}. Press [E] to extract!`
        : 'Drive toward glowing survey beams. Press [SPACE] for seismic ping, [L] to launch.';
    } else if (context.nearRelay) {
      this.el.targetHint.textContent = 'Docked at Cinder Relay. Press [E] to Refuel, Repair & Mount Refits.';
    } else if (context.nearArk) {
      this.el.targetHint.textContent =
        state.harmonicsDecoded >= 3
          ? 'All 3 Harmonics active! Press [E] to unlock The Perihelion Ark!'
          : `Ark locked: recover ${3 - state.harmonicsDecoded} more Harmonics from worlds.`;
    } else if (context.nearSpecialSite) {
      this.el.targetHint.textContent = `Proximity to ${context.nearSpecialSite.name}. Press [E] to open transmission.`;
    } else if (context.landableWorld) {
      this.el.targetHint.textContent = `Orbiting ${context.landableWorld.name}. Press [L] to deploy SRV-4 Surface Rover.`;
    } else {
      this.el.targetHint.textContent = target.scanned
        ? 'Approach within orbit ring to land, salvage, or press [T] for next world.'
        : 'Approach world and pulse [SPACE] to scan anomalies & jam raiders.';
    }

    // Active Hazard Alert Banner
    if (state.hazardAlert && state.mode === 'orbit' && !state.codexOpen) {
      this.el.hazardBanner.classList.remove('hidden');
      this.el.hazardTitle.textContent = state.hazardAlert.title;
      this.el.hazardDetail.textContent = state.hazardAlert.detail;
    } else {
      this.el.hazardBanner.classList.add('hidden');
    }

    // Interactive Dilemma Transmission Card
    if (state.activeDilemma && !state.codexOpen && !state.ended) {
      this.el.dilemmaPanel.classList.remove('hidden');
      if (this.lastDilemmaId !== state.activeDilemma.id) {
        this.lastDilemmaId = state.activeDilemma.id;
        this._renderDilemma(state.activeDilemma);
      }
    } else {
      this.el.dilemmaPanel.classList.add('hidden');
      this.lastDilemmaId = '';
    }

    // Action dock button states
    this.el.btnRoverLabel.textContent = state.mode === 'rover' ? 'LAUNCH TO ORBIT' : 'DEPLOY ROVER';
    this.el.btnRover.disabled = state.mode === 'orbit' && !context.landableWorld;
    this.el.btnRover.classList.toggle('ready', state.mode === 'rover' || Boolean(context.landableWorld));

    this.el.btnDockLabel.textContent =
      state.mode === 'rover'
        ? 'EXTRACT SAMPLE'
        : context.nearArk
          ? 'UNLOCK ARK'
          : context.nearSpecialSite
            ? 'HAIL SIGNAL'
            : 'DOCK / REFIT';
    const canInteract =
      (state.mode === 'rover' && Boolean(context.nearestSite)) ||
      (state.mode === 'orbit' && (context.nearRelay || context.nearArk || Boolean(context.nearSpecialSite)));
    this.el.btnDock.disabled = !canInteract;
    this.el.btnDock.classList.toggle('ready', canInteract);
    this.el.btnAudioLabel.textContent = state.audioEnabled ? 'AUDIO ON' : 'AUDIO OFF';

    // Toast notification (hide while dilemma card occupies center-top)
    if (state.toast && state.toast.ttl > 0 && !state.activeDilemma) {
      this.el.toast.classList.remove('hidden');
      this.el.toastBadge.textContent = state.toast.badge;
      this.el.toastTitle.textContent = state.toast.title;
      this.el.toastDetail.textContent = state.toast.detail;
    } else {
      this.el.toast.classList.add('hidden');
    }

    this.el.titleOverlay.classList.toggle('hidden', state.started);
    this.el.codexOverlay.classList.toggle('hidden', !state.codexOpen);

    if (state.ended) {
      this._renderOutcome(state, system);
    } else {
      this.el.outcomeOverlay.classList.add('hidden');
    }

    const sig = `${state.discoveries.length}:${[...state.upgrades].join(',')}:${[...state.artifacts].join(',')}`;
    if (sig !== this.lastLogSignature) {
      this.lastLogSignature = sig;
      this._renderDiscoveryList(state);
    }

    if (state.codexOpen) {
      this._renderCodex(state, system, context.nearRelay);
    }

    this._renderRadar(state, system);
    this._renderWorldLabels(state.mode === 'orbit' ? context.labels : []);
  }

  _renderDilemma(dilemma) {
    this.el.dilemmaCode.textContent = dilemma.signalCode;
    this.el.dilemmaSender.textContent = dilemma.sender;
    this.el.dilemmaTitle.textContent = dilemma.title;
    this.el.dilemmaPrompt.textContent = dilemma.prompt;
    this.el.dilemmaChoices.innerHTML = '';
    dilemma.choices.forEach((ch, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'dilemma-btn';
      btn.innerHTML = `
        <span class="dilemma-btn-left"><kbd>${idx + 1}</kbd><span>${ch.label}</span></span>
        <span class="dilemma-btn-tag">${ch.tag}</span>
      `;
      btn.addEventListener('click', () => this.handlers.onDilemmaChoice(idx));
      this.el.dilemmaChoices.appendChild(btn);
    });
  }

  _renderDiscoveryList(state) {
    this.el.discoveryList.innerHTML = '';
    const items = state.discoveries.slice(0, 5);
    if (items.length === 0) {
      const li = document.createElement('li');
      li.className = 'discovery-item';
      li.innerHTML =
        '<div class="discovery-item-name">Awaiting Telemetry</div><div class="discovery-item-desc">Pulse [SPACE] near worlds to log planets, relics, and distress signals.</div>';
      this.el.discoveryList.appendChild(li);
    } else {
      for (const item of items) {
        const li = document.createElement('li');
        li.className = `discovery-item kind-${item.kind || 'biome'}`;
        li.innerHTML = `
          <div class="discovery-item-top">
            <span class="discovery-item-name">${item.title}</span>
            <span class="discovery-pill">${(item.kind || 'LOG').toUpperCase()}</span>
          </div>
          <div class="discovery-item-desc">${item.worldName} · ${item.timestamp}</div>
          <div class="discovery-item-effect">${item.effect || item.desc}</div>
        `;
        this.el.discoveryList.appendChild(li);
      }
    }

    // Compact 8-Artifact glyph row right inside Discovery Log
    this.el.artifactMiniRow.innerHTML = '';
    for (const art of ARTIFACT_CATALOG) {
      const owned = state.artifacts.has(art.id);
      const span = document.createElement('span');
      span.className = `art-dot ${owned ? 'owned' : ''}`;
      span.title = owned ? `${art.name} (${art.perk})` : 'Undiscovered Precursor Artifact';
      span.textContent = art.glyph;
      if (owned) span.style.color = art.color;
      this.el.artifactMiniRow.appendChild(span);
    }

    this.el.activeUpgrades.innerHTML = '';
    for (const u of UPGRADE_CATALOG) {
      if (!state.upgrades.has(u.id)) continue;
      const chip = document.createElement('span');
      chip.className = 'upgrade-chip';
      chip.textContent = u.shortLabel;
      this.el.activeUpgrades.appendChild(chip);
    }
  }

  _renderCodex(state, system, nearRelay) {
    const chartedCount = system.worlds.filter((w) => w.scanned).length;
    this.el.codexPillWorlds.textContent = `WORLDS ${chartedCount}/${system.worlds.length}`;
    this.el.codexPillArtifacts.textContent = `RELICS ${state.artifacts.size}/${ARTIFACT_CATALOG.length}`;
    this.el.codexPillMedals.textContent = `MEDALS ${state.medals.size}/${MEDAL_CATALOG.length}`;
    this.el.codexResReadout.textContent = `${state.isotopes}u · ${state.credits.toLocaleString('en-US')}cr`;

    this.el.codexWorlds.innerHTML = '';
    for (const w of system.worlds) {
      const doneSites = w.surfaceSites.filter((s) => s.collected).length;
      const complete = w.scanned && doneSites === w.surfaceSites.length;
      const row = document.createElement('div');
      row.className = `codex-row ${complete ? 'done' : ''}`;
      row.innerHTML = `
        <div class="world-row-left">
          <span class="world-swatch" style="background:radial-gradient(circle at 30% 30%, ${w.palette.atmosphere}, ${w.palette.primary})"></span>
          <div>
            <div class="codex-row-title">${w.name} <span class="discovery-pill">${w.tier}</span></div>
            <div class="codex-row-sub">${w.biome}</div>
          </div>
        </div>
        <div class="codex-row-sub">${w.scanned ? 'CHARTED' : 'UNSCANNED'} · ${doneSites}/${w.surfaceSites.length}</div>
      `;
      this.el.codexWorlds.appendChild(row);
    }

    this.el.btnRefuel.disabled = !nearRelay;
    this.el.dockStatusNote.textContent = nearRelay
      ? 'ISV Solstice-9 docked at Cinder Relay — free refuel, repair, and 8-bay refit dock active.'
      : 'Return near Cinder Relay (Inner Orbit) to refuel and mount ship upgrades.';

    this.el.codexUpgrades.innerHTML = '';
    for (const u of UPGRADE_CATALOG) {
      const owned = state.upgrades.has(u.id);
      const affordable = state.isotopes >= u.costIsotopes && state.credits >= u.costCredits;
      const row = document.createElement('div');
      row.className = `codex-row ${owned ? 'done' : ''}`;
      row.innerHTML = `
        <div>
          <div class="codex-row-title">${u.name}</div>
          <div class="codex-row-sub">${u.effectText}</div>
        </div>
      `;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `buy-btn ${owned ? 'owned' : ''}`;
      btn.textContent = owned ? 'INSTALLED' : `${u.costIsotopes}u · ${u.costCredits}cr`;
      btn.disabled = owned || !affordable || !nearRelay;
      btn.addEventListener('click', () => this.handlers.onInstallUpgrade(u.id));
      row.appendChild(btn);
      this.el.codexUpgrades.appendChild(row);
    }

    // Precursor Artifact Vault (8)
    this.el.codexArtifacts.innerHTML = '';
    for (const art of ARTIFACT_CATALOG) {
      const owned = state.artifacts.has(art.id);
      const card = document.createElement('div');
      card.className = `artifact-card ${owned ? 'owned' : ''}`;
      card.innerHTML = `
        <div class="artifact-glyph" style="color:${owned ? art.color : '#4b617d'}">${art.glyph}</div>
        <div>
          <div class="artifact-name">${owned ? art.name : 'Unknown Relic'}</div>
          <div class="artifact-perk">${owned ? art.perk : 'Scan deep sectors'}</div>
        </div>
      `;
      this.el.codexArtifacts.appendChild(card);
    }

    // Survey Medals & Honors (10)
    this.el.codexMedals.innerHTML = '';
    for (const m of MEDAL_CATALOG) {
      const earned = state.medals.has(m.id);
      const card = document.createElement('div');
      card.className = `medal-card ${earned ? 'earned' : ''}`;
      card.innerHTML = `
        <div class="medal-icon">${m.icon}</div>
        <div>
          <div class="medal-title">${m.title}</div>
          <div class="medal-desc">${m.desc}</div>
        </div>
      `;
      this.el.codexMedals.appendChild(card);
    }
  }

  _renderRadar(state, system) {
    const ctx = this.radarCtx;
    const size = 216;
    const half = size / 2;
    ctx.clearRect(0, 0, size, size);

    if (state.mode === 'rover') {
      this.el.radarTitle.textContent = 'SURFACE RADAR';
      this.el.radarSpeed.textContent = `${Math.abs(state.rover.speed).toFixed(1)} m/s`;
      const world = getWorldById(system, state.rover.worldId);
      const scale = 1.65;

      ctx.strokeStyle = 'rgba(82, 240, 232, 0.24)';
      ctx.lineWidth = 1;
      for (const r of [28, 56, 86]) {
        ctx.beginPath();
        ctx.arc(half, half, r, 0, Math.PI * 2);
        ctx.stroke();
      }

      for (const site of world.surfaceSites) {
        const sx = half + (site.x - state.rover.x) * scale;
        const sy = half + (site.z - state.rover.z) * scale;
        ctx.fillStyle = site.collected ? '#4d6580' : site.kind === 'relic' ? '#f6be5c' : '#52f0e8';
        ctx.beginPath();
        ctx.arc(sx, sy, site.collected ? 3.5 : 5.4, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.save();
      ctx.translate(half, half);
      ctx.rotate(-state.rover.heading);
      ctx.fillStyle = '#52f0e8';
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.lineTo(5, 6);
      ctx.lineTo(-5, 6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      return;
    }

    // 12-World Orbital Star Chart
    this.el.radarTitle.textContent = 'ORBITAL CHART (12)';
    const speed = Math.hypot(state.ship.vx, state.ship.vz);
    this.el.radarSpeed.textContent = `${speed.toFixed(1)} km/s`;
    const scale = 98 / 382;

    for (const w of system.worlds) {
      ctx.strokeStyle =
        w.kind === 'ark'
          ? 'rgba(246, 190, 92, 0.36)'
          : w.kind === 'rift'
            ? 'rgba(205, 110, 255, 0.32)'
            : 'rgba(116, 168, 214, 0.18)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(half, half, w.orbitRadius * scale, 0, Math.PI * 2);
      ctx.stroke();
    }

    const sunGrad = ctx.createRadialGradient(half, half, 1, half, half, 11);
    sunGrad.addColorStop(0, '#fff7cc');
    sunGrad.addColorStop(0.5, '#ffae42');
    sunGrad.addColorStop(1, 'rgba(255, 110, 30, 0)');
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(half, half, 11, 0, Math.PI * 2);
    ctx.fill();

    // Plotted route line to locked world
    const target = getWorldById(system, state.targetWorldId);
    ctx.strokeStyle = 'rgba(246, 190, 92, 0.88)';
    ctx.setLineDash([4, 3]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(half + state.ship.x * scale, half + state.ship.z * scale);
    ctx.lineTo(half + target.x * scale, half + target.z * scale);
    ctx.stroke();
    ctx.setLineDash([]);

    // 12 Worlds & Sites
    for (const w of system.worlds) {
      const wx = half + w.x * scale;
      const wy = half + w.z * scale;
      ctx.fillStyle =
        w.kind === 'ark' || w.kind === 'rift'
          ? '#ff66c4'
          : w.kind === 'biolum'
            ? '#4ef59d'
            : w.scanned
              ? '#f6be5c'
              : '#6c8bb0';
      ctx.beginPath();
      ctx.arc(wx, wy, w.kind === 'gas' || w.kind === 'ark' ? 4.4 : 3.2, 0, Math.PI * 2);
      ctx.fill();

      if (w.id === state.targetWorldId) {
        ctx.strokeStyle = '#ffe599';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(wx, wy, 7.2, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Corsair Raider Drones on Orbital Chart (red triangles)
    for (const drone of system.drones) {
      const dx = half + drone.x * scale;
      const dy = half + drone.z * scale;
      ctx.fillStyle = drone.stunTimer > 0 ? '#52f0e8' : '#ff4769';
      ctx.beginPath();
      ctx.moveTo(dx, dy - 4);
      ctx.lineTo(dx + 3.5, dy + 3);
      ctx.lineTo(dx - 3.5, dy + 3);
      ctx.closePath();
      ctx.fill();
    }

    // Ship heading marker
    const sx = half + state.ship.x * scale;
    const sy = half + state.ship.z * scale;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-state.ship.heading);
    ctx.fillStyle = '#52f0e8';
    ctx.beginPath();
    ctx.moveTo(0, -6.5);
    ctx.lineTo(4.5, 5.5);
    ctx.lineTo(-4.5, 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  _renderWorldLabels(labels) {
    this.el.worldLabels.innerHTML = '';
    for (const lbl of labels) {
      const tag = document.createElement('div');
      tag.className = `world-tag ${lbl.scanned ? 'scanned' : ''} ${lbl.locked ? 'locked' : ''}`;
      tag.style.left = `${lbl.x.toFixed(1)}px`;
      tag.style.top = `${lbl.y.toFixed(1)}px`;
      tag.innerHTML = `${lbl.name}<small>${lbl.tier} · ${lbl.dist} AU</small>`;
      this.el.worldLabels.appendChild(tag);
    }
  }

  _renderOutcome(state, system) {
    this.el.outcomeOverlay.classList.remove('hidden');
    const win = state.outcome === 'victory';
    this.el.outcomeEyebrow.textContent = win ? 'EXPEDITION TRIUMPH' : 'EXPEDITION TERMINATED';
    this.el.outcomeTitle.textContent = win
      ? 'THE PERIHELION ARK UNLOCKED'
      : state.outcome === 'flare'
        ? 'PERIHELION FLARE SWEPT SECTOR'
        : state.outcome === 'hull'
          ? 'HULL BREACH IN HELIOS-V'
          : 'PROPELLANT EXHAUSTED';
    this.el.outcomeSummary.textContent = win
      ? 'ISV Solstice-9 harmonized the outer relic ring and transmitted the complete 12-world Helios-V Atlas before the flare struck.'
      : 'Your telemetry black box was recovered by Cinder Relay. Plan tighter fuel arcs, EMP-jam raiders, and refit earlier on your next voyage.';
    const chartedWorlds = system.worlds.filter((w) => w.scanned).length;
    this.el.outcomeStats.innerHTML = `
      <div class="outcome-box"><strong>${state.credits.toLocaleString('en-US')}</strong><span>Survey Credits</span></div>
      <div class="outcome-box"><strong>${chartedWorlds} / 12</strong><span>Worlds Charted</span></div>
      <div class="outcome-box"><strong>${state.artifacts.size} / 8</strong><span>Artifacts Recovered</span></div>
      <div class="outcome-box"><strong>${state.medals.size} / 10</strong><span>Survey Medals</span></div>
    `;
  }
}
