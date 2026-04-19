// ============================================================
// worldBosses.js -- Weekly world bosses in each biome
// ============================================================

const WorldBosses = (() => {
  const WEEK_DURATION = 7 * 24 * 60 * 60 * 1000; // 7 days in ms

  // World bosses per biome
  const BOSSES = {
    verdant: { name: "Thornking", type: "verdant_boss", x: 0, z: 25, level: 20, reward: "verdant_heirloom" },
    ruins:   { name: "Spectral Titan", type: "ruins_boss", x: 0, z: 65, level: 25, reward: "ruin_artifact" },
    wolfwood: { name: "Fenris Reborn", type: "wolf_boss", x: 0, z: 110, level: 30, reward: "wolf_fang_great" },
    marsh:   { name: "Wraith Sovereign", type: "marsh_boss", x: 0, z: 160, level: 35, reward: "marsh_crown" },
    tundra:  { name: "Frozen Empress", type: "frost_boss", x: 0, z: 210, level: 40, reward: "frost_scepter" },
    badlands: { name: "Magma Titan", type: "lava_boss", x: 0, z: 260, level: 45, reward: "infernal_crown" },
  };

  let _weekStart = Math.floor(Date.now() / WEEK_DURATION) * WEEK_DURATION;
  let _activeBosses = {};
  let _scene = null;

  function getWeekNumber() {
    return Math.floor(Date.now() / WEEK_DURATION);
  }

  function determineBossForWeek(biomeId) {
    // Deterministic rotation: different boss each week for each biome
    const week = getWeekNumber();
    const seed = biomeId.charCodeAt(0) + week;
    return seed % 3; // Rotate through 3 boss variants per biome
  }

  function getActiveBossName(biomeId) {
    const boss = BOSSES[biomeId];
    const variant = determineBossForWeek(biomeId);
    const variants = ["Ancient", "Corrupted", "Reborn"];
    return variants[variant] + " " + boss.name;
  }

  function isBossActive(biomeId) {
    const boss = BOSSES[biomeId];
    if (!boss) return false;
    // Boss is active in this world if player is in the same week
    return true;
  }

  function spawnBoss(scene, biomeId) {
    if (!_activeBosses[biomeId] && BOSSES[biomeId]) {
      const boss = BOSSES[biomeId];
      const m = Monsters.spawn(scene, boss.type, boss.x, boss.z);
      if (m) {
        m._isWorldBoss = true;
        m._biome = biomeId;
        m._bossName = getActiveBossName(biomeId);
        const s = m.state;
        s.level = Math.min(boss.level + getWeekNumber() % 3, 100);
        s.hp *= (1.5 + getWeekNumber() * 0.05); // Scale over weeks
        s.maxHp = s.hp;
        s.atk = Math.floor(s.atk * (1.2 + getWeekNumber() * 0.03));
        _activeBosses[biomeId] = m;
      }
    }
  }

  function onBossDeath(monster) {
    if (!monster._isWorldBoss) return;

    const biome = monster._biome;
    const bossData = BOSSES[biome];
    if (bossData) {
      const reward = bossData.reward;
      if (typeof Inventory !== "undefined" && reward) {
        Inventory.addItem(reward, 1);
        UI.addLog("[World Boss] " + monster._bossName + " defeated! Received: " + (ITEMS[reward]?.name || reward), "gold");
        Effects.showEventText("[" + (ITEMS[reward]?.name || "REWARD").toUpperCase() + "]", "#ffd700");
      }
    }

    delete _activeBosses[biome];
  }

  function checkSpawnNearPlayer(scene, playerPos) {
    // Automatically spawn world bosses when player gets near their zone
    if (!scene) return;

    for (const [biomeId, bossData] of Object.entries(BOSSES)) {
      const dist = Math.sqrt(
        (playerPos.x - bossData.x) ** 2 +
        (playerPos.z - bossData.z) ** 2
      );
      // Spawn boss if within 30 units and not already spawned
      if (dist < 30 && !_activeBosses[biomeId]) {
        spawnBoss(scene, biomeId);
      }
    }
  }

  function getWorldBossList() {
    const list = [];
    for (const [biomeId, bossData] of Object.entries(BOSSES)) {
      list.push({
        biome: biomeId,
        name: getActiveBossName(biomeId),
        location: bossData.z,
        level: Math.min(bossData.level + getWeekNumber() % 3, 100),
        active: isBossActive(biomeId),
        defeated: _activeBosses[biomeId] === undefined,
      });
    }
    return list;
  }

  function getState() {
    return {
      weekStart: _weekStart,
      defeatedBosses: Object.keys(_activeBosses).filter(k => !_activeBosses[k]),
    };
  }

  function setState(data) {
    if (data) {
      _weekStart = data.weekStart || _weekStart;
    }
  }

  return {
    isBossActive,
    spawnBoss,
    onBossDeath,
    checkSpawnNearPlayer,
    getActiveBossName,
    getWorldBossList,
    getWeekNumber,
    getState,
    setState,
  };
})();
