import { Atmosphere } from '../effects/Atmosphere.js';
import { LevelSelectView } from '../ui/levelSelect.js';

const MENU_PANEL = {
  X: 72,
  Y: 256,
  W: 360,
  ITEM_H: 48,
  GAP: 8,
};

const MODAL_RECT = {
  X: 472,
  Y: 168,
  W: 736,
  H: 486,
};

/**
 * Cinematic Main Menu Scene for MAGMA TACHOMETER.
 * Features the 7 required menu options, polished bronze UI, restrained atmosphere,
 * keyboard & mouse focus, and working sub-screens.
 */
export class TitleScene {
  constructor() {
    this.atmosphere = null;
    this.levelSelectView = new LevelSelectView();
    this.activeView = 'main'; // 'main' | 'level_select' | 'how_to_play' | 'settings' | 'credits' | 'quit'
    this.mainFocusIndex = 0;
    this.subFocusIndex = 0;
    this.transitionAlpha = 1;
    this.toastMessage = '';
    this.toastTimer = 0;
    this.lastHoveredId = null;
  }

  onEnter(_params, context) {
    if (!this.atmosphere) {
      const { LOGICAL_WIDTH, LOGICAL_HEIGHT } = context.config.DISPLAY;
      this.atmosphere = new Atmosphere(LOGICAL_WIDTH, LOGICAL_HEIGHT);
    }
    context.audio?.stopAmbience();
    this.activeView = 'main';
    this.mainFocusIndex = 0;
    this.subFocusIndex = 0;
    this.transitionAlpha = 0;
    this.toastMessage = '';
    this.toastTimer = 0;
  }

  update(dt, context) {
    this.transitionAlpha = Math.min(1, this.transitionAlpha + dt * 4.5);

    if (this.toastTimer > 0) {
      this.toastTimer = Math.max(0, this.toastTimer - dt);
      if (this.toastTimer === 0) {
        this.toastMessage = '';
      }
    }

    const mode = context.settings?.atmosphere || 'full';
    this.atmosphere.update(dt, mode);

    if (this.activeView === 'main') {
      this._updateMainMenu(context);
    } else {
      this._updateSubView(context);
    }
  }

  _updateMainMenu(context) {
    const { input, config, audio } = context;
    const options = config.MENU.OPTIONS;

    if (input.wasKeyPressed('ArrowUp') || input.wasKeyPressed('KeyW')) {
      this.mainFocusIndex = (this.mainFocusIndex - 1 + options.length) % options.length;
      audio.playHover();
    } else if (input.wasKeyPressed('ArrowDown') || input.wasKeyPressed('KeyS')) {
      this.mainFocusIndex = (this.mainFocusIndex + 1) % options.length;
      audio.playHover();
    }

    // Mouse hover & click on 7 menu items
    const px = input.pointer.x;
    const py = input.pointer.y;
    for (let i = 0; i < options.length; i += 1) {
      const rect = this._getMainOptionRect(i);
      if (this._pointInRect(px, py, rect)) {
        if (this.mainFocusIndex !== i) {
          this.mainFocusIndex = i;
          audio.playHover();
        }
        if (input.pointer.pressed) {
          this._activateMainOption(options[i].id, context);
          return;
        }
      }
    }

    if (input.wasKeyPressed('Enter') || input.wasKeyPressed('Space')) {
      this._activateMainOption(options[this.mainFocusIndex].id, context);
    }
  }

  _activateMainOption(optionId, context) {
    const { audio, sceneManager, progression } = context;
    audio.playSelect();

    switch (optionId) {
      case 'new_game':
        progression?.markLevelStarted(1);
        sceneManager.switchTo('level', { levelIndex: 0, saveProgress: true });
        break;
      case 'continue': {
        const contIdx = progression ? progression.getContinueLevelIndex() : null;
        if (contIdx !== null) {
          sceneManager.switchTo('level', { levelIndex: contIdx, saveProgress: true });
        } else {
          this._showToast('No saved progress found. Start a New Game to begin.');
        }
        break;
      }
      case 'level_select':
        this._openSubView('level_select', 0);
        break;
      case 'how_to_play':
        this._openSubView('how_to_play', 0);
        break;
      case 'settings':
        this._openSubView('settings', 0);
        break;
      case 'credits':
        this._openSubView('credits', 0);
        break;
      case 'quit':
        this._openSubView('quit', 0);
        break;
      default:
        break;
    }
  }

