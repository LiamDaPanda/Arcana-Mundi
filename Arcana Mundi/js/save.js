// ============================================================
// save.js -- localStorage save / load with 3 slots + autosave
// ============================================================

const SaveSystem = (() => {
  const KEY_LEGACY = "arcana_mundi_save_v1";
  const KEY_BASE   = "arcana_mundi_save_v2_slot_";
  const KEY_AUTO   = "arcana_mundi_save_v2_auto";
  const KEY_LAST   = "arcana_mundi_last_slot";
  const NUM_SLOTS  = 3;

  let _currentSlot = 0;
  let _sessionStart = Date.now();
  let _playtime = 0; // accumulated ms from prior sessions

  // ---- Slot helpers ----
  function _key(slot) {
    if (slot === "auto") return KEY_AUTO;
    return KEY_BASE + slot;
  }

  function hasSave(slot) {
    if (slot === undefined) {
      // Any slot occupied?
      try {
        for (let i = 0; i < NUM_SLOTS; i++) if (localStorage.getItem(_key(i))) return true;
        if (localStorage.getItem(KEY_AUTO)) return true;
        if (localStorage.getItem(KEY_LEGACY)) return true;
        return false;
      } catch (e) { return false; }
    }
    try { return !!localStorage.getItem(_key(slot)); } catch (e) { return false; }
  }

  function getSlotMeta(slot) {
    try {
      const raw = localStorage.getItem(_key(slot));
      if (!raw) return null;
      const d = JSON.parse(raw);
      return {
        slot,
        name:    d.player?.name || "Wanderer",
        classId: d.player?.classId || null,
        level:   d.player?.level || 1,
        gold:    d.player?.gold || 0,
        savedAt: d.savedAt || 0,
        playtime: d.playtime || 0,
        location: d.location || "Unknown",
      };
    } catch (e) { return null; }
  }

  function listSlots() {
    const out = [];
    for (let i = 0; i < NUM_SLOTS; i++) out.push({ slot: i, meta: getSlotMeta(i) });
    out.push({ slot: "auto", meta: getSlotMeta("auto") });
    return out;
  }

  function setCurrentSlot(slot) {
    _currentSlot = slot;
    try { localStorage.setItem(KEY_LAST, String(slot)); } catch (e) {}
  }
  function getCurrentSlot() { return _currentSlot; }

  function _locationName(z) {
    if (z < 0)        return "Castle Valemar";
    if (z < 40)       return "Verdant Fields";
    if (z < 90)       return "Ancient Ruins";
    if (z < 140)      return "Wolfwood";
    if (z < 190)      return "Shadow Marsh";
    if (z < 240)      return "Frost Tundra";
    if (z < 280)      return "Volcanic Badlands";
    if (z < 310)      return "Warden's Sanctum";
    if (z < 350)      return "Shadow Caverns";
    if (z < 390)      return "Void Rifts";
    if (z < 430)      return "Ethereal Realm";
    return "Beyond";
  }

  // ---- Core save/load ----
  function _buildSnapshot() {
    const s = Player.getState();
    const pos = Player.getPosition();
    const questData = {
      active:    Array.from(QuestManager.activeSet),
      completed: Array.from(QuestManager.completedSet),
      progress:  QUESTS.map(q => ({
        id: q.id,
        status: q.status,
        objectives: q.objectives.map(o => ({ current: o.current })),
      })),
    };
    const totalPlaytime = _playtime + (Date.now() - _sessionStart);
    return {
      version:  2,
      savedAt:  Date.now(),
      playtime: totalPlaytime,
      location: _locationName(pos.z),
      player: {
        name: s.name, classId: s.classId,
        appearance: s.appearance || null,
        level: s.level, xp: s.xp, gold: s.gold,
        hp: s.hp, maxHp: s.maxHp,
        mp: s.mp, maxMp: s.maxMp,
        atk: s.atk, def: s.def,
        str: s.str, int: s.int, dex: s.dex,
        speed: s.speed,
        equippedWeapon: s.equippedWeapon,
        equippedGear:   s.equippedGear || {},
        statPoints:     s.statPoints || 0,
        discoveredEnchantments: s.discoveredEnchantments || [],
        hasRegenRing:   !!s.hasRegenRing,
        hasPhoenix:     !!s.hasPhoenix,
        hasAutoBlock:   !!s.hasAutoBlock,
        prestigeLevel:  s.prestigeLevel || 0,
        prestigeCosmetic: s.prestigeCosmetic || "base",
        posX: pos.x, posZ: pos.z,
      },
      inventory: Inventory.getSlots().map(slot => ({ itemId: slot.itemId, quantity: slot.quantity })),
      quests:    questData,
      story: (typeof StoryManager !== "undefined") ? {
        flags: StoryManager.getFlags(),
        kills: StoryManager.getKills(),
      } : null,
      cycleTime: (typeof World !== "undefined" && World.getCycleTime) ? World.getCycleTime() : 0,
      dungeon: (typeof Dungeon !== "undefined") ? Dungeon.getState() : null,
    };
  }

  function saveToSlot(slot, silent) {
    try {
      const data = _buildSnapshot();
      localStorage.setItem(_key(slot), JSON.stringify(data));
      if (slot !== "auto") setCurrentSlot(slot);
      if (!silent) {
        const label = slot === "auto" ? "Autosaved" : ("Saved to Slot " + (slot + 1));
        UI.addLog("[System] " + label + ".", "gold");
        if (typeof SFX !== "undefined") SFX.play("save");
        Effects.showEventText("[" + label.toUpperCase() + "]", "#ffd700");
      }
      return true;
    } catch (e) {
      console.error("Save failed:", e);
      UI.addLog("[System] Save failed: " + e.message, "error");
      return false;
    }
  }

  // Backwards-compat wrappers: save() writes to the currently selected slot
  function save(silent)     { return saveToSlot(_currentSlot, silent); }
  function autosave()       { return saveToSlot("auto", true); }

  function loadFromSlot(slot) {
    try {
      let raw = localStorage.getItem(_key(slot));
      // Fall back to legacy key if no v2 data in slot 0
      if (!raw && slot === 0) raw = localStorage.getItem(KEY_LEGACY);
      if (!raw) { UI.addLog("[System] No save data in that slot.", "error"); return false; }
      const data = JSON.parse(raw);
      if (!data || !data.player || !data.player.classId) {
        UI.addLog("[System] Save data is invalid.", "error");
        return false;
      }

      const s = Player.getState();
      const p = data.player;
      // Restore appearance BEFORE setClass, so arm is built with correct skin
      if (p.appearance && typeof Player.setAppearance === "function") {
        Player.setAppearance(p.appearance);
      }
      Player.setClass(p.classId);
      s.name = p.name || "Wanderer";
      s.level = p.level; s.xp = p.xp; s.gold = p.gold;
      s.hp = p.hp; s.maxHp = p.maxHp;
      s.mp = p.mp; s.maxMp = p.maxMp;
      s.atk = p.atk; s.def = p.def;
      s.str = p.str; s.int = p.int; s.dex = p.dex;
      s.speed = p.speed;
      s.equippedGear = p.equippedGear || {};
      s.statPoints   = p.statPoints || 0;
      s.discoveredEnchantments = p.discoveredEnchantments || [];
      s.hasRegenRing = !!p.hasRegenRing;
      s.hasPhoenix   = !!p.hasPhoenix;
      s.hasAutoBlock = !!p.hasAutoBlock;
      s.prestigeLevel = p.prestigeLevel || 0;
      s.prestigeCosmetic = p.prestigeCosmetic || "base";

      const slots = Inventory.getSlots();
      slots.length = 0;
      for (const it of (data.inventory || [])) Inventory.addItem(it.itemId, it.quantity);

      if (p.equippedWeapon && ITEMS[p.equippedWeapon]) Player.equipWeapon(p.equippedWeapon);

      QuestManager.activeSet.clear();
      QuestManager.completedSet.clear();
      if (data.quests) {
        for (const id of (data.quests.active    || [])) QuestManager.activeSet.add(id);
        for (const id of (data.quests.completed || [])) QuestManager.completedSet.add(id);
        if (data.quests.progress) {
          for (const saved of data.quests.progress) {
            const q = QUESTS.find(x => x.id === saved.id);
            if (!q) continue;
            q.status = saved.status;
            saved.objectives.forEach((o, i) => { if (q.objectives[i]) q.objectives[i].current = o.current; });
          }
        }
      }

      if (typeof StoryManager !== "undefined" && data.story) {
        StoryManager.setFlags(data.story.flags || []);
        StoryManager.setKills(data.story.kills || 0);
      }
      if (typeof Dungeon !== "undefined" && data.dungeon) Dungeon.setState(data.dungeon);
      if (typeof World !== "undefined" && World.setCycleTime && data.cycleTime != null) {
        World.setCycleTime(data.cycleTime);
      }

      Player.setPosition(p.posX || 0, p.posZ || 8);

      if (World.filterNPCsByClass && window._gameScene) {
        World.filterNPCsByClass(p.classId, window._gameScene);
      }
      UI.setupSkillBar(p.classId);
      UI.refreshInventory();
      UI.updateHUD();
      QuestManager.refreshPanel && QuestManager.refreshPanel();

      _playtime = data.playtime || 0;
      _sessionStart = Date.now();
      if (slot !== "auto") setCurrentSlot(slot);

      const label = slot === "auto" ? "Autosave" : ("Slot " + (slot + 1));
      UI.addLog("[System] Loaded " + label + ". Welcome back, " + s.name + ".", "gold");
      Effects.showEventText("[" + label.toUpperCase() + " LOADED]", "#82b1ff");
      return true;
    } catch (e) {
      console.error("Load failed:", e);
      UI.addLog("[System] Load failed: " + e.message, "error");
      return false;
    }
  }

  function load() { return loadFromSlot(_currentSlot); }

  function deleteSlot(slot) {
    try { localStorage.removeItem(_key(slot)); return true; } catch (e) { return false; }
  }
  function clear() {
    try {
      localStorage.removeItem(KEY_LEGACY);
      for (let i = 0; i < NUM_SLOTS; i++) localStorage.removeItem(_key(i));
      localStorage.removeItem(KEY_AUTO);
      return true;
    } catch (e) { return false; }
  }

  function getPlaytimeMs() { return _playtime + (Date.now() - _sessionStart); }
  function formatPlaytime(ms) {
    const s = Math.floor(ms / 1000);
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    if (h > 0) return h + "h " + m + "m";
    if (m > 0) return m + "m " + sec + "s";
    return sec + "s";
  }

  // Initialize last-used slot
  try {
    const last = localStorage.getItem(KEY_LAST);
    if (last !== null) _currentSlot = isNaN(parseInt(last)) ? 0 : parseInt(last);
  } catch (e) {}

  return {
    save, load, hasSave, clear,
    saveToSlot, loadFromSlot, deleteSlot,
    autosave, listSlots, getSlotMeta,
    getCurrentSlot, setCurrentSlot,
    getPlaytimeMs, formatPlaytime,
    NUM_SLOTS,
    KEY: KEY_LEGACY,
  };
})();
