// ============================================================
// main.js -- Three.js scene, first-person loop, input routing
// ============================================================

// ---- Global error display (shows errors visibly on screen) ----
function _showErr(label, err) {
  try {
    let box = document.getElementById("global-err-box");
    if (!box) {
      box = document.createElement("div");
      box.id = "global-err-box";
      box.style.cssText =
        "position:fixed;left:10px;bottom:10px;max-width:700px;max-height:60vh;overflow:auto;" +
        "background:rgba(40,0,0,0.95);border:1px solid #ff4060;color:#ffaabb;" +
        "font-family:monospace;font-size:11px;padding:10px 14px;z-index:99999;" +
        "white-space:pre-wrap;pointer-events:all;cursor:pointer;";
      box.onclick = () => box.remove();
      document.body.appendChild(box);
    }
    const msg = err && err.message ? err.message : String(err);
    const stack = err && err.stack ? "\n" + err.stack.split("\n").slice(0, 4).join("\n") : "";
    box.textContent += "[" + label + "] " + msg + stack + "\n\n";
  } catch (_) { /* swallow */ }
}
window.addEventListener("error", function (e) {
  _showErr("window.error", { message: (e.message || "?") + " at " + (e.filename || "?") + ":" + (e.lineno || "?"), stack: e.error && e.error.stack });
});