  _openSubView(viewName, initialIndex = 0) {
    this.activeView = viewName;
    this.subFocusIndex = initialIndex;
    this.transitionAlpha = 0;
  }

  _closeSubView(context) {
    context.audio.playBack();
    this.activeView = 'main';
    this.transitionAlpha = 0;
  }

  _updateSubView(context) {
    const { input, config, audio, sceneManager } = context;

    if (input.wasKeyPressed('Escape') || input.wasKeyPressed('Backspace')) {
      this._closeSubView(context);
      return;
    }

    const backRect = this._getModalBackRect();
    const px = input.pointer.x;
    const py = input.pointer.y;

    if (input.pointer.pressed && this._pointInRect(px, py, backRect)) {
      this._closeSubView(context);
      return;
    }

    if (this.activeView === 'level_select') {
      const levels = config.LEVELS;
      const totalItems = levels.length + 1; // 5 levels + Back button

      if (input.wasKeyPressed('ArrowUp') || input.wasKeyPressed('KeyW')) {
        this.subFocusIndex = (this.subFocusIndex - 1 + totalItems) % totalItems;
        audio.playHover();
      } else if (input.wasKeyPressed('ArrowDown') || input.wasKeyPressed('KeyS')) {
        this.subFocusIndex = (this.subFocusIndex + 1) % totalItems;
        audio.playHover();
      }

      for (let i = 0; i < levels.length; i += 1) {
        const cardRect = this._getLevelCardRect(i);
        if (this._pointInRect(px, py, cardRect)) {
          if (this.subFocusIndex !== i) {
            this.subFocusIndex = i;
            audio.playHover();
          }
          if (input.pointer.pressed) {
            const levelId = levels[i].id;
            const unlocked = context.progression ? context.progression.isLevelUnlocked(levelId) : levelId === 1;
            if (!unlocked) {
              audio.playBack();
              this._showToast(`Level ${levelId} is locked. Complete Level ${levelId - 1} to unlock!`);
              return;
            }
            audio.playSelect();
            context.progression?.markLevelStarted(levelId);
            sceneManager.switchTo('level', { levelIndex: i, saveProgress: true });
            return;
          }
        }
      }

      if (this._pointInRect(px, py, backRect)) {
        this.subFocusIndex = levels.length;
      }

      if (input.wasKeyPressed('Enter') || input.wasKeyPressed('Space')) {
        if (this.subFocusIndex < levels.length) {
          const levelId = levels[this.subFocusIndex].id;
          const unlocked = context.progression ? context.progression.isLevelUnlocked(levelId) : levelId === 1;
          if (!unlocked) {
            audio.playBack();
            this._showToast(`Level ${levelId} is locked. Complete Level ${levelId - 1} to unlock!`);
            return;
          }
          audio.playSelect();
          context.progression?.markLevelStarted(levelId);
          sceneManager.switchTo('level', { levelIndex: this.subFocusIndex, saveProgress: true });
        } else {
          this._closeSubView(context);
        }
      }
    } else if (this.activeView === 'settings') {
      this._updateSettingsView(context, backRect);
    } else {
      // How to Play, Credits, Quit: Enter/Space on Back button closes modal
      if (input.wasKeyPressed('Enter') || input.wasKeyPressed('Space')) {
        this._closeSubView(context);
      }
    }
  }

