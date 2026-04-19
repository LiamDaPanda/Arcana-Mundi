// ============================================================
// endlessDungeon.js -- Infinite procedural floors for endgame
// ============================================================

const EndlessDungeon = (() => {
  let _active = false;
  let _currentFloor = 0;
  let _highestFloor = 0;
  let _floorStartTime = 0;
  let _scene = null;
  let _floorsCleared = [];

  function getFloorDifficulty(floor) {
    // Base monster level = 30 + floor * 0.8
    // Caps out at level 100
    const baseLevel = Math.min(30 + Math.floor(floor * 0.8), 100);
    const healthMult = 1.0 + (floor * 0.15);   // 15% more HP per floor
    const damageMult = 1.0 + (floor * 0.10);   // 10% more damage per floor
    const lootMult = 1.0 + (floor * 0.05);     // 5% more loot per floor
    return { baseLevel, healthMult, damageMult, lootMult };
  }

  function getFloorMonsterTypes(floor) {
    // Rotate through monster pools based on floor
    const pools = [
      ["slime", "bat", "goblin"],
      ["shadow_knight", "wraith", "phantom"],
      ["ice_golem", "frost_wolf", "crystal_elemental"],
      ["magma_elemental", "lava_sprite", "fire_drake"],
      ["void_horror", "dimensional_tear", "abyss_worm"],
      ["ethereal_spirit", "mana_construct", "celestial_guardian"],
    ];
    const poolIndex = Math.floor(floor / 10) % pools.length;
    return pools[poolIndex];
  }

  function spawnFloorMonsters(floor) {
    if (!_scene || typeof Monsters === "undefined") return;

    const types = getFloorMonsterTypes(floor);
    const difficulty = getFloorDifficulty(floor);
    const monsterCount = 5 + Math.floor(floor / 5); // Increase monster density per 5 floors

    for (let i = 0; i < monsterCount; i++) {
      const type = types[i % types.length];
      const angle = (i / monsterCount) * Math.PI * 2;
      const dist = 8 + Math.random() * 6;
      const x = Math.cos(angle) * dist + (Math.random() - 0.5) * 3;
      const z = Math.sin(angle) * dist + (Math.random() - 0.5) * 3;

      // Spawn with scaling
      const m = Monsters.spawn(_scene, type, x, z);
      if (m) {
        m._endlessDungeonFloor = floor;
        m._floorDifficulty = difficulty;
        // Apply difficulty multipliers
        const s = m.state;
        s.level = Math.min(Math.max(s.level, difficulty.baseLevel), 100);
        s.hp *= difficulty.healthMult;
        s.maxHp = s.hp;
        s.atk = Math.floor(s.atk * difficulty.damageMult);
      }
    }
  }

  function isBossFloor(floor) {
    return (floor % 10) === 0 && floor > 0;
  }

  function spawnBoss(floor) {
    if (!_scene || typeof Monsters === "undefined") return;

    const difficulty = getFloorDifficulty(floor);
    const bossTypes = [
      "lich_lord",      // level 50+ boss
      "primordial_drake", // level 60+ boss
      "void_colossus",  // level 70+ boss
      "cosmic_horror",  // level 80+ boss
      "absolute_being", // level 100+ boss
    ];
    const bossTypeIndex = Math.min(Math.floor(floor / 20), bossTypes.length - 1);
    const bossType = bossTypes[bossTypeIndex];

    const boss = Monsters.spawn(_scene, bossType, 0, 0);
    if (boss) {
      boss._endlessDungeonFloor = floor;
      boss._endlessDungeonBoss = true;
      boss._floorDifficulty = difficulty;
      const s = boss.state;
      s.level = Math.min(difficulty.baseLevel + 5, 100);
      s.hp *= difficulty.healthMult * 2.5; // Bosses have 2.5x health multiplier
      s.maxHp = s.hp;
      s.atk = Math.floor(s.atk * difficulty.damageMult * 1.8);
    }
  }

  function onMonsterDeath(monster) {
    if (!monster._endlessDungeonFloor) return;

    // Grant extra loot/XP on endless dungeon floors
    const xpMult = 1.5;
    const goldMult = 2.0;
    // These are applied on top of existing rewards in the normal combat loop

    // Every 5th floor, drop legendary loot
    const floor = monster._endlessDungeonFloor;
    if ((floor % 5) === 0 && !monster._legendaryDropped) {
      monster._legendaryDropped = true;
      // Legendary item generation happens in normal loot system
    }
  }

  function enterFloor(floor) {
    _currentFloor = floor;
    if (floor > _highestFloor) _highestFloor = floor;
    _floorStartTime = performance.now();
    _floorsCleared.push(floor);

    if (typeof UI !== "undefined") {
      if (isBossFloor(floor)) {
        UI.addLog("[Endless Dungeon] FLOOR " + floor + " — BOSS FLOOR!", "gold");
        Effects.showEventText("FLOOR " + floor + " — BOSS!", "#ff2244");
        spawnBoss(floor);
      } else {
        const difficulty = getFloorDifficulty(floor);
        UI.addLog("[Endless Dungeon] Floor " + floor + " (Level ~" + difficulty.baseLevel + ")", "gold");
        spawnFloorMonsters(floor);
      }
    }
  }

  function completeFloor(floor) {
    const timeSpent = (performance.now() - _floorStartTime) / 1000;
    if (typeof UI !== "undefined") {
      UI.addLog("[Endless Dungeon] Floor " + floor + " cleared in " + timeSpent.toFixed(1) + "s", "gold");
    }
  }

  function getState() {
    return {
      highestFloor: _highestFloor,
      floorsCleared: _floorsCleared.slice(),
      active: _active,
    };
  }

  function setState(data) {
    if (data) {
      _highestFloor = data.highestFloor || 0;
      _floorsCleared = (data.floorsCleared || []).slice();
      _active = data.active || false;
    }
  }

  function startDungeon(scene) {
    _scene = scene;
    _active = true;
    _currentFloor = 0;
    _floorStartTime = 0;
    enterFloor(1);
  }

  function nextFloor() {
    _currentFloor++;
    enterFloor(_currentFloor);
  }

  function getCurrentFloor() { return _currentFloor; }
  function getHighestFloor() { return _highestFloor; }
  function isActive() { return _active; }

  return {
    startDungeon,
    nextFloor,
    enterFloor,
    completeFloor,
    onMonsterDeath,
    getFloorDifficulty,
    getFloorMonsterTypes,
    isBossFloor,
    getCurrentFloor,
    getHighestFloor,
    isActive,
    getState,
    setState,
  };
})();