(function () {
  // ---- Renderer ----
  const canvas   = document.getElementById("game-canvas");
  const renderer = new THREE.WebGLRenderer({
    canvas, antialias: true, powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setClearColor(0x06040e);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  if (THREE.ACESFilmicToneMapping !== undefined) {
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
  }
  if (THREE.sRGBEncoding !== undefined) {
    renderer.outputEncoding = THREE.sRGBEncoding;
  }
  if ('physicallyCorrectLights' in renderer) renderer.physicallyCorrectLights = false;

  // ---- Bloom post-processing for emissive glow ----
  let bloomComposer = null, bloomPass = null, finalComposer = null;
  try {
    if (typeof THREE.EffectComposer !== "undefined" && typeof THREE.UnrealBloomPass !== "undefined") {
      const size = renderer.getDrawingBufferSize(new THREE.Vector2());
      bloomComposer = new THREE.EffectComposer(renderer);
      bloomComposer.renderToScreen = false;
      bloomComposer.addPass(new THREE.RenderPass(scene, camera));
      bloomPass = new THREE.UnrealBloomPass(size, 1.5, 0.4, 0.85);
      bloomComposer.addPass(bloomPass);
      finalComposer = new THREE.EffectComposer(renderer);
      finalComposer.addPass(new THREE.RenderPass(scene, camera));
      const copyPass = new THREE.ShaderPass(THREE.CopyShader);
      copyPass.uniforms.tDiffuse.value = bloomComposer.renderTarget2.texture;
      finalComposer.addPass(copyPass);
    }
  } catch (e) {
    console.warn("Bloom post-processing not available:", e.message);
  }

  window.addEventListener("resize", () => {
    renderer.setSize(window.innerWidth, window.innerHeight);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  });

  // ---- Scene ----
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x06040e);  // near-black midnight purple
  // Exponential fog — softer depth falloff than linear, more atmospheric
  scene.fog = new THREE.FogExp2(0x06040e, 0.018);
  window._gameScene = scene;

  // Scene lighting is managed by World.build() + World.updateDayCycle()

  // ---- Camera ----
  const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.1, 200);

  // ---- Time scale ----
  window._timeScale = 1.0;

  // ---- Developer mode ----
  window._devMode = false;
  function _toggleDevMode() {
    window._devMode = !window._devMode;
    document.getElementById("dev-panel").style.display = window._devMode ? "block" : "none";
    if (window._devMode) {
      const s = Player.getState();
      s.level  = 30;
      s.hp     = s.maxHp = 9999;
      s.mp     = s.maxMp = 9999;
      s.atk    = 999; s.def = 999;
      s.gold  += 99999;
      s.statPoints = (s.statPoints || 0) + 30;
      // Give every weapon for testing
      for (const id of ["longsword","arcane_rod","bone_staff","spirit_orb","tinkerer_wrench",
                         "nature_staff","iron_dagger","shadow_blade","damage_potion","frost_staff",
                         "dragon_blade","rune_glove","crossbow"]) {
        Inventory.addItem(id, 1);
      }
      UI.setupSkillBar(s.classId);
      UI.addLog("[DEV] Developer mode ON — God Mode, All Skills, Infinite MP", "gold");
      Effects.showEventText("[DEV MODE ON]", "#ff4400");
    } else {
      UI.addLog("[DEV] Developer mode OFF");
    }
  }

  function _safe(label, fn) {
    try { fn(); } catch (err) { _showErr(label, err); console.error(label, err); }
  }

  // ---- Pointer lock ----
  _safe("Input.initPointerLock", () => Input.initPointerLock(canvas));

  // ---- Build world ----
  _safe("World.build", () => World.build(scene));

  // ---- First-person player setup ----
  _safe("Player.buildArm", () => Player.buildArm(scene, camera));

  // ---- Effects ----
  _safe("Effects.init", () => Effects.init(scene));
  _safe("Effects.initAmbient", () => Effects.initAmbient(scene));

  // ---- Dungeon ----
  _safe("Dungeon.build", () => Dungeon.build(scene));

  // ---- Combat ----
  _safe("Combat.init", () => Combat.init(scene));

  // ---- Spawn monsters along the linear road ----
  const spawnList = [
    // == TRAINING GROUNDS (fenced yard at x=-22, z=10) — 2 practice slimes ==
    ["slime", -20, 14], ["slime", -24, 6],

    // == VERDANT FIELDS (z=0 to z=40, starter) ==
    ["slime",     -8,  8], ["slime",      8,  8], ["slime",     -5, 14],
    ["slime",      5, 18], ["slime",     -10, 24], ["slime",     10, 28],
    ["slime",      0, 32], ["slime",      -6, 36],
    ["fire_imp",   6, 12], ["fire_imp",  -6, 20], ["fire_imp",    8, 26],
    ["fire_imp",  -8, 34], ["fire_imp",   4, 38],

    // == ANCIENT RUINS (z=40 to z=90, mid-level) ==
    ["skeleton_soldier", -8, 46], ["skeleton_soldier",  8, 50],
    ["skeleton_soldier", -6, 56], ["skeleton_soldier",  6, 62],
    ["dark_archer",      10, 48], ["dark_archer",     -10, 54],
    ["dark_archer",       8, 66], ["dark_archer",      -8, 72],
    ["dark_archer",       6, 80], ["stone_golem",      -10, 84],

    // == WOLFWOOD (z=90 to z=140, shadow wolves) ==
    ["shadow_wolf", -8, 96],  ["shadow_wolf",   8, 100],
    ["shadow_wolf", -6, 108], ["shadow_wolf",   6, 114],
    ["shadow_wolf", -10, 120],["shadow_wolf",  10, 126],
    ["shadow_wolf", -8, 134], ["shadow_wolf",   8, 138],

    // == SHADOW MARSH (z=140 to z=190, wraiths & crawlers) ==
    ["swamp_crawler", -8, 144], ["swamp_crawler",  8, 148],
    ["swamp_crawler", -6, 156], ["swamp_crawler",  6, 162],
    ["marsh_wraith",  10, 152], ["marsh_wraith", -10, 158],
    ["marsh_wraith",   8, 168], ["marsh_wraith",  -8, 174],
    ["dark_archer",   -6, 180], ["dark_archer",    6, 184],

    // == FROST TUNDRA (z=190 to z=240, high-level) ==
    ["frost_wolf",  -8, 196], ["frost_wolf",    8, 200],
    ["frost_wolf", -10, 210], ["frost_wolf",   10, 216],
    ["ice_golem",    0, 206], ["ice_golem",   -10, 220], ["ice_golem", 10, 228],
    ["stone_golem", -8, 234], ["stone_golem",   8, 238],

    // == VOLCANIC BADLANDS (z=240 to z=280, advanced) ==
    ["fire_imp",       -8, 244], ["fire_imp",        8, 248],
    ["magma_slime",   -10, 252], ["magma_slime",    10, 256],
    ["lava_elemental", -8, 260], ["lava_elemental",  8, 266],
    ["lava_elemental", -6, 272], ["stone_golem",     6, 276],

    // == BOSSES ==
    // Skeleton King — guarding the frost/volcanic border
    ["skeleton_king", 0, 236],
    // Bone Dragon — volcanic badlands end
    ["bone_dragon",   0, 278],
  ];

  _safe("Monsters.spawn(all)", () => {
    for (const [type, x, z] of spawnList) {
      Monsters.spawn(scene, type, x, z);
    }
  });

  // ---- Class Select ----
  // Force-show overlay first so it's always visible even if buildClassSelect throws
  const _csOverlay = document.getElementById("class-select-overlay");
  if (_csOverlay) {
    _csOverlay.style.display = "flex";
    _csOverlay.style.zIndex = "10000";
  }
  try {
    UI.buildClassSelect(classId => {
      Player.setClass(classId);
      UI.setupSkillBar(classId);
      Inventory.giveStarters();
      // Only keep the NPCs relevant to the chosen class (mentor + shops)
      World.filterNPCsByClass(classId, scene);
      UI.addLog("[System] Welcome to Arcana Mundi.", "gold");
      UI.addLog("[System] WASD: Move | Mouse: Look | LMB/Space: Attack | Shift: Dodge");
      UI.addLog("[System] 1-4: Skills | Tab: Inv | C: Status | Q: Quests | K: Skills");
      UI.addLog("[System] E: Tables/Altars | F: NPCs/Loot | F5: Save | F9: Load");
      UI.refreshInventory();
      // ---- Tutorial & Story ----
      if (typeof TutorialSystem !== "undefined") {
        TutorialSystem.show();
      }
      if (typeof StoryManager !== "undefined") {
        setTimeout(() => StoryManager.onGameStart(), 600);
      }
    }, () => {
      // Continue-from-save callback — triggered by the Continue button on class select
      if (SaveSystem.load()) {
        UI.addLog("[System] WASD: Move | LMB/Space: Attack | 1-4: Skills", "gold");
        UI.addLog("[System] F5: Save | F9: Load | Ctrl+Shift+Q: Dev Mode");
      }
    });
  } catch (err) {
    _showErr("UI.buildClassSelect", err);
    const container = document.getElementById("class-cards-container");
    if (container) {
      container.innerHTML = "<div style='color:#ff4060;font-size:0.8rem;padding:20px;'>Failed to build class select: " + err.message + "</div>";
    }
  }

  // ---- Auto-save every 60s after a class is chosen ----
  setInterval(() => {
    if (Player.getState().classId) SaveSystem.save(true);
  }, 60000);

  // ---- Crosshair enemy highlight ----
  const _raycaster = new THREE.Raycaster();
  let _aimedMonster = null;

  function _updateCrosshair() {
    _raycaster.setFromCamera({ x: 0, y: 0 }, camera);
    let closest = null, closestDist = Infinity;
    for (const m of Monsters.getInstances()) {
      if (!m.alive) continue;
      const d = m.mesh.position.distanceTo(camera.position);
      if (d > 20) continue;
      const mpos = m.mesh.position.clone().project(camera);
      const dx = mpos.x, dy = mpos.y;
      if (Math.sqrt(dx*dx + dy*dy) < 0.12 && d < closestDist) {
        closest = m; closestDist = d;
      }
    }
    // Pulse crosshair red when aimed at enemy
    const ch = document.getElementById("crosshair");
    if (closest) {
      ch.style.borderColor = "#ff2244";
      ch.style.boxShadow   = "0 0 6px #ff2244";
    } else {
      ch.style.borderColor = "rgba(255,255,255,0.7)";
      ch.style.boxShadow   = "none";
    }
    _aimedMonster = closest;
  }

  // ---- Interact prompt ----
  function checkInteractPrompt() {
    const pPos = Player.getPosition();
    let nearestTable = null, nearTableDist = 3.5;
    for (const obj of World.interactables) {
      const d = pPos.distanceTo(obj.position);
      if (d < nearTableDist) { nearTableDist = d; nearestTable = obj; }
    }
    let nearestNPC = null, nearNPCDist = 3.0;
    for (const npc of World.npcObjects) {
      const d = pPos.distanceTo(npc.position);
      if (d < nearNPCDist) { nearNPCDist = d; nearestNPC = npc; }
    }
    let hasNearCorpse = false;
    for (const c of Monsters.getCorpses()) {
      if (!c.looted && c.mesh.position.distanceTo(pPos) < 2.5) { hasNearCorpse = true; break; }
    }
    // Boss arena prompt
    if (Dungeon.isCleared() && Dungeon.checkEntranceInteract()) {
      UI.showInteractPrompt("[WARDEN DEFEATED]");
      return;
    }

    // Lore stones
    let nearestLore = null, nearLoreDist = 3.0;
    for (const ls of World.loreStones) {
      const d = pPos.distanceTo(ls.position);
      if (d < nearLoreDist) { nearLoreDist = d; nearestLore = ls; }
    }
    // Rest shrines
    let nearestShrine = null, nearShrineDist = 3.0;
    for (const rs of World.restShrines) {
      const d = pPos.distanceTo(rs.position);
      if (d < nearShrineDist) { nearShrineDist = d; nearestShrine = rs; }
    }

    if (nearestTable) {
      const label = nearestTable.type === "alchemy" ? "[E] Alchemy Table" : "[E] Enchantment Altar";
      UI.showInteractPrompt(label);
    } else if (nearestShrine) {
      UI.showInteractPrompt("[E] Rest at Shrine");
    } else if (nearestLore) {
      UI.showInteractPrompt("[F] Read: " + nearestLore.title);
    } else if (nearestNPC) {
      const npcDef = NPCS[nearestNPC.npcId];
      UI.showInteractPrompt("[F] Talk: " + (npcDef ? npcDef.name : "???"));
    } else if (hasNearCorpse) {
      UI.showInteractPrompt("[F] Loot Corpse");
    } else {
      UI.hideInteractPrompt();
    }
  }

  // ---- Lore stone reader (reuses system notification overlay) ----
  function _showLoreStone(ls) {
    const el = document.getElementById("system-notification");
    if (!el) return;
    el.style.display     = "block";
    el.style.borderColor = "#5566aa";
    el.style.boxShadow   = "0 0 50px #5566aa, inset 0 0 24px #5566aa44";
    const titleEl  = el.querySelector(".sysnotif-title");
    const bodyEl   = el.querySelector(".sysnotif-body");
    const footerEl = el.querySelector(".sysnotif-footer");
    titleEl.textContent   = ls.title;
    titleEl.style.color   = "#8899cc";
    titleEl.style.textShadow = "0 0 12px #5566aa";
    bodyEl.innerHTML = "";
    const lineEl = document.createElement("div");
    lineEl.className   = "sysnotif-line";
    lineEl.style.color = "#ccddee";
    lineEl.textContent = ls.text;
    bodyEl.appendChild(lineEl);
    if (footerEl) {
      footerEl.style.color = "#5566aa";
      footerEl.textContent = "— press any key to close —";
    }
    el.style.transform = "translate(-50%, -50%) scale(0.82)";
    el.style.opacity   = "0";
    requestAnimationFrame(() => {
      el.style.transition = "transform 0.4s cubic-bezier(.16,1,.3,1), opacity 0.25s";
      el.style.transform  = "translate(-50%, -50%) scale(1)";
      el.style.opacity    = "1";
    });
    function dismiss(e) {
      if (e) { e.stopImmediatePropagation(); e.preventDefault(); }
      window.removeEventListener("keydown", dismiss, true);
      window.removeEventListener("mousedown", dismiss, true);
      el.style.transition = "transform 0.3s, opacity 0.3s";
      el.style.opacity    = "0";
      el.style.transform  = "translate(-50%, -50%) scale(0.92)";
      setTimeout(() => { el.style.display = "none"; }, 320);
    }
    // Small delay so the F keypress that opened it doesn't immediately close it
    setTimeout(() => {
      window.addEventListener("keydown",   dismiss, true);
      window.addEventListener("mousedown", dismiss, true);
    }, 200);
  }

  // ---- Stat points badge ----
  function _updateStatBadge() {
    const pts = Player.getState().statPoints || 0;
    const badge = document.getElementById("stat-points-badge");
    const val   = document.getElementById("stat-points-val");
    if (badge && val) {
      badge.style.display = pts > 0 ? "block" : "none";
      val.textContent = pts;
    }
  }

  // ---- Environmental Hazards ----
  let _envTimer = 0;
  function _tickEnvironment(dt) {
    _envTimer += dt;
    if (_envTimer < 0.5) return; // check every 0.5s
    _envTimer = 0;
    const pPos = Player.getPosition();
    const pz = pPos.z;
    const s = Player.getState();

    // Shadow Marsh (z=140-190): poison gas
    if (pz >= 144 && pz <= 186) {
      if (!s.statusEffects.poison) {
        Player.applyStatusEffect("poison", 4, 3); // 3 dps for 4s, reapplied while in zone
        UI.addLog("[System] The marsh air poisons you...", "error");
        if (typeof SFX !== "undefined") SFX.play("poison");
      }
    }

    // Frost Tundra (z=190-240): freeze slow
    if (pz >= 194 && pz <= 236) {
      if (!s.statusEffects.slow) {
        Player.applyStatusEffect("slow", 3, 0);
        UI.addLog("[System] The bitter cold slows your movement...", "error");
        if (typeof SFX !== "undefined") SFX.play("freeze");
      }
    }

    // Volcanic Badlands (z=240-280): burn damage
    if (pz >= 244 && pz <= 276) {
      if (!s.statusEffects.burn) {
        Player.applyStatusEffect("burn", 3, 5); // 5 dps for 3s
        UI.addLog("[System] The volcanic heat scorches you!", "error");
        if (typeof SFX !== "undefined") SFX.play("burn");
      }
    }
  }

  // ---- Status Effect Display ----
  const _seIcons = { burn: "~", freeze: "*", poison: "+", slow: ">" };
  function _updateStatusDisplay() {
    const container = document.getElementById("status-effects");
    if (!container) return;
    const effects = Player.getState().statusEffects;
    const keys = Object.keys(effects);
    // Rebuild only when changed
    if (container._lastKeys === keys.join(",")) {
      // Just update timers
      for (const el of container.children) {
        const key = el.dataset.type;
        if (effects[key]) el.querySelector(".se-time").textContent = Math.ceil(effects[key].duration) + "s";
      }
      return;
    }
    container._lastKeys = keys.join(",");
    container.innerHTML = "";
    for (const key of keys) {
      const el = document.createElement("div");
      el.className = "status-effect " + key;
      el.dataset.type = key;
      el.innerHTML = '<span class="se-icon">' + (_seIcons[key] || "?") + '</span>'
        + '<span class="se-name">' + key.toUpperCase() + '</span>'
        + '<span class="se-time">' + Math.ceil(effects[key].duration) + 's</span>';
      container.appendChild(el);
    }
  }

  // ---- Minimap ----
  const _minimapCanvas = document.getElementById("minimap");
  const _mmCtx = _minimapCanvas ? _minimapCanvas.getContext("2d") : null;
  const MM_W = 160, MM_H = 160;
  const MM_SCALE = 2.0; // pixels per world unit
  const MM_RANGE = MM_W / (2 * MM_SCALE); // world units visible from center

  // Biome colors for minimap background
  const _biomeZones = [
    { z0: -30,  z1: 0,   color: "#1a1a2a" }, // castle
    { z0: 0,    z1: 40,  color: "#1a3a12" }, // verdant
    { z0: 40,   z1: 90,  color: "#2a2430" }, // ruins
    { z0: 90,   z1: 140, color: "#0a1a08" }, // wolfwood
    { z0: 140,  z1: 190, color: "#1a0828" }, // marsh
    { z0: 190,  z1: 240, color: "#1a2838" }, // frost
    { z0: 240,  z1: 280, color: "#2a1008" }, // volcanic
    { z0: 280,  z1: 315, color: "#1a0820" }, // boss arena
  ];

  function _drawMinimap() {
    if (!_mmCtx) return;
    const pPos = Player.getPosition();
    const px = pPos.x, pz = pPos.z;
    const yaw = Player.getYaw();

    // Clear
    _mmCtx.fillStyle = "#050a18";
    _mmCtx.fillRect(0, 0, MM_W, MM_H);

    // Draw biome backgrounds
    for (const b of _biomeZones) {
      const y0 = MM_H/2 - (b.z1 - pz) * MM_SCALE;
      const y1 = MM_H/2 - (b.z0 - pz) * MM_SCALE;
      if (y1 < 0 || y0 > MM_H) continue;
      _mmCtx.fillStyle = b.color;
      _mmCtx.fillRect(0, Math.max(0, y0), MM_W, Math.min(MM_H, y1) - Math.max(0, y0));
    }

    // Road
    _mmCtx.fillStyle = "rgba(100,80,60,0.5)";
    const roadX = MM_W/2 + (0 - px) * MM_SCALE;
    const roadTop = MM_H/2 - (305 - pz) * MM_SCALE;
    const roadBot = MM_H/2 - (0 - pz) * MM_SCALE;
    _mmCtx.fillRect(roadX - 3, Math.max(0, roadTop), 6, Math.min(MM_H, roadBot) - Math.max(0, roadTop));

    // Monsters (red dots)
    for (const m of Monsters.getInstances()) {
      if (!m.alive || m._hidden) continue;
      const mx = MM_W/2 + (m.mesh.position.x - px) * MM_SCALE;
      const mz = MM_H/2 - (m.mesh.position.z - pz) * MM_SCALE;
      if (mx < -4 || mx > MM_W+4 || mz < -4 || mz > MM_H+4) continue;
      _mmCtx.fillStyle = m.state === "chase" ? "#ff2244" : "#cc4444";
      const sz = (m.def.shape === "boss" || m.def.shape === "dragon") ? 3 : 1.5;
      _mmCtx.fillRect(mx - sz, mz - sz, sz*2, sz*2);
    }

    // NPCs (blue dots)
    for (const npc of World.npcObjects) {
      const nx = MM_W/2 + (npc.position.x - px) * MM_SCALE;
      const nz = MM_H/2 - (npc.position.z - pz) * MM_SCALE;
      if (nx < -4 || nx > MM_W+4 || nz < -4 || nz > MM_H+4) continue;
      _mmCtx.fillStyle = "#44aaff";
      _mmCtx.fillRect(nx - 2, nz - 2, 4, 4);
    }

    // Boss arena waypoint — pulsing marker, clamps to minimap edge when off-screen,
    // and shows distance when far away so the player always knows how far to go.
    {
      const ax = 0, az = 295;
      const rawX = MM_W/2 + (ax - px) * MM_SCALE;
      const rawZ = MM_H/2 - (az - pz) * MM_SCALE;
      const pulse = 0.55 + 0.45 * Math.sin(performance.now() / 280);
      const clamped = rawX < 8 || rawX > MM_W-8 || rawZ < 8 || rawZ > MM_H-8;
      const mx = Math.max(8, Math.min(MM_W-8, rawX));
      const mz = Math.max(8, Math.min(MM_H-8, rawZ));
      // Glow halo
      const grad = _mmCtx.createRadialGradient(mx, mz, 0, mx, mz, 10);
      grad.addColorStop(0, "rgba(255,80,160," + (pulse * 0.7).toFixed(2) + ")");
      grad.addColorStop(1, "rgba(255,80,160,0)");
      _mmCtx.fillStyle = grad;
      _mmCtx.fillRect(mx-10, mz-10, 20, 20);
      // Core marker
      _mmCtx.fillStyle = "rgba(220,40,130," + pulse.toFixed(2) + ")";
      _mmCtx.strokeStyle = "#000";
      _mmCtx.lineWidth = 1;
      _mmCtx.beginPath();
      _mmCtx.arc(mx, mz, clamped ? 4.5 : 5.5, 0, Math.PI*2);
      _mmCtx.fill(); _mmCtx.stroke();
      _mmCtx.fillStyle = "#fff";
      _mmCtx.font = "bold 7px monospace";
      _mmCtx.textAlign = "center";
      _mmCtx.textBaseline = "middle";
      _mmCtx.fillText("!", mx, mz);
      // Distance label when marker is clamped to edge
      if (clamped) {
        const dist = Math.round(Math.hypot(ax - px, az - pz));
        _mmCtx.fillStyle = "rgba(255,180,220,0.9)";
        _mmCtx.font = "bold 8px monospace";
        // Place label inside the minimap, on the opposite side of the edge
        const lx = mx < MM_W/2 ? mx + 14 : mx - 14;
        const lz = mz < MM_H/2 ? mz + 10 : mz - 10;
        _mmCtx.fillText(dist + "m", lx, lz);
      }
    }

    // Player (white triangle pointing in facing direction)
    // yaw=0 faces world -Z (castle-ward / canvas down); yaw=PI faces world +Z (forward / canvas up)
    _mmCtx.save();
    _mmCtx.translate(MM_W/2, MM_H/2);
    _mmCtx.rotate(Math.PI - yaw);
    _mmCtx.fillStyle = "#ffffff";
    _mmCtx.strokeStyle = "#000000";
    _mmCtx.lineWidth = 1;
    _mmCtx.beginPath();
    _mmCtx.moveTo(0, -6);
    _mmCtx.lineTo(-4, 5);
    _mmCtx.lineTo(0, 2);
    _mmCtx.lineTo(4, 5);
    _mmCtx.closePath();
    _mmCtx.fill();
    _mmCtx.stroke();
    _mmCtx.restore();

    // Border labels
    _mmCtx.fillStyle = "rgba(100,160,255,0.5)";
    _mmCtx.font = "8px monospace";
    _mmCtx.textAlign = "center";
    // Show biome name at top
    let biomeName = "";
    if (pz < 0) biomeName = "CASTLE";
    else if (pz < 40) biomeName = "VERDANT FIELDS";
    else if (pz < 90) biomeName = "ANCIENT RUINS";
    else if (pz < 140) biomeName = "WOLFWOOD";
    else if (pz < 190) biomeName = "SHADOW MARSH";
    else if (pz < 240) biomeName = "FROST TUNDRA";
    else if (pz < 280) biomeName = "VOLCANIC BADLANDS";
    else biomeName = "BOSS ARENA";
    _mmCtx.fillText(biomeName, MM_W/2, 10);
  }

  // ---- Kill-combo HUD ----
  let _comboEl = null, _comboFill = null, _comboLabel = null;
  function _ensureComboHud() {
    if (_comboEl) return;
    _comboEl = document.createElement("div");
    _comboEl.style.cssText =
      "position:fixed;top:90px;right:20px;min-width:120px;padding:6px 10px;" +
      "background:rgba(10,14,28,0.78);border:1px solid #ffaa33;" +
      "box-shadow:0 0 14px rgba(255,170,51,0.4);" +
      "font-family:'Share Tech Mono',monospace;color:#ffd070;" +
      "letter-spacing:0.12em;z-index:70;pointer-events:none;" +
      "opacity:0;transition:opacity 0.2s,transform 0.2s;" +
      "transform:translateX(10px) scale(0.95);";
    _comboLabel = document.createElement("div");
    _comboLabel.style.cssText = "font-size:0.8rem;text-align:center;text-shadow:0 0 6px #ff8800;";
    _comboEl.appendChild(_comboLabel);
    const barWrap = document.createElement("div");
    barWrap.style.cssText = "height:3px;background:#2a1a08;margin-top:5px;";
    _comboFill = document.createElement("div");
    _comboFill.style.cssText = "height:100%;background:linear-gradient(90deg,#ffd700,#ff6600);width:100%;transition:width 0.08s linear;";
    barWrap.appendChild(_comboFill);
    _comboEl.appendChild(barWrap);
    document.body.appendChild(_comboEl);
  }
  function _updateComboHud() {
    _ensureComboHud();
    const C = window._combo;
    const WINDOW = 5000;
    if (!C || !C.t) { _comboEl.style.opacity = "0"; _comboEl.style.transform = "translateX(10px) scale(0.95)"; return; }
    const elapsed = performance.now() - C.t;
    if (elapsed > WINDOW || C.count < 2) {
      _comboEl.style.opacity = "0";
      _comboEl.style.transform = "translateX(10px) scale(0.95)";
      return;
    }
    _comboEl.style.opacity = "1";
    _comboEl.style.transform = "translateX(0) scale(1)";
    const tier = C.count >= 10 ? "MASSACRE" : C.count >= 6 ? "RAMPAGE" : C.count >= 3 ? "COMBO" : "CHAIN";
    const col  = C.count >= 10 ? "#ff4466" : C.count >= 6 ? "#ff8800" : "#ffd700";
    _comboLabel.textContent = "x" + C.count + " " + tier;
    _comboLabel.style.color = col;
    _comboEl.style.borderColor = col;
    _comboFill.style.width = (100 * (1 - elapsed / WINDOW)).toFixed(1) + "%";
  }

  // ---- Game Loop ----
  let lastTime = performance.now();

  function loop() {
    requestAnimationFrame(loop);

    const now   = performance.now();
    const rawDt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime    = now;
    const dt    = rawDt * window._timeScale;
    const t     = now / 1000;

    // Mouse look
    if (Input.isLocked() && !Combat.Targeting.active) {
      Player.applyMouseLook(Input.mouse.dx, Input.mouse.dy);
    }

    // Movement
    const dir = Input.isLocked() ? Input.moveDir() : { x: 0, z: 0 };

    // Dodge roll (Shift key — not when Ctrl is also held for dev toggle)
    const _ctrlForDodge = Input.isDown("ControlLeft") || Input.isDown("ControlRight");
    if ((Input.justPressed("ShiftLeft") || Input.justPressed("ShiftRight")) && !_ctrlForDodge && Input.isLocked()) {
      Player.startDodge(dir);
    }

    Player.update(dt, dir);

    // Targeting mode
    if (Combat.Targeting.active) {
      Combat.updateTargeting(camera, Input.mouse.x, Input.mouse.y, renderer.domElement);
      if (Input.mouse.leftJustDown) {
        Combat.confirmTarget(Combat.Targeting.point);
      }
    } else {
      if ((Input.mouse.leftJustDown && Input.isLocked()) || Input.justPressed("Space")) {
        Combat.basicAttack();
      }
      if (Input.justPressed("Digit1")) Combat.requestSkill(0);
      if (Input.justPressed("Digit2")) Combat.requestSkill(1);
      if (Input.justPressed("Digit3")) Combat.requestSkill(2);
      if (Input.justPressed("Digit4")) Combat.requestSkill(3);
    }

    // Escape — close panels, or open pause menu if nothing's open
    if (Input.justPressed("Escape")) {
      if (Combat.Targeting.active) {
        Combat.cancelTargeting();
      } else {
        const open = Array.from(document.querySelectorAll(".panel:not(.hidden)"));
        if (open.length > 0) {
          open[open.length - 1].classList.add("hidden");
          UI.hideTooltip();
          if (open.length === 1) Input.requestLock();
        } else {
          UI.showPauseMenu();
        }
      }
    }

    // Ctrl+Shift+Q : Dev mode toggle
    const ctrlHeld  = Input.isDown("ControlLeft") || Input.isDown("ControlRight");
    const shiftHeld = Input.isDown("ShiftLeft")   || Input.isDown("ShiftRight");
    if (ctrlHeld && shiftHeld && Input.justPressed("KeyQ")) {
      _toggleDevMode();
    }

    // F5 save / F9 load
    if (Input.justPressed("F5")) SaveSystem.save(false);
    if (Input.justPressed("F9")) SaveSystem.load();

    // P: show prestige panel if level 100
    if (Input.justPressed("KeyP")) {
      const s = Player.getState();
      if (s.level >= 100 && typeof PrestigeSystem !== "undefined" && typeof UI !== "undefined") {
        UI.showPrestigePanel();
        Input.requestUnlock(); // pause movement
      }
    }

    // E: interact with alchemy/enchant tables or rest shrines
    if (Input.justPressed("KeyE")) {
      const pPos = Player.getPosition();
      // Check rest shrines first
      let usedShrine = false;
      for (const rs of World.restShrines) {
        if (pPos.distanceTo(rs.position) < 3.0) {
          const s = Player.getState();
          if (s.hp < s.maxHp || s.mp < s.maxMp) {
            s.hp = s.maxHp;
            s.mp = s.maxMp;
            Player.clearStatusEffect("burn");
            Player.clearStatusEffect("poison");
            Player.clearStatusEffect("freeze");
            Player.clearStatusEffect("slow");
            UI.addLog("[System] The shrine's light washes over you. HP and MP fully restored.", "gold");
            Effects.showEventText("RESTORED", "#44ddff");
            if (typeof SFX !== "undefined") SFX.play("levelup");
          } else {
            UI.addLog("[System] You rest at the shrine, but you are already at full strength.", "info");
          }
          usedShrine = true;
          break;
        }
      }
      if (!usedShrine) {
        let nearest = null, nearDist = 3.5;
        for (const obj of World.interactables) {
          const d = pPos.distanceTo(obj.position);
          if (d < nearDist) { nearDist = d; nearest = obj; }
        }
        if (nearest) {
          if (nearest.type === "alchemy") {
            const panel = document.getElementById("alchemy-panel");
            panel.classList.toggle("hidden");
            if (!panel.classList.contains("hidden")) { UI.refreshAlchemy(); Input.releaseLock(); }
          } else if (nearest.type === "enchant") {
            const panel = document.getElementById("enchant-panel");
            panel.classList.toggle("hidden");
            if (!panel.classList.contains("hidden")) { UI.refreshEnchant(); Input.releaseLock(); }
          }
        }
      }
    }

    // F: lore stones / corpses / NPCs
    if (Input.justPressed("KeyF")) {
      const pPos = Player.getPosition();
      let foundLore = false;
      for (const ls of World.loreStones) {
        if (pPos.distanceTo(ls.position) < 3.0) {
          _showLoreStone(ls);
          foundLore = true;
          break;
        }
      }
      if (!foundLore) Combat.checkInteractF();
    }

    // Tab: inventory
    if (Input.justPressed("Tab")) {
      const panel = document.getElementById("inventory-panel");
      panel.classList.toggle("hidden");
      if (!panel.classList.contains("hidden")) { UI.refreshInventory(); Input.releaseLock(); }
    }

    // C: character status
    if (Input.justPressed("KeyC")) {
      const panel = document.getElementById("char-panel");
      panel.classList.toggle("hidden");
      if (!panel.classList.contains("hidden")) { UI.refreshCharPanel(); Input.releaseLock(); }
    }

    // Q: quest log (ignore when Ctrl+Shift+Q for dev mode)
    if (Input.justPressed("KeyQ") && !(ctrlHeld && shiftHeld)) {
      const panel = document.getElementById("quest-panel");
      panel.classList.toggle("hidden");
      if (!panel.classList.contains("hidden")) { QuestManager.refreshPanel(); Input.releaseLock(); }
    }

    // K: skills
    if (Input.justPressed("KeyK")) {
      const panel = document.getElementById("skills-panel");
      panel.classList.toggle("hidden");
      if (!panel.classList.contains("hidden")) { UI.refreshSkillsPanel(); Input.releaseLock(); }
    }

    // Combat ticks
    Combat.monsterAttackPlayer(dt);
    Combat.tickCooldowns(dt);
    Combat.updateAllies(dt, camera, renderer);

    // Monsters
    Monsters.update(dt, Player.getPosition(), camera, renderer, scene);

    // Effects
    Effects.update(dt);
    Effects.updateAmbient(dt, t);
    Effects.updatePersistentCircles(dt, t);
    Effects.projectDamageNumbers(camera, renderer);

    // Day/night cycle
    World.updateDayCycle(dt, scene);

    // Boss arena trigger
    Dungeon.update();

    // World updates
    const enchanting = World.interactables.some(o => o._enchanting);
    World.updateAltarCrystals(t, enchanting);
    World.updateNPCs(t);
    World.updateTorches(t);

    // Crosshair highlight
    if (Input.isLocked()) _updateCrosshair();

    // Interact prompt
    checkInteractPrompt();

    // Biome story triggers
    if (typeof StoryManager !== "undefined") StoryManager.checkBiome(Player.getPosition().z);

    // Environmental hazards
    _tickEnvironment(dt);

    // Status effect HUD
    _updateStatusDisplay();

    // Kill-combo HUD — appears while combo window is active
    _updateComboHud();

    // Autosave every 3 minutes of wall-clock play (only when not paused / not dead)
    if (typeof SaveSystem !== "undefined" && Player.getState().alive) {
      if (!window._lastAutosave) window._lastAutosave = now;
      if (now - window._lastAutosave > 180000) {
        window._lastAutosave = now;
        SaveSystem.autosave();
        UI.addLog("[System] Autosaved.", "info");
      }
    }

    // Minimap
    _drawMinimap();

    // HUD + stat badge
    UI.updateHUD();
    _updateStatBadge();

    // Flush input
    Input.flush();

    // Render with bloom
    if (bloomComposer && bloomPass) {
      bloomComposer.render();
      finalComposer.render();
    } else {
      renderer.render(scene, camera);
    }
  }

  loop();
})();