  _updateSettingsView(context, backRect) {
    const { input, audio, settings, storage } = context;
    const rowCount = 8; // Master, Music, SFX, Mute, Atmosphere, Fullscreen, Telemetry, Back

    if (input.wasKeyPressed('ArrowUp') || input.wasKeyPressed('KeyW')) {
      this.subFocusIndex = (this.subFocusIndex - 1 + rowCount) % rowCount;
      audio.playHover();
    } else if (input.wasKeyPressed('ArrowDown') || input.wasKeyPressed('KeyS')) {
      this.subFocusIndex = (this.subFocusIndex + 1) % rowCount;
      audio.playHover();
    }

    const px = input.pointer.x;
    const py = input.pointer.y;
    for (let i = 0; i < 7; i += 1) {
      const rowRect = this._getSettingsRowRect(i);
      if (this._pointInRect(px, py, rowRect)) {
        if (this.subFocusIndex !== i) {
          this.subFocusIndex = i;
          audio.playHover();
        }
        if (input.pointer.pressed) {
          if (i <= 2) {
            const barX = rowRect.x + 330;
            const barW = 240;
            if (px >= barX && px <= barX + barW) {
              const val = Math.round(((px - barX) / barW) * 10) / 10;
              if (i === 0) settings.masterVolume = val;
              if (i === 1) settings.musicVolume = val;
              if (i === 2) settings.sfxVolume = val;
              audio.applySettings(settings);
              storage.saveSettings(settings);
              audio.playSelect();
              return;
            }
          }
          this._adjustSetting(this.subFocusIndex, 1, context);
          return;
        }
      }
    }

    if (this._pointInRect(px, py, backRect)) {
      this.subFocusIndex = 7;
    }

    if (input.wasKeyPressed('ArrowLeft') || input.wasKeyPressed('KeyA')) {
      this._adjustSetting(this.subFocusIndex, -1, context);
    } else if (input.wasKeyPressed('ArrowRight') || input.wasKeyPressed('KeyD')) {
      this._adjustSetting(this.subFocusIndex, 1, context);
    } else if (input.wasKeyPressed('Enter') || input.wasKeyPressed('Space')) {
      if (this.subFocusIndex === 7) {
        this._closeSubView(context);
      } else {
        this._adjustSetting(this.subFocusIndex, 1, context);
      }
    }
  }

  _adjustSetting(index, dir, context) {
    const { settings, audio, storage } = context;

    if (index === 0) {
      settings.masterVolume = Math.max(0, Math.min(1, Math.round((settings.masterVolume + dir * 0.1) * 10) / 10));
      audio.applySettings(settings);
      storage.saveSettings(settings);
      audio.playSelect();
    } else if (index === 1) {
      settings.musicVolume = Math.max(0, Math.min(1, Math.round((settings.musicVolume + dir * 0.1) * 10) / 10));
      audio.applySettings(settings);
      storage.saveSettings(settings);
      audio.playSelect();
    } else if (index === 2) {
      settings.sfxVolume = Math.max(0, Math.min(1, Math.round((settings.sfxVolume + dir * 0.1) * 10) / 10));
      audio.applySettings(settings);
      storage.saveSettings(settings);
      audio.playSelect();
    } else if (index === 3) {
      settings.muted = !settings.muted;
      audio.applySettings(settings);
      storage.saveSettings(settings);
      audio.playSelect();
    } else if (index === 4) {
      const modes = ['full', 'reduced', 'off'];
      const cur = modes.indexOf(settings.atmosphere);
      settings.atmosphere = modes[(cur + dir + modes.length) % modes.length];
      storage.saveSettings(settings);
      audio.playSelect();
    } else if (index === 5) {
      audio.playSelect();
      this._toggleFullscreen(context);
    } else if (index === 6) {
      settings.showTelemetry = !settings.showTelemetry;
      storage.saveSettings(settings);
      audio.playSelect();
    }
  }

