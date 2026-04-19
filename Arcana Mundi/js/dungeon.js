// ============================================================
// dungeon.js -- Boss arena at the end of the road
// ============================================================

const Dungeon = (() => {
  // Boss arena is at the end of the road (z=280-310)
  const ARENA_Z = 283;  // arch entrance z position
  const BOSS_X = 0, BOSS_Z = 295;

  let _scene = null;
  let _active = false;       // player has entered the arena
  let _cleared = false;      // boss defeated
  let _bossAlive = true;
  let _bossSpawned = false;
  let _dungeonMonsters = [];

  function build(scene) {
    _scene = scene;
    // Arena geometry is built in world.js as part of the linear road
  }

  // ---- Spawn boss + guards when entering arena ----
  function _spawnBoss() {
    if (!_scene || _bossSpawned || _cleared) return;
    _bossSpawned = true;
    _dungeonMonsters = [];

    const spawns = [
      // Guard shades flanking the entrance
      ["dungeon_shade",  -6, ARENA_Z + 4],
      ["dungeon_shade",   6, ARENA_Z + 4],
      // Cursed knights patrolling
      ["dungeon_knight", -8, ARENA_Z + 10],
      ["dungeon_knight",  8, ARENA_Z + 10],
      // Stone guardians near the boss
      ["dungeon_guardian", -5, ARENA_Z + 16],
      ["dungeon_guardian",  5, ARENA_Z + 16],
    ];

    for (const [type, x, z] of spawns) {
      const inst = Monsters.spawn(_scene, type, x, z);
      inst._dungeon = true;
      _dungeonMonsters.push(inst);
    }

    // The Warden boss
    if (_bossAlive) {
      const boss = Monsters.spawn(_scene, "dungeon_boss", BOSS_X, BOSS_Z);
      boss._dungeon = true;
      boss._isBoss = true;
      _dungeonMonsters.push(boss);
    }

    UI.addLog("[System] The arena stirs... The Warden awakens!", "gold");
    Effects.showEventText("[THE WARDEN AWAKENS]", "#ff2244");
    Effects.screenFlash("#440022", 0.5, 0.2);
  }

  // ---- Check if player has entered the arena zone ----
  function update() {
    if (_cleared || _active) return;
    const pPos = Player.getPosition();
    if (pPos.z >= ARENA_Z) {
      _active = true;
      _spawnBoss();
    }
  }

  // ---- Check entrance interact prompt (for "cleared" display) ----
  function checkEntranceInteract() {
    if (!_cleared) return false;
    const pPos = Player.getPosition();
    return Math.abs(pPos.z - ARENA_Z) < 3 && Math.abs(pPos.x) < 6;
  }

  // ---- Not used in arena mode, but kept for API compat ----
  function checkExitInteract() { return false; }
  function enter() { /* auto-enter via update() */ }
  function exit()  { /* no exit needed, it's open-world */ }

  // ---- Called when a dungeon monster dies ----
  function onMonsterDeath(inst) {
    if (!inst._dungeon) return;
    if (inst._isBoss) {
      _bossAlive = false;
      _cleared = true;

      // Grant class-specific weapon reward
      const classId = Player.getState().classId;
      const rewardId = DUNGEON_REWARDS[classId];
      if (rewardId) {
        Inventory.addItem(rewardId, 1);
        const item = ITEMS[rewardId];
        UI.addLog("[System] THE WARDEN DEFEATED! Received: " + item.name, "gold");
        Effects.showEventText("[" + item.name.toUpperCase() + " ACQUIRED]", "#ffd700");
        Effects.levelUpPillar(_scene, Player.getPosition());

        // Auto-equip if it's better than current weapon
        const s = Player.getState();
        const current = s.equippedWeapon ? ITEMS[s.equippedWeapon] : null;
        if (!current || (item.atk && item.atk > (current.atk || 0))) {
          Player.equipWeapon(rewardId);
          UI.addLog("[System] " + item.name + " has been equipped!", "gold");
        }
      }
    }
  }

  // ---- State for save/load ----
  function getState() {
    return { cleared: _cleared };
  }

  function setState(data) {
    if (data) {
      _cleared = !!data.cleared;
      if (_cleared) { _bossAlive = false; _bossSpawned = true; _active = true; }
    }
  }

  function isActive()  { return _active; }
  function isCleared() { return _cleared; }

  return {
    build, enter, exit, update,
    checkExitInteract, checkEntranceInteract,
    onMonsterDeath,
    getState, setState,
    isActive, isCleared,
  };
})();
