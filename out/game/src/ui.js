// Verdant Descent - UI: HUD, title screen, pause, win/lose screens
import { MODE, UI_COLORS, ROOT_TYPES, ROOT_TYPE_NAMES, BLOCK_PROPS, HEART_STONE_COUNT, MAX_WATER, MAX_NUTRIENTS } from './config.js';

export function createUI() {
  const container = document.createElement('div');
  container.id = 'ui-root';
  container.style.cssText = `
    position: fixed; inset: 0; pointer-events: none; font-family: 'Georgia', serif;
    color: ${UI_COLORS.text}; user-select: none;
  `;
  document.body.appendChild(container);
  
  let currentMode = MODE.TITLE;
  let resources = { water: 100, nutrients: 80 };
  let selectedRoot = 0;
  let connectedHearts = 0;
  let gameTime = 0;
  let bestTime = 0;
  let message = '';
  let showTargetInfo = null;
  
  const style = document.createElement('style');
  style.textContent = `
    .ui-panel { 
      background: ${UI_COLORS.bg}; border: 2px solid ${UI_COLORS.border}; 
      border-radius: 8px; padding: 16px; backdrop-filter: blur(4px);
    }
    .ui-title { font-size: 2.5rem; font-weight: bold; text-align: center; margin-bottom: 0.5rem; color: ${UI_COLORS.accent}; text-shadow: 0 0 10px ${UI_COLORS.accent}; }
    .ui-subtitle { font-size: 1.1rem; text-align: center; margin-bottom: 2rem; opacity: 0.8; }
    .ui-button { 
      background: ${UI_COLORS.border}; border: none; color: ${UI_COLORS.text}; 
      padding: 12px 24px; font-size: 1.1rem; border-radius: 4px; cursor: pointer;
      margin: 8px; transition: all 0.2s;
    }
    .ui-button:hover { background: ${UI_COLORS.accent}; color: #0a100a; transform: scale(1.02); }
    .ui-button:disabled { opacity: 0.4; cursor: not-allowed; transform: none; }
    .resource-bar { height: 20px; background: rgba(0,0,0,0.5); border-radius: 10px; overflow: hidden; margin: 8px 0; border: 1px solid ${UI_COLORS.border}; }
    .resource-fill { height: 100%; transition: width 0.3s; }
    .water-fill { background: linear-gradient(90deg, ${UI_COLORS.water}, #66ccff); }
    .nutrient-fill { background: linear-gradient(90deg, ${UI_COLORS.nutrient}, #e0c0ff); }
    .health-fill { background: linear-gradient(90deg, ${UI_COLORS.health}, #ffaaaa); }
    .root-selector { display: flex; gap: 8px; flex-wrap: wrap; justify-content: center; margin: 12px 0; }
    .root-option { 
      padding: 8px 16px; border: 2px solid ${UI_COLORS.border}; border-radius: 20px; 
      cursor: pointer; transition: all 0.2s; min-width: 100px;
    }
    .root-option.selected { border-color: ${UI_COLORS.accent}; box-shadow: 0 0 10px ${UI_COLORS.accent}; }
    .root-option.disabled { opacity: 0.4; cursor: not-allowed; }
    .target-info { position: fixed; bottom: 120px; left: 50%; transform: translateX(-50%); background: ${UI_COLORS.bg}; border: 2px solid ${UI_COLORS.accent}; padding: 8px 16px; border-radius: 20px; font-size: 0.9rem; }
    .stats-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; margin-top: 16px; }
    .stat-item { text-align: center; }
    .stat-value { font-size: 1.5rem; font-weight: bold; color: ${UI_COLORS.accent}; }
    .stat-label { font-size: 0.8rem; opacity: 0.7; }
    .message-toast { position: fixed; top: 100px; left: 50%; transform: translateX(-50%); background: ${UI_COLORS.bg}; border: 2px solid ${UI_COLORS.warning}; padding: 12px 24px; border-radius: 8px; font-size: 1.1rem; animation: slideDown 0.3s ease; }
    @keyframes slideDown { from { opacity: 0; transform: translateX(-50%) translateY(-20px); } to { opacity: 1; transform: translateX(-50%) translateY(0); } }
  `;
  document.head.appendChild(style);
  
  function setMode(mode) {
    currentMode = mode;
    render();
  }
  
  function updateResources(water, nutrients) {
    resources.water = Math.max(0, Math.min(MAX_WATER, water));
    resources.nutrients = Math.max(0, Math.min(MAX_NUTRIENTS, nutrients));
    if (currentMode === MODE.PLAY) renderHUD();
  }
  
  function updateSelectedRoot(index) {
    selectedRoot = index;
    if (currentMode === MODE.PLAY) renderHUD();
  }
  
  function updateHearts(connected, total) {
    connectedHearts = connected;
    if (currentMode === MODE.PLAY) renderHUD();
  }
  
  function updateTime(time) {
    gameTime = time;
    if (currentMode === MODE.PLAY) renderHUD();
  }
  
  function updateBestTime(time) {
    bestTime = time;
  }
  
  function showMessage(text, duration = 3000) {
    message = text;
    render();
    setTimeout(() => {
      if (message === text) {
        message = '';
        render();
      }
    }, duration);
  }
  
  function showTargetInfoBlock(blockId, canPlace, reason) {
    showTargetInfo = { blockId, canPlace, reason };
    renderHUD();
  }
  
  function hideTargetInfo() {
    showTargetInfo = null;
    renderHUD();
  }
  
  function createResourceBar(label, current, max, colorClass) {
    const pct = max > 0 ? (current / max) * 100 : 0;
    return `
      <div class="stat-item">
        <div style="display:flex;align-items:center;justify-content:center;gap:8px;margin-bottom:4px;">
          <span>${label}</span>
          <span style="font-size:0.9rem;">${Math.floor(current)}/${max}</span>
        </div>
        <div class="resource-bar">
          <div class="resource-fill ${colorClass}" style="width:${pct}%"></div>
        </div>
      </div>
    `;
  }
  
  function renderHUD() {
    if (currentMode !== MODE.PLAY) return;
    
    const rootType = ROOT_TYPES[selectedRoot];
    const props = BLOCK_PROPS[rootType];
    const waterCost = props?.waterCost || 0;
    const nutrientCost = props?.nutrientCost || 0;
    const canAfford = resources.water >= waterCost && resources.nutrients >= nutrientCost;
    
    container.innerHTML = `
      <!-- Top HUD -->
      <div class="ui-panel" style="position:fixed;top:20px;left:20px;right:20px;max-width:600px;margin:0 auto;pointer-events:auto;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
          <h2 style="margin:0;font-size:1.5rem;color:${UI_COLORS.accent};">Verdant Descent</h2>
          <div class="stat-item">
            <div class="stat-value">${connectedHearts}/${HEART_STONE_COUNT}</div>
            <div class="stat-label">Heart Stones</div>
          </div>
        </div>
        <div class="stats-grid">
          ${createResourceBar('💧 Water', resources.water, MAX_WATER, 'water-fill')}
          ${createResourceBar('✨ Nutrients', resources.nutrients, MAX_NUTRIENTS, 'nutrient-fill')}
        </div>
        <div style="margin-top:8px;">
          <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
            <span>Time: ${formatTime(gameTime)}</span>
            <span>Best: ${bestTime > 0 ? formatTime(bestTime) : '--:--'}</span>
          </div>
        </div>
      </div>
      
      <!-- Root Selector -->
      <div class="ui-panel root-selector" style="position:fixed;bottom:20px;left:50%;transform:translateX(-50%);pointer-events:auto;">
        ${ROOT_TYPES.map((type, i) => {
          const rprops = BLOCK_PROPS[type];
          const affordable = resources.water >= (rprops?.waterCost || 0) && resources.nutrients >= (rprops?.nutrientCost || 0);
          return `
            <div class="root-option ${i === selectedRoot ? 'selected' : ''} ${!affordable ? 'disabled' : ''}" 
                 data-root="${i}" style="pointer-events:auto;background:${affordable ? 'rgba(74,107,58,0.3)' : 'rgba(100,50,50,0.3)'};">
              <div style="font-weight:bold;">${ROOT_TYPE_NAMES[type]}</div>
              <div style="font-size:0.75rem;opacity:0.8;">💧${rprops?.waterCost||0} ✨${rprops?.nutrientCost||0}</div>
            </div>
          `;
        }).join('')}
      </div>
      
      <!-- Target Info -->
      ${showTargetInfo ? `
        <div class="target-info ui-panel" style="pointer-events:auto;">
          ${showTargetInfo.canPlace ? 
            `<span style="color:${UI_COLORS.accent};">▶ Click to place ${ROOT_TYPE_NAMES[ROOT_TYPES[selectedRoot]]}</span>` :
            `<span style="color:${UI_COLORS.warning};">${showTargetInfo.reason || 'Cannot place here'}</span>`
          }
        </div>
      ` : ''}
      
      <!-- Message Toast -->
      ${message ? `<div class="message-toast">${message}</div>` : ''}
    `;
    
    // Add click handlers for root selector
    container.querySelectorAll('.root-option').forEach(el => {
      el.addEventListener('click', () => {
        const idx = parseInt(el.dataset.root);
        if (idx !== selectedRoot) {
          updateSelectedRoot(idx);
        }
      });
    });
  }
  
  function renderTitle() {
    container.innerHTML = `
      <div class="ui-panel" style="position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);min-width:400px;max-width:600px;pointer-events:auto;text-align:center;">
        <h1 class="ui-title">Verdant Descent</h1>
        <p class="ui-subtitle">Grow a living root network. Connect the Heart Stones before your roots wither.</p>
        <p style="margin-bottom:2rem;opacity:0.7;line-height:1.6;">
          <strong>Twist:</strong> Roots are alive — they grow, consume water & nutrients, and decay without care.<br>
          Guide their growth, manage resources, and bridge the underground to awaken the ancient stones.
        </p>
        <div style="margin:1.5rem 0;padding:1rem;background:rgba(0,0,0,0.3);border-radius:8px;text-align:left;font-size:0.95rem;line-height:1.8;">
          <strong>Controls:</strong><br>
          WASD / Arrows — Move camera<br>
          Mouse — Aim | Left Click — Dig | Right Click — Place root<br>
          Q / 1-4 — Select root type | Space/Shift — Camera up/down<br>
          P / Esc — Pause | Enter — Confirm/Restart
        </div>
        <button class="ui-button" id="btn-start" style="pointer-events:auto;font-size:1.3rem;padding:16px 48px;">Begin Descent</button>
        <div style="margin-top:1rem;font-size:0.85rem;opacity:0.6;">An original voxel sandbox for make.fun's Make Minecraft bounty</div>
      </div>
    `;
    container.querySelector('#btn-start').addEventListener('click', () => {
      if (window.game) window.game.start();
    });
  }
  
  function renderPaused() {
    container.innerHTML = `
      <div class="ui-panel" style="position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);min-width:300px;pointer-events:auto;text-align:center;">
        <h2 style="margin:0 0 1rem;color:${UI_COLORS.accent};">Paused</h2>
        <button class="ui-button" id="btn-resume" style="pointer-events:auto;display:block;margin:8px auto;">Resume</button>
        <button class="ui-button" id="btn-restart" style="pointer-events:auto;display:block;margin:8px auto;">Restart</button>
        <button class="ui-button" id="btn-quit" style="pointer-events:auto;display:block;margin:8px auto;">Return to Title</button>
      </div>
    `;
    container.querySelector('#btn-resume').addEventListener('click', () => { if (window.game) window.game.resume(); });
    container.querySelector('#btn-restart').addEventListener('click', () => { if (window.game) window.game.restart(); });
    container.querySelector('#btn-quit').addEventListener('click', () => { if (window.game) window.game.quitToTitle(); });
  }
  
  function renderWon() {
    const timeStr = formatTime(gameTime);
    const bestStr = bestTime > 0 && gameTime < bestTime ? 'NEW BEST!' : (bestTime > 0 ? `Best: ${formatTime(bestTime)}` : '');
    container.innerHTML = `
      <div class="ui-panel" style="position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);min-width:400px;pointer-events:auto;text-align:center;">
        <h1 class="ui-title" style="color:#8fbc8f;">Roots Awakened</h1>
        <p style="font-size:1.2rem;margin:1rem 0;">You connected all ${HEART_STONE_COUNT} Heart Stones!</p>
        <div class="stat-item" style="margin:1.5rem 0;">
          <div class="stat-value">${timeStr}</div>
          <div class="stat-label">Time</div>
        </div>
        ${bestStr ? `<p style="color:${UI_COLORS.warning};font-weight:bold;margin:1rem 0;">${bestStr}</p>` : ''}
        <button class="ui-button" id="btn-play-again" style="pointer-events:auto;margin:8px;">Play Again</button>
        <button class="ui-button" id="btn-title" style="pointer-events:auto;margin:8px;">Return to Title</button>
      </div>
    `;
    container.querySelector('#btn-play-again').addEventListener('click', () => { if (window.game) window.game.restart(); });
    container.querySelector('#btn-title').addEventListener('click', () => { if (window.game) window.game.quitToTitle(); });
  }
  
  function renderLost(reason) {
    container.innerHTML = `
      <div class="ui-panel" style="position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);min-width:400px;pointer-events:auto;text-align:center;">
        <h1 class="ui-title" style="color:${UI_COLORS.danger};">Root Network Collapsed</h1>
        <p style="font-size:1.2rem;margin:1rem 0;color:${UI_COLORS.warning};">${reason || 'Your heart root withered away.'}</p>
        <p style="opacity:0.7;">Time survived: ${formatTime(gameTime)}</p>
        <button class="ui-button" id="btn-try-again" style="pointer-events:auto;margin:8px;">Try Again</button>
        <button class="ui-button" id="btn-title" style="pointer-events:auto;margin:8px;">Return to Title</button>
      </div>
    `;
    container.querySelector('#btn-try-again').addEventListener('click', () => { if (window.game) window.game.restart(); });
    container.querySelector('#btn-title').addEventListener('click', () => { if (window.game) window.game.quitToTitle(); });
  }
  
  function formatTime(seconds) {
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
  }
  
  function render() {
    switch (currentMode) {
      case MODE.TITLE: renderTitle(); break;
      case MODE.PLAY: renderHUD(); break;
      case MODE.PAUSED: renderPaused(); break;
      case MODE.WON: renderWon(); break;
      case MODE.LOST: renderLost(); break;
    }
  }
  
  function dispose() {
    container.remove();
    style.remove();
  }
  
  return {
    setMode,
    updateResources,
    updateSelectedRoot,
    updateHearts,
    updateTime,
    updateBestTime,
    showMessage,
    showTargetInfo,
    hideTargetInfo,
    render,
    dispose
  };
}