  _toggleFullscreen(context) {
    try {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {
          this._showToast('Fullscreen request blocked by browser.');
        });
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    } catch {
      context.errorReporter.reportError('Fullscreen toggle is unavailable in this browser.', 'Settings');
    }
  }

  _showToast(message) {
    this.toastMessage = message;
    this.toastTimer = 3.5;
  }

  render(ctx, context) {
    const { config, assetLoader, engine, settings } = context;
    const { LOGICAL_WIDTH, LOGICAL_HEIGHT } = config.DISPLAY;

    ctx.save();

    // 1. Background: User-approved Level 1 Infernal Kingdom image if assigned & loaded
    const bgKey = config.MENU.BACKGROUND_ASSET_KEY;
    const bgImage = config.MENU.BACKGROUND_ASSIGNED ? assetLoader.getImage(bgKey) : null;

    if (bgImage) {
      ctx.drawImage(bgImage, 0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    } else {
      const fallbackBg = ctx.createLinearGradient(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
      fallbackBg.addColorStop(0, '#140b08');
      fallbackBg.addColorStop(0.55, '#1d100b');
      fallbackBg.addColorStop(1, '#0c0605');
      ctx.fillStyle = fallbackBg;
      ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    }

    // 2. Restrained atmospheric effects (embers, smoke, vignette)
    this.atmosphere.render(ctx, settings?.atmosphere || 'full');

    // Subtle left-side scrim so bronze menu typography stays crisp without hiding center art
    const leftScrim = ctx.createLinearGradient(0, 0, 520, 0);
    leftScrim.addColorStop(0, 'rgba(10, 5, 4, 0.78)');
    leftScrim.addColorStop(0.75, 'rgba(10, 5, 4, 0.42)');
    leftScrim.addColorStop(1, 'rgba(10, 5, 4, 0)');
    ctx.fillStyle = leftScrim;
    ctx.fillRect(0, 0, 520, LOGICAL_HEIGHT);

    // 3. Title & Subtitle Lockup
    this._renderTitleHeader(ctx, config);

    // 4. Seven Main Menu Options
    this._renderMainMenuOptions(ctx, context);

    // 5. Active Sub-View Modal (Level Select, How to Play, Settings, Credits, Quit)
    if (this.activeView !== 'main') {
      this._renderSubViewModal(ctx, context);
    }

    // 6. Toast notification (e.g. Continue with no save)
    if (this.toastMessage) {
      this._renderToast(ctx, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    }

    // 7. Optional telemetry or missing background badge
    this._renderFooterBadges(ctx, context, bgImage);

    ctx.restore();
  }

  _renderTitleHeader(ctx, config) {
    ctx.save();
    ctx.textAlign = 'left';

    // Bronze ornamental line
    const lineGrad = ctx.createLinearGradient(72, 0, 432, 0);
    lineGrad.addColorStop(0, '#e5a864');
    lineGrad.addColorStop(0.6, '#9c6334');
    lineGrad.addColorStop(1, 'rgba(156, 99, 52, 0)');
    ctx.fillStyle = lineGrad;
    ctx.fillRect(72, 86, 360, 2);

    // Official Title
    ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 3;

    const titleGrad = ctx.createLinearGradient(0, 102, 0, 158);
    titleGrad.addColorStop(0, '#fff2dc');
    titleGrad.addColorStop(0.55, '#e8b06e');
    titleGrad.addColorStop(1, '#b56e35');
    ctx.fillStyle = titleGrad;
    ctx.font = '800 46px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(config.GAME_TITLE, 72, 150);

    // Official Subtitle
    ctx.shadowBlur = 8;
    ctx.fillStyle = '#d9a473';
    ctx.font = '600 15px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(config.GAME_SUBTITLE, 74, 184);

    // Lower bronze accent rule
    ctx.shadowBlur = 0;
    ctx.fillStyle = lineGrad;
    ctx.fillRect(72, 206, 360, 1);

    ctx.restore();
  }

  _renderMainMenuOptions(ctx, context) {
    const options = context.config.MENU.OPTIONS;
    const isMainActive = this.activeView === 'main';

    options.forEach((opt, idx) => {
      const rect = this._getMainOptionRect(idx);
      const focused = isMainActive && idx === this.mainFocusIndex;

      this._drawBronzeButton(ctx, rect, opt.label, focused, !isMainActive);
    });

    // Subtle control hint under menu
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(218, 178, 142, 0.72)';
    ctx.font = '500 12px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('W/S or Arrows: Navigate  •  Enter/Click: Select  •  Esc: Back', 72, 668);
  }

  _drawBronzeButton(ctx, rect, label, focused, dimmed = false) {
    ctx.save();
    if (dimmed) {
      ctx.globalAlpha = 0.55;
    }

    const bgGrad = ctx.createLinearGradient(rect.x, rect.y, rect.x + rect.w, rect.y);
    if (focused) {
      bgGrad.addColorStop(0, 'rgba(156, 88, 38, 0.92)');
      bgGrad.addColorStop(0.65, 'rgba(92, 48, 22, 0.85)');
      bgGrad.addColorStop(1, 'rgba(34, 18, 12, 0.72)');
    } else {
      bgGrad.addColorStop(0, 'rgba(34, 20, 14, 0.84)');
      bgGrad.addColorStop(1, 'rgba(20, 12, 9, 0.70)');
    }

    ctx.fillStyle = bgGrad;
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);

    // Polished bronze border
    ctx.strokeStyle = focused ? '#f0b66d' : 'rgba(186, 124, 68, 0.42)';
    ctx.lineWidth = focused ? 2 : 1;
    ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);

    // Left bronze rivet / indicator
    ctx.fillStyle = focused ? '#ffbe73' : 'rgba(186, 124, 68, 0.5)';
    ctx.fillRect(rect.x + 8, rect.y + 12, 4, rect.h - 24);

    // Label
    ctx.textAlign = 'left';
    ctx.fillStyle = focused ? '#fff6e8' : '#d8bfa6';
    ctx.font = focused ? '700 18px "Segoe UI", system-ui, sans-serif' : '600 17px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(label, rect.x + 26, rect.y + 30);

    if (focused) {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#ffbe73';
      ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('›', rect.x + rect.w - 16, rect.y + 30);
    }

    ctx.restore();
  }

  _renderSubViewModal(ctx, context) {
    ctx.save();
    ctx.globalAlpha = Math.max(0.1, this.transitionAlpha);

    const { X, Y, W, H } = MODAL_RECT;

    // Bronze-framed obsidian panel
    ctx.fillStyle = 'rgba(16, 10, 8, 0.93)';
    ctx.fillRect(X, Y, W, H);
    ctx.strokeStyle = '#c88749';
    ctx.lineWidth = 2;
    ctx.strokeRect(X, Y, W, H);

    // Inner hairline trim
    ctx.strokeStyle = 'rgba(240, 182, 109, 0.25)';
    ctx.lineWidth = 1;
    ctx.strokeRect(X + 6, Y + 6, W - 12, H - 12);

    if (this.activeView === 'level_select') {
      this._renderLevelSelectModal(ctx, context);
    } else if (this.activeView === 'how_to_play') {
      this._renderHowToPlayModal(ctx);
    } else if (this.activeView === 'settings') {
      this._renderSettingsModal(ctx, context);
    } else if (this.activeView === 'credits') {
      this._renderCreditsModal(ctx, context);
    } else if (this.activeView === 'quit') {
      this._renderQuitModal(ctx);
    }

    // Back / Return button
    const backRect = this._getModalBackRect();
    const backFocused =
      (this.activeView === 'level_select' && this.subFocusIndex === context.config.LEVELS.length) ||
      (this.activeView === 'settings' && this.subFocusIndex === 7) ||
      ['how_to_play', 'credits', 'quit'].includes(this.activeView) ||
      this._pointInRect(context.input.pointer.x, context.input.pointer.y, backRect);

    const backLabel = this.activeView === 'quit' ? 'Return to Main Menu' : 'Back to Menu (Esc)';
    this._drawBronzeButton(ctx, backRect, backLabel, backFocused, false);

    ctx.restore();
  }

  _renderModalTitle(ctx, title, subtitle) {
    const { X, Y } = MODAL_RECT;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f0b66d';
    ctx.font = '700 24px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(title, X + 32, Y + 48);

    ctx.fillStyle = '#bfa188';
    ctx.font = '400 14px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(subtitle, X + 32, Y + 72);

    ctx.fillStyle = 'rgba(200, 135, 73, 0.4)';
    ctx.fillRect(X + 32, Y + 86, MODAL_RECT.W - 64, 1);
  }

  _renderLevelSelectModal(ctx, context) {
    this._renderModalTitle(
      ctx,
      'LEVEL SELECT',
      'Select an unlocked station to play (5 levels total).'
    );

    this.levelSelectView.render(ctx, MODAL_RECT, {
      levels: context.config.LEVELS,
      progressionManager: context.progression,
      assetLoader: context.assetLoader,
      focusIndex: this.subFocusIndex,
    });
  }

  _renderHowToPlayModal(ctx) {
    this._renderModalTitle(
      ctx,
      'HOW TO PLAY',
      'Core mechanics of the MAGMA TACHOMETER foundry.'
    );

    const { X, Y } = MODAL_RECT;
    const sections = [
      ['Station-Based Movement', 'Navigate between fixed mechanical stations across each 2D foundry floor.'],
      ['Interactive Controls', 'Engage levers, valves, and governors to balance thermal flow.'],
      ['Coupled Flywheel RPM', 'Keep linked flywheels within safe operating RPM—avoid stalls and overspeed.'],
      ['Basalt Vent Lifecycle', 'Monitor vents as they charge, erupt, and cool before routing power.'],
      ['3-Second Shadow Hazard', 'Watch for 3.0s delayed shadow telegraphs and clear danger zones in time.'],
    ];

    sections.forEach(([heading, body], idx) => {
      const rowY = Y + 118 + idx * 58;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#f0b66d';
      ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(heading, X + 32, rowY);

      ctx.fillStyle = '#e6d2c0';
      ctx.font = '400 14px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(body, X + 32, rowY + 21);
    });
  }

  _renderSettingsModal(ctx, context) {
    this._renderModalTitle(
      ctx,
      'SETTINGS',
      'Audio & display preferences (saved automatically).'
    );

    const { settings } = context;
    const rows = [
      { label: 'Master Volume', value: `${Math.round(settings.masterVolume * 100)}%`, isBar: true, ratio: settings.masterVolume },
      { label: 'Music / Ambience Volume', value: `${Math.round((settings.musicVolume ?? 0.6) * 100)}%`, isBar: true, ratio: settings.musicVolume ?? 0.6 },
      { label: 'Sound Effects Volume', value: `${Math.round((settings.sfxVolume ?? 0.8) * 100)}%`, isBar: true, ratio: settings.sfxVolume ?? 0.8 },
      { label: 'Audio Mute', value: settings.muted ? 'MUTED' : 'ACTIVE' },
      { label: 'Atmospheric Effects', value: settings.atmosphere.toUpperCase() },
      { label: 'Display Fullscreen', value: document.fullscreenElement ? 'ON' : 'OFF (Click / Enter)' },
      { label: 'Telemetry Overlay', value: settings.showTelemetry ? 'ON' : 'OFF' },
    ];

    rows.forEach((row, idx) => {
      const rect = this._getSettingsRowRect(idx);
      const focused = this.subFocusIndex === idx;

      ctx.fillStyle = focused ? 'rgba(138, 76, 34, 0.45)' : 'rgba(30, 18, 13, 0.78)';
      ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
      ctx.strokeStyle = focused ? '#f0b66d' : 'rgba(186, 124, 68, 0.32)';
      ctx.lineWidth = focused ? 2 : 1;
      ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#fff2e2';
      ctx.font = '600 15px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(row.label, rect.x + 18, rect.y + 30);

      if (row.isBar) {
        const barX = rect.x + 330;
        const barY = rect.y + 18;
        const barW = 240;
        const barH = 12;

        ctx.fillStyle = '#2b1a13';
        ctx.fillRect(barX, barY, barW, barH);
        ctx.fillStyle = settings.muted ? '#7a5a49' : '#f0b66d';
        ctx.fillRect(barX, barY, Math.round(barW * (row.ratio ?? settings.masterVolume)), barH);
        ctx.strokeStyle = 'rgba(240, 182, 109, 0.5)';
        ctx.strokeRect(barX, barY, barW, barH);

        ctx.textAlign = 'right';
        ctx.fillStyle = '#f0b66d';
        ctx.font = '600 14px Consolas, "Courier New", monospace';
        ctx.fillText(row.value, rect.x + rect.w - 18, rect.y + 30);
      } else {
        ctx.textAlign = 'right';
        ctx.fillStyle = '#f0b66d';
        ctx.font = '600 14px Consolas, "Courier New", monospace';
        ctx.fillText(`< ${row.value} >`, rect.x + rect.w - 18, rect.y + 30);
      }
    });
  }

  _renderCreditsModal(ctx, context) {
    this._renderModalTitle(
      ctx,
      'CREDITS',
      `MAGMA TACHOMETER • Version ${context.config.VERSION}`
    );

    const { X, Y } = MODAL_RECT;
    const lines = [
      ['Title & Concept', 'MAGMA TACHOMETER — Govern the Fire. Master the Machine.'],
      ['Architecture & Engine', '2D HTML5 Canvas • Isometric 2.5D Presentation Layer'],
      ['Level Artwork', 'User-Supplied Approved Level Background Illustrations (Levels 1–5)'],
      ['UI & Atmosphere', 'Polished Bronze Foundry Interface & Web Audio Feedback'],
    ];

    lines.forEach(([role, detail], idx) => {
      const rowY = Y + 132 + idx * 66;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#f0b66d';
      ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(role, X + 32, rowY);

      ctx.fillStyle = '#e6d2c0';
      ctx.font = '400 14px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(detail, X + 32, rowY + 22);
    });
  }

  _renderQuitModal(ctx) {
    this._renderModalTitle(
      ctx,
      'EXIT GAME',
      'Browser session notice.'
    );

    const { X, Y } = MODAL_RECT;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fff2e2';
    ctx.font = '600 18px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('Thank you for visiting MAGMA TACHOMETER.', X + 32, Y + 152);

    ctx.fillStyle = '#d8bfa6';
    ctx.font = '400 15px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(
      'Browsers prevent web pages from closing their own tab programmatically.',
      X + 32,
      Y + 190
    );
    ctx.fillText(
      'You may safely close this browser tab to exit, or return to the Main Menu below.',
      X + 32,
      Y + 216
    );
  }

  _renderToast(ctx, logicalWidth, logicalHeight) {
    ctx.save();
    const w = 540;
    const h = 44;
    const x = (logicalWidth - w) / 2;
    const y = logicalHeight - 70;

    ctx.fillStyle = 'rgba(24, 13, 10, 0.94)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#f0b66d';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, w, h);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe5c4';
    ctx.font = '600 14px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(this.toastMessage, logicalWidth / 2, y + 27);
    ctx.restore();
  }

  _renderFooterBadges(ctx, context, bgImage) {
    const { LOGICAL_WIDTH, LOGICAL_HEIGHT } = context.config.DISPLAY;
    const { engine, settings, config } = context;

    ctx.save();
    ctx.textAlign = 'right';
    ctx.font = '500 12px Consolas, "Courier New", monospace';

    if (settings.showTelemetry) {
      ctx.fillStyle = 'rgba(220, 235, 200, 0.85)';
      ctx.fillText(
        `${LOGICAL_WIDTH}x${LOGICAL_HEIGHT} | Scale ${engine.metrics.displayScale.toFixed(2)}x | ${engine.metrics.fps} FPS`,
        LOGICAL_WIDTH - 24,
        28
      );
    }

    if (!bgImage) {
      const bgPath = config.ASSETS.IMAGES[config.MENU.BACKGROUND_ASSET_KEY];
      ctx.fillStyle = 'rgba(255, 165, 130, 0.8)';
      ctx.fillText(`Menu Background Missing: ${bgPath}`, LOGICAL_WIDTH - 24, LOGICAL_HEIGHT - 18);
    }
    ctx.restore();
  }

  _getMainOptionRect(index) {
    return {
      x: MENU_PANEL.X,
      y: MENU_PANEL.Y + index * (MENU_PANEL.ITEM_H + MENU_PANEL.GAP),
      w: MENU_PANEL.W,
      h: MENU_PANEL.ITEM_H,
    };
  }

  _getLevelCardRect(index) {
    return this.levelSelectView.getCardRect(MODAL_RECT, index);
  }

  _getSettingsRowRect(index) {
    return {
      x: MODAL_RECT.X + 32,
      y: MODAL_RECT.Y + 100 + index * 42,
      w: MODAL_RECT.W - 64,
      h: 38,
    };
  }

  _getModalBackRect() {
    return {
      x: MODAL_RECT.X + 32,
      y: MODAL_RECT.Y + MODAL_RECT.H - 72,
      w: 260,
      h: 44,
    };
  }

  _pointInRect(px, py, rect) {
    return px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h;
  }
}
