// ============================================================
// player.js -- first-person camera, weapon system, stats
// ============================================================

const Player = (() => {
  // ---- Difficulty multipliers ----
  let _difficulty = "normal";  // "easy" | "normal" | "hard"
  const DIFFICULTY_MULTS = {
    easy:   { dmgDealt: 1.4, dmgTaken: 0.6, xpRate: 1.2, goldRate: 1.3 },
    normal: { dmgDealt: 1.0, dmgTaken: 1.0, xpRate: 1.0, goldRate: 1.0 },
    hard:   { dmgDealt: 0.8, dmgTaken: 1.5, xpRate: 0.8, goldRate: 0.8 },
  };

  // ---- Stats ----
  const state = {
    name: "Wanderer", classId: null,
    appearance: (typeof DEFAULT_APPEARANCE !== "undefined")
      ? Object.assign({}, DEFAULT_APPEARANCE)
      : { gender:"male", skin:"fair", hair:"short", hairColor:"brown",
          eye:"round", eyeColor:"brown", mark:"none", brow:"straight",
          mouth:"neutral", body:"standard", voice:"standard" },
    level: 1, xp: 0, gold: 50,
    hp: 120, maxHp: 120,
    mp: 80,  maxMp: 80,
    atk: 12, def: 4,
    str: 8, int: 8, dex: 8,
    speed: 5.5,
    equippedWeapon: null,
    equippedGear: {},
    skillCooldowns: [0,0,0,0],
    buffs: {},
    discoveredEnchantments: [],
    alive: true,
    statusEffects: {},  // { burn: {duration,dps}, freeze: {duration}, poison: {duration,dps}, slow: {duration} }
    hasRegenRing: false,
    hasPhoenix:   false,
    hasAutoBlock: false,
    statPoints: 0,
    prestigeLevel: 0,  // endgame prestige system
    prestigeCosmetic: "base",  // cosmetic from prestige shop
  };

  // ---- First-Person ----
  const pos   = new THREE.Vector3(0, 0, 8); // world position
  const EYE_H = 1.65;
  let   yaw   = 0;    // horizontal look (radians)
  let   pitch = 0;    // vertical look
  let   _t    = 0;    // accumulated time for idle/walk animations

  const ARM_BASE_X = 0.28, ARM_BASE_Y = -0.28, ARM_BASE_Z = -0.45;

  let _camera = null;
  let _scene  = null;

  // First-person arm + weapon mesh
  let armGroup = null;
  let armSwing = { active: false, t: 0, duration: 0.35, type: "melee", dir: 1 };

  // ---- Smooth movement state ----
  let _velX = 0, _velZ = 0;          // world-space velocity for acceleration smoothing
  let _strafeLean = 0;               // smoothed strafe input for camera roll
  let _bobPhase = 0;                 // walk bob phase, advances with distance travelled
  let _fovCurrent = 72;              // smoothed FOV for sprint kick
  let _shakeT = 0, _shakeAmp = 0;    // decaying camera shake
  const FOV_BASE   = 72;
  const FOV_SPRINT = 82;
  const ACCEL   = 42;                // ramp-up responsiveness (higher = snappier start)
  const DECEL   = 30;                // ramp-down responsiveness (higher = snappier stop)

  // ---- Sprint (hold Shift while moving) ----
  let _sprintHoldT = 0;              // how long shift has been held (distinguishes sprint vs dodge)
  let _sprinting   = false;

  // ---- Dodge roll ----
  const _dodge = { active: false, t: 0, duration: 0.35, cooldown: 0, dir: new THREE.Vector3(), iframes: false };
  const DODGE_COOLDOWN = 0.8;
  const DODGE_SPEED    = 18;

  function _getSkinHex() {
    if (typeof APPEARANCE === "undefined") return 0xd4a574;
    const id = state.appearance && state.appearance.skin;
    const opt = APPEARANCE.skinTones.find(s => s.id === id) || APPEARANCE.skinTones[1];
    return parseInt(opt.color.replace("#",""), 16);
  }

  // Rebuild the arm from scratch — used when the player changes skin tone
  function rebuildArm() {
    if (!_scene || !_camera) return;
    if (armGroup) {
      _camera.remove(armGroup);
      armGroup = null;
    }
    _buildArmInternal();
    updateWeaponArm();
  }

  function buildArm(scene, camera) {
    _scene  = scene;
    _camera = camera;
    scene.add(camera); // camera must be in scene for children to render
    _buildArmInternal();
  }

  function _buildArmInternal() {
    armGroup = new THREE.Group();

    // Shared skin material — tinted by the player's chosen skin tone
    const skinMat = new THREE.MeshLambertMaterial({ color: _getSkinHex(), flatShading: true });

    // Forearm — tapered cylinder
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.044, 0.44, 7), skinMat);
    forearm.rotation.x = Math.PI / 2;
    forearm.position.set(0, -0.010, -0.22);
    armGroup.add(forearm);

    // Hand / knuckle block
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.090, 0.076, 0.086), skinMat);
    hand.position.set(0.003, -0.014, -0.46);
    armGroup.add(hand);
    // Three knuckle bumps
    for (let i = -1; i <= 1; i++) {
      const knuckle = new THREE.Mesh(new THREE.SphereGeometry(0.018, 4, 3), skinMat);
      knuckle.position.set(i * 0.027, 0.028, -0.46);
      armGroup.add(knuckle);
    }

    // Dark sleeve cuff at the wrist
    const cuffMat = new THREE.MeshLambertMaterial({ color: 0x1e1830, flatShading: true });
    const cuff    = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.048, 0.058, 7), cuffMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(0, -0.010, -0.034);
    armGroup.add(cuff);

    // Weapon group — rebuilt each time a weapon is equipped
    const wepGroup  = new THREE.Group();
    wepGroup.visible = false;
    armGroup.add(wepGroup);
    armGroup.userData.wepGroup = wepGroup;

    armGroup.position.set(ARM_BASE_X, ARM_BASE_Y, ARM_BASE_Z);
    _camera.add(armGroup);
  }

  function updateWeaponArm() {
    if (!armGroup) return;
    const wg = armGroup.userData.wepGroup;
    // Clear previous weapon geometry
    while (wg.children.length) wg.remove(wg.children[0]);

    const weapDef = state.equippedWeapon ? ITEMS[state.equippedWeapon] : null;
    if (!weapDef) {
      wg.visible = false;
      document.getElementById("weapon-name").textContent = "---";
      return;
    }
    wg.visible = true;
    wg.position.set(0, 0, 0);
    wg.rotation.set(0, 0, 0);
    wg.scale.set(1, 1, 1);

    const col   = parseInt((weapDef.color || "#888888").replace("#",""), 16);
    const wId   = state.equippedWeapon;
    const swing = weapDef.swingType;

    // Helper: Lambert material with optional emissive glow
    function lmat(c, emissive, emitInt) {
      const m = new THREE.MeshLambertMaterial({ color: c !== undefined ? c : col, flatShading: true });
      if (emissive !== undefined) {
        m.emissive          = new THREE.Color(emissive);
        m.emissiveIntensity = emitInt !== undefined ? emitInt : 0.55;
      }
      return m;
    }

    // =========================================================
    if (swing === "thrown") {
      // ---- Potion flask ----
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.082, 0.17, 9), lmat(col, col, 0.25));
      body.position.set(0, 0, -0.49);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.044, 0.07, 8), lmat(col));
      neck.position.set(0, 0.118, -0.49);
      const cork = new THREE.Mesh(new THREE.SphereGeometry(0.027, 5, 4), lmat(0x6b4c2a));
      cork.position.set(0, 0.157, -0.49);
      const glow = new THREE.PointLight(col, 0.85, 0.65);
      glow.position.set(0, 0, -0.49);
      wg.add(body, neck, cork, glow);
      wg.rotation.x = 0.42;

    // =========================================================
    } else if (swing === "projectile") {
      if (wId === "spirit_orb") {
        // ---- Spirit Orb ----
        const orbMat = new THREE.MeshLambertMaterial({ color: col, emissive: new THREE.Color(col), emissiveIntensity: 0.55 });
        const orb    = new THREE.Mesh(new THREE.IcosahedronGeometry(0.092, 1), orbMat);
        orb.position.set(0, 0.02, -0.63);
        const ringMat = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: new THREE.Color(col), emissiveIntensity: 0.75, transparent: true, opacity: 0.80 });
        const ring    = new THREE.Mesh(new THREE.TorusGeometry(0.138, 0.018, 6, 16), ringMat);
        ring.position.copy(orb.position);
        ring.rotation.y = Math.PI / 2;
        const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.28, 6), lmat(0x3a2518));
        handle.rotation.x = Math.PI / 2;
        handle.position.set(0, 0.02, -0.44);
        const glow = new THREE.PointLight(col, 1.4, 1.1);
        glow.position.copy(orb.position);
        wg.add(handle, orb, ring, glow);
        wg.position.set(0, 0.06, -0.06);

      } else {
        // ---- Staff (bone_staff, arcane_rod, nature_staff, frost_staff, skeleton_staff…) ----
        const isDark   = (wId === "bone_staff" || wId === "skeleton_staff");
        const shaftCol = isDark ? 0xc8b89a : col;

        const shaft = new THREE.Mesh(
          new THREE.CylinderGeometry(0.022, 0.030, 0.64, isDark ? 5 : 8),
          lmat(shaftCol)
        );
        shaft.rotation.x = Math.PI / 2;
        shaft.position.set(0, 0.04, -0.54);

        // Shaft wrapping bands
        for (let i = 0; i < 3; i++) {
          const band = new THREE.Mesh(
            new THREE.TorusGeometry(0.032, 0.009, 5, 9),
            lmat(isDark ? 0x665544 : 0x1a3355)
          );
          band.rotation.y = Math.PI / 2;
          band.position.set(0, 0.04, -0.42 - i * 0.10);
          wg.add(band);
        }

        // Crystal / bone-skull tip
        const tipGeo = isDark ? new THREE.OctahedronGeometry(0.080, 0) : new THREE.IcosahedronGeometry(0.074, 0);
        const tipMat = new THREE.MeshLambertMaterial({ color: col, emissive: new THREE.Color(col), emissiveIntensity: 0.72, flatShading: true });
        const tip    = new THREE.Mesh(tipGeo, tipMat);
        tip.position.set(0, 0.04, -0.90);

        // Three orbiting crystal shards around tip (bright staves only)
        if (!isDark) {
          for (let i = 0; i < 3; i++) {
            const a     = (i / 3) * Math.PI * 2;
            const shard = new THREE.Mesh(new THREE.TetrahedronGeometry(0.028, 0), lmat(0xffffff, col, 0.45));
            shard.position.set(Math.cos(a) * 0.10, 0.04 + Math.sin(a) * 0.06, -0.90);
            wg.add(shard);
          }
        }

        const glow = new THREE.PointLight(col, 1.5, 1.2);
        glow.position.set(0, 0.04, -0.90);
        wg.add(shaft, tip, glow);
        wg.position.set(0, 0.06, -0.10);
      }

    // =========================================================
    } else if (wId === "hunter_bow") {
      // ---- Bow ----
      const bow = new THREE.Mesh(
        new THREE.TorusGeometry(0.26, 0.012, 6, 22, Math.PI * 1.15),
        lmat(col)
      );
      bow.rotation.z = Math.PI / 2;
      bow.position.set(0, 0, -0.48);
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.10, 0.04), lmat(0x3a1a10));
      grip.position.set(0, 0, -0.48);
      const string = new THREE.Mesh(
        new THREE.CylinderGeometry(0.004, 0.004, 0.46, 4),
        lmat(0xe8e8e0)
      );
      string.position.set(-0.05, 0, -0.48);
      const nock = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.08, 5), lmat(0x887050));
      nock.rotation.x = -Math.PI / 2;
      nock.position.set(0, 0, -0.56);
      wg.add(bow, grip, string, nock);
      wg.position.set(0, -0.02, 0);

    } else {
      // ---- Melee weapons ----
      const isDagger    = ["iron_dagger","shadow_blade","fire_fang_dagger","blazing_fang","twin_daggers"].includes(wId);
      const isWrench    = (wId === "tinkerer_wrench");
      const isGlove     = (wId === "rune_glove" || wId === "iron_fists");
      const isGreat     = (wId === "cursed_greatsword");
      const isLegendary = (weapDef.rarity === "legendary" || weapDef.rarity === "mythic");

      if (isWrench) {
        // ---- Tinkerer's Wrench ----
        const metalMat = lmat(col, col, 0.18);
        const handle   = new THREE.Mesh(new THREE.BoxGeometry(0.047, 0.047, 0.35), metalMat);
        handle.position.set(0, 0, -0.47);
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.188, 0.074, 0.10), metalMat);
        head.position.set(0, 0, -0.688);
        const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.044, 0.065), lmat(0xccccaa));
        jaw.position.set(-0.064, 0.040, -0.688);
        // Hex bolt on head
        const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.085, 6), lmat(0xddcc66, col, 0.35));
        bolt.rotation.z = Math.PI / 2;
        bolt.position.set(0.052, 0, -0.688);
        wg.add(handle, head, jaw, bolt);
        wg.position.set(0, -0.02, 0);

      } else if (isGlove) {
        // ---- Rune Glove ----
        const fist = new THREE.Mesh(new THREE.BoxGeometry(0.112, 0.094, 0.098), lmat(0x1a3322));
        fist.position.set(0, 0, -0.44);
        // Knuckle plates
        for (let i = -1; i <= 1; i++) {
          const plate = new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.020, 0.012), lmat(0x334433));
          plate.position.set(i * 0.030, 0.055, -0.44);
          wg.add(plate);
        }
        // Glowing rune ring on knuckles
        const runeMat = new THREE.MeshLambertMaterial({ color: col, emissive: new THREE.Color(col), emissiveIntensity: 0.82 });
        const rune    = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.013, 5, 9), runeMat);
        rune.rotation.y = Math.PI / 2;
        rune.position.set(0, 0, -0.44);
        // Wrist band
        const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.056, 0.04, 8), lmat(0x1a3322));
        wrist.rotation.x = Math.PI / 2;
        wrist.position.set(0, 0, -0.30);
        const glow = new THREE.PointLight(col, 0.9, 0.7);
        glow.position.set(0, 0, -0.44);
        wg.add(fist, rune, wrist, glow);
        wg.position.set(0, -0.02, 0);

      } else if (isDagger) {
        // ---- Dagger / Shadow Blade ----
        const bladeLen = (wId === "shadow_blade") ? 0.30 : 0.26;
        const bladeMat = lmat(col, isLegendary ? col : undefined, 0.30);
        const blade    = new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.014, bladeLen), bladeMat);
        blade.position.set(0, 0, -0.56 - bladeLen / 2);
        // Edge bevel (bright stripe)
        const edge = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.016, bladeLen), lmat(0xeeeeff));
        edge.position.set(0.013, 0, -0.56 - bladeLen / 2);
        // Cross guard
        const guard = new THREE.Mesh(new THREE.BoxGeometry(0.132, 0.015, 0.034), lmat(0x554466));
        guard.position.set(0, 0, -0.435);
        // Grip
        const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.017, 0.132, 6), lmat(0x3a1a18));
        grip.rotation.x = Math.PI / 2;
        grip.position.set(0, 0, -0.357);
        // Pommel
        const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.028, 0), lmat(0x554466));
        pommel.position.set(0, 0, -0.287);
        wg.add(grip, guard, edge, blade, pommel);
        wg.position.set(0, -0.02, 0);

      } else {
        // ---- Longsword / Dragon Blade / Greatsword / default melee ----
        const bladeLen = isGreat
          ? 0.92
          : Math.max(0.48, Math.min(0.78, (weapDef.range || 2) / 3.0));

        // Blade — thin flat hex bar
        const bladeMat = new THREE.MeshLambertMaterial({ color: col, flatShading: true });
        if (isLegendary) { bladeMat.emissive = new THREE.Color(col); bladeMat.emissiveIntensity = 0.26; }
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.010, bladeLen), bladeMat);
        blade.position.set(0, 0, -0.50 - bladeLen / 2);

        // Fuller (central groove, light color)
        const fuller = new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.012, bladeLen * 0.82), lmat(0xddddee));
        fuller.position.set(0, 0, -0.50 - bladeLen / 2);

        // Cross guard
        const guard = new THREE.Mesh(new THREE.BoxGeometry(0.242, 0.022, 0.042), lmat(0x778899));
        guard.position.set(0, 0, -0.446);
        // Quillon tips
        for (const side of [-1, 1]) {
          const qt = new THREE.Mesh(new THREE.OctahedronGeometry(0.020, 0), lmat(0x778899));
          qt.position.set(side * 0.125, 0, -0.446);
          wg.add(qt);
        }

        // Grip
        const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.022, 0.17, 7), lmat(0x3a2018));
        grip.rotation.x = Math.PI / 2;
        grip.position.set(0, 0, -0.337);
        // Grip wrapping
        for (let i = 0; i < 4; i++) {
          const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.005, 4, 8), lmat(0x1a1008));
          wrap.rotation.y = Math.PI / 2;
          wrap.position.set(0, 0, -0.264 - i * 0.034);
          wg.add(wrap);
        }

        // Pommel
        const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.034, 0), lmat(0x778899));
        pommel.position.set(0, 0, -0.243);

        if (isLegendary) {
          const glow = new THREE.PointLight(col, 0.8, 0.9);
          glow.position.set(0, 0, -0.60);
          wg.add(glow);
        }
        wg.add(grip, guard, fuller, blade, pommel);
        wg.position.set(0, -0.02, 0);
      }
    }

    document.getElementById("weapon-name").textContent = weapDef.name;
  }

  // ---- Camera rotation from mouse ----
  // Small amount of residual smoothing to absorb mouse jitter without feeling laggy.
  let _pendingYaw = 0, _pendingPitch = 0;
  function applyMouseLook(dx, dy) {
    _pendingYaw   -= dx * Input.mouse.sensitivity;
    _pendingPitch -= dy * Input.mouse.sensitivity;
    // Drain most of the pending delta each call for a tight, responsive feel
    const drain = 0.7;
    const dy_   = _pendingYaw   * drain;
    const dp_   = _pendingPitch * drain;
    _pendingYaw   -= dy_;
    _pendingPitch -= dp_;
    yaw   += dy_;
    pitch += dp_;
    pitch = Math.max(-Math.PI/2 + 0.05, Math.min(Math.PI/2 - 0.05, pitch));
  }

  // ---- Dodge roll ----
  function startDodge(moveDir) {
    if (_dodge.active || _dodge.cooldown > 0 || !state.alive) return;
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    const rx =  Math.cos(yaw), rz = -Math.sin(yaw);
    let dx = fx * (-moveDir.z) + rx * moveDir.x;
    let dz = fz * (-moveDir.z) + rz * moveDir.x;
    const len = Math.sqrt(dx*dx + dz*dz);
    if (len < 0.01) { dx = fx; dz = fz; } // dodge forward if standing still
    else { dx /= len; dz /= len; }
    _dodge.dir.set(dx, 0, dz);
    _dodge.active = true;
    _dodge.t = 0;
    _dodge.iframes = true;
    _dodge.cooldown = DODGE_COOLDOWN;
    _velX = 0; _velZ = 0; // clear residual velocity so run doesn't resume abruptly after dodge
    if (typeof SFX !== "undefined") SFX.play("dodge");
  }

  function isDodging() { return _dodge.iframes; }

  // ---- Movement ----
  function update(dt, moveDir) {
    if (!state.alive) return;

    // Dodge cooldown
    if (_dodge.cooldown > 0) _dodge.cooldown -= dt;

    // Active dodge roll movement
    if (_dodge.active) {
      _dodge.t += dt;
      const pct = _dodge.t / _dodge.duration;
      // Ease out: fast at start, slow at end
      const speedMult = Math.max(0, 1 - pct * pct);
      pos.x += _dodge.dir.x * DODGE_SPEED * speedMult * dt;
      pos.z += _dodge.dir.z * DODGE_SPEED * speedMult * dt;
      World.resolveCollision(pos, 0.45);
      // Camera tilt during dodge
      if (_camera) {
        _camera.position.set(pos.x, pos.y + EYE_H - 0.3 * Math.sin(pct * Math.PI), pos.z);
        _camera.rotation.set(pitch, yaw, Math.sin(pct * Math.PI) * 0.15, "YXZ");
      }
      // Iframes for first 70% of dodge
      _dodge.iframes = pct < 0.7;
      if (pct >= 1) {
        _dodge.active = false;
        _dodge.iframes = false;
        if (typeof TutorialSystem !== "undefined") TutorialSystem.onDodge();
      }
      _t += dt;
      return; // skip normal movement during dodge
    }

    // Sprint detection — Shift held past the dodge window + actively moving forward-ish
    const shiftDown = (typeof Input !== "undefined") &&
                      (Input.isDown("ShiftLeft") || Input.isDown("ShiftRight"));
    const movingFwd = moveDir && (moveDir.z < -0.2 || Math.hypot(moveDir.x, moveDir.z) > 0.5);
    if (shiftDown && movingFwd) _sprintHoldT += dt; else _sprintHoldT = 0;
    _sprinting = _sprintHoldT > 0.18; // past the dodge-tap window

    // Status effects
    const slowMult = state.statusEffects && state.statusEffects.freeze ? 0.4 :
                     state.statusEffects && state.statusEffects.slow   ? 0.6 : 1.0;
    const sprintMult = _sprinting ? 1.55 : 1.0;
    const speed = state.speed * (state.buffs.speed_up ? 1.6 : 1.0) * sprintMult * slowMult;
    const fx    = -Math.sin(yaw);
    const fz    = -Math.cos(yaw);
    const rx    =  Math.cos(yaw);
    const rz    = -Math.sin(yaw);

    // Desired velocity from input (world-space)
    const targetVX = (fx * (-moveDir.z) + rx * moveDir.x) * speed;
    const targetVZ = (fz * (-moveDir.z) + rz * moveDir.x) * speed;

    // Smooth acceleration toward target; faster rate when inputting, slower when releasing
    const inputActive = (moveDir.x !== 0 || moveDir.z !== 0);
    const rate = inputActive ? ACCEL : DECEL;
    const k = 1 - Math.exp(-rate * dt); // frame-rate independent lerp
    _velX += (targetVX - _velX) * k;
    _velZ += (targetVZ - _velZ) * k;
    if (!inputActive && Math.hypot(_velX, _velZ) < 0.02) { _velX = 0; _velZ = 0; }

    pos.x += _velX * dt;
    pos.z += _velZ * dt;

    World.resolveCollision(pos, 0.45);

    // Strafe lean — smoothed camera roll so sidestepping feels weighty
    _strafeLean += (moveDir.x - _strafeLean) * (1 - Math.exp(-8 * dt));

    // Head bob — phase advances with actual speed, not wall-clock time, so it pauses when stuck
    const horizSpeed = Math.hypot(_velX, _velZ);
    const speedRatio = Math.min(horizSpeed / Math.max(state.speed, 0.001), 1.2);
    _bobPhase += horizSpeed * dt * 2.4;
    const bobY  = Math.sin(_bobPhase * 2) * 0.035 * speedRatio;
    const bobX  = Math.cos(_bobPhase)     * 0.020 * speedRatio;

    // Camera shake decay
    let shakeX = 0, shakeY = 0;
    if (_shakeT > 0) {
      _shakeT -= dt;
      const k2 = Math.max(0, _shakeT) * _shakeAmp;
      shakeX = (Math.random() - 0.5) * k2;
      shakeY = (Math.random() - 0.5) * k2;
      if (_shakeT <= 0) _shakeAmp = 0;
    }

    // FOV kick — smoothly interpolate toward target FOV for sprint juice
    const targetFov = _sprinting ? FOV_SPRINT : FOV_BASE;
    const fovK = 1 - Math.exp(-6 * dt);
    if (Math.abs(_fovCurrent - targetFov) > 0.05) {
      _fovCurrent += (targetFov - _fovCurrent) * fovK;
      _camera.fov = _fovCurrent;
      _camera.updateProjectionMatrix();
    }

    // Update camera
    _camera.position.set(pos.x + bobX + shakeX, pos.y + EYE_H + bobY + shakeY, pos.z);
    _camera.rotation.set(pitch, yaw, -_strafeLean * 0.035, "YXZ");

    // Time accumulator
    _t += dt;

    // Arm animation
    if (armGroup) {
      if (armSwing.active) {
        armSwing.t += dt;
        const pct = Math.min(armSwing.t / armSwing.duration, 1);
        if (armSwing.type === "cast") {
          // Pull back then thrust forward (staff / rod / orb)
          const pb  = pct < 0.3 ? pct / 0.3 : 0;
          const fwd = pct >= 0.3 ? (pct - 0.3) / 0.7 : 0;
          armGroup.position.set(ARM_BASE_X, ARM_BASE_Y - pb * 0.04, ARM_BASE_Z + pb * 0.07 - fwd * 0.14);
          armGroup.rotation.x = -pb * 0.25 + fwd * 0.5;
          armGroup.rotation.z = -pb * 0.1;
        } else if (armSwing.type === "thrown") {
          // Wind up upward then release forward (potion)
          const up  = pct < 0.45 ? pct / 0.45 : 0;
          const rel = pct >= 0.45 ? (pct - 0.45) / 0.55 : 0;
          armGroup.position.set(ARM_BASE_X, ARM_BASE_Y + up * 0.12, ARM_BASE_Z);
          armGroup.rotation.x = -up * 0.65 + rel * 0.3;
          armGroup.rotation.z = -up * 0.2 + rel * 0.1;
        } else if (armSwing.type === "stab") {
          // Quick forward thrust (dagger / fast blade)
          const thrust = Math.sin(pct * Math.PI);
          armGroup.position.set(ARM_BASE_X, ARM_BASE_Y, ARM_BASE_Z - thrust * 0.22);
          armGroup.rotation.x = thrust * 0.18;
          armGroup.rotation.z = 0;
        } else {
          // Wide arc sweep (sword / heavy melee)
          armGroup.position.set(ARM_BASE_X, ARM_BASE_Y, ARM_BASE_Z);
          armGroup.rotation.x = Math.sin(pct * Math.PI) * 0.58;
          armGroup.rotation.z = armSwing.dir * Math.sin(pct * Math.PI * 0.75) * 0.22;
        }
        if (pct >= 1) {
          armSwing.active = false;
          armSwing.t      = 0;
          armGroup.rotation.set(0, 0, 0);
          armGroup.position.set(ARM_BASE_X, ARM_BASE_Y, ARM_BASE_Z);
        }
      } else {
        // Idle / walk bob
        const walking = moveDir && (moveDir.x !== 0 || moveDir.z !== 0);
        const freq = walking ? 9 : 1.8;
        const amp  = walking ? 0.014 : 0.003;
        armGroup.position.set(ARM_BASE_X, ARM_BASE_Y + Math.sin(_t * freq) * amp, ARM_BASE_Z);
        armGroup.rotation.x = walking ? Math.sin(_t * 9) * 0.028 : 0;
        armGroup.rotation.z = 0;
      }
    }

    // Passive regen (base + ring)
    const hpRegen = state.hasRegenRing ? 4 : 1.2;
    state.hp = Math.min(state.maxHp, state.hp + hpRegen * dt);
    // Base MP regen always active
    state.mp = Math.min(state.maxMp, state.mp + 3 * dt);

    // Buff tick
    for (const key of Object.keys(state.buffs)) {
      state.buffs[key].duration -= dt;
      if (state.buffs[key].duration <= 0) delete state.buffs[key];
    }

    // Status effect tick
    for (const key of Object.keys(state.statusEffects)) {
      const eff = state.statusEffects[key];
      eff.duration -= dt;
      if (eff.dps && !window._devMode) {
        state.hp = Math.max(1, state.hp - eff.dps * dt);
      }
      if (eff.duration <= 0) delete state.statusEffects[key];
    }
  }

  // ---- Weapon equip ----
  function equipWeapon(itemId) {
    if (!ITEMS[itemId] || ITEMS[itemId].type !== "weapon") return;
    state.equippedWeapon = itemId;
    updateWeaponArm();
    UI.addLog("[System] Equipped: " + ITEMS[itemId].name);
  }

  // ---- Class ----
  function setClass(classId) {
    state.classId = classId;
    const cls = MAGIC_CLASSES[classId];
    if (!cls) return;
    const bumps = {
      sword_saint:{atk:18,def:10,str:8}, mage:{atk:8,def:3,int:12},
      summoner:{atk:10,def:6,int:8},     magic_engineer:{atk:12,def:12,dex:8},
      alchemist:{atk:10,def:6,int:8},    necromancer:{atk:12,def:4,int:10},
      enchanter:{atk:8,def:8,int:10},
      ranger:{atk:14,def:5,dex:12},      thief:{atk:12,def:4,dex:14},
      paladin:{atk:14,def:14,str:6},     monk:{atk:16,def:8,dex:10,str:4},
      dark_knight:{atk:22,def:8,str:10},
    };
    const b = bumps[classId] || {};
    state.atk  += b.atk  || 0; state.def  += b.def  || 0;
    state.str  += b.str  || 0; state.int  += b.int  || 0;
    state.dex  += b.dex  || 0;
    // Give class starting weapon
    Inventory.addItem(cls.startWeapon, 1);
    equipWeapon(cls.startWeapon);
    UI.addLog("[System] Class chosen: " + cls.name);
    UI.addLog("[System] Route: " + cls.route);
  }

  // ---- Skill unlock check ----
  function isSkillUnlocked(slotIndex) {
    if (!state.classId) return false;
    if (window._devMode) return true; // dev mode: all skills unlocked
    const unlockLvl = MAGIC_CLASSES[state.classId].unlockLevels[slotIndex];
    return state.level >= unlockLvl;
  }

  // ---- Stat allocation ----
  function allocateStat(stat) {
    if ((state.statPoints || 0) <= 0) return;
    state.statPoints--;
    switch (stat) {
      case "str": state.str++; state.atk += 2; break;
      case "int": state.int++; state.maxMp += 8; state.mp = Math.min(state.mp + 8, state.maxMp); break;
      case "dex": state.dex++; state.speed = Math.min(state.speed + 0.1, 9.5); break;
      case "vit": state.maxHp += 15; state.hp = Math.min(state.hp + 15, state.maxHp); state.def++; break;
    }
    UI.refreshCharPanel();
    UI.updateHUD();
  }

  // ---- XP / Level ----
  function setDifficulty(mode) { _difficulty = mode; }
  function getDifficulty() { return _difficulty; }

  function gainXP(amount) {
    const mult = DIFFICULTY_MULTS[_difficulty]?.xpRate || 1.0;
    const adjusted = Math.round(amount * mult);
    state.xp += adjusted;
    // Floating +XP indicator at center-bottom HUD for RPG feedback
    if (typeof Effects !== "undefined" && Effects.showEventText) {
      const now = performance.now();
      if (!window._lastXpFloat || now - window._lastXpFloat > 400) {
        window._lastXpFloat = now;
        Effects.showEventText("+" + adjusted + " XP", "#ffd700");
      }
    }
    const needed = XP_TABLE[state.level] || Infinity;
    if (state.xp >= needed && state.level < 100) {
      state.level++;
      state.xp -= needed;
      state.maxHp += 20; state.hp = state.maxHp;
      state.maxMp += 12; state.mp = state.maxMp;
      state.atk += 3; state.def += 1;
      state.statPoints = (state.statPoints || 0) + 3; // 3 points per level

      // Check if reached level 100 (can now prestige)
      const canAscend = state.level >= 100;
      const ascendMsg = canAscend ? " — Ready to ascend!" : "";

      // Grand level-up pillar of light
      const cls = state.classId ? MAGIC_CLASSES[state.classId] : null;
      Effects.levelUpPillar(_scene, pos.clone(), cls ? cls.color : "#1e90ff");
      Effects.screenFlash(cls ? cls.color : "#1e90ff", 0.45, 0.35);
      shakeCamera(0.18, 0.55);
      if (Effects.showEventText) Effects.showEventText("LEVEL " + state.level, "#ffd700");
      if (typeof SFX !== "undefined") SFX.play("levelup");
      UI.addLog("[System] Level Up! Now LV " + state.level + " — +3 stat points!" + ascendMsg, "gold");
      UI.setupSkillBar(state.classId); // re-check unlocks
      // Story beats tied to level thresholds
      if (typeof StoryManager !== "undefined") StoryManager.onLevelUp(state.level);
      // Autosave on level-up
      if (typeof SaveSystem !== "undefined") SaveSystem.save(true);
    }
  }

  // ---- Status effects ----
  function applyStatusEffect(type, duration, dps) {
    if (window._devMode) return;
    state.statusEffects[type] = { duration: duration, dps: dps || 0 };
  }

  function clearStatusEffect(type) {
    delete state.statusEffects[type];
  }

  // ---- Damage / Heal ----
  function takeDamage(amount) {
    if (!state.alive) return;
    if (window._devMode) return;
    if (_dodge.iframes) return;
    if (state.buffs.auto_block) {
      delete state.buffs.auto_block;
      UI.addLog("[System] Auto Shield blocked the attack!", "gold");
      return;
    }
    const mult = DIFFICULTY_MULTS[_difficulty]?.dmgTaken || 1.0;
    const adjusted = Math.round(amount * mult);
    state.hp = Math.max(0, state.hp - adjusted);
    Effects.screenFlash("#ff1744", 0.25, 0.12);
    // Camera shake scales with bite of the hit (relative to maxHp)
    const bite = Math.min(1, amount / Math.max(1, state.maxHp * 0.15));
    shakeCamera(0.06 + bite * 0.14, 0.28 + bite * 0.22);
    if (typeof SFX !== "undefined") SFX.play("hurt");
    if (state.hp <= 0) die();
  }

  function heal(amount) { state.hp = Math.min(state.maxHp, state.hp + amount); }
  function restoreMP(amt){ state.mp = Math.min(state.maxMp, state.mp + amt); }
  function spendMP(amt)  { if (window._devMode) return true; if (state.mp < amt) return false; state.mp -= amt; return true; }

  function triggerAttackAnim() {
    const weapDef   = state.equippedWeapon ? ITEMS[state.equippedWeapon] : null;
    const swingType = weapDef?.swingType || "melee";
    const speed     = weapDef?.speed || 0.35;
    let animType;
    if      (swingType === "projectile")              animType = "cast";
    else if (swingType === "thrown")                  animType = "thrown";
    else if (swingType === "melee" && speed < 0.38)   animType = "stab";
    else                                              animType = "melee";
    armSwing.active   = true;
    armSwing.t        = 0;
    armSwing.duration = speed;
    armSwing.type     = animType;
    armSwing.dir      = -armSwing.dir; // alternate swing direction for variety
  }

  function die() {
    state.alive = false;
    if (state.hasPhoenix) {
      state.hasPhoenix = false;
      setTimeout(() => {
        state.alive = true;
        state.hp = Math.floor(state.maxHp * 0.5);
        Effects.showEventText("[PHOENIX REVIVAL]", "#ff5722");
        UI.addLog("[System] Phoenix Pendant: you live again!", "gold");
        pos.set(0, 0, 8);
      }, 1500);
      return;
    }
    Effects.showEventText("[YOU DIED]", "#ff1744");
    UI.addLog("[System] You have fallen.", "error");
    setTimeout(() => {
      state.alive = true;
      state.hp = Math.floor(state.maxHp * 0.3);
      state.mp = Math.floor(state.maxMp * 0.3);
      pos.set(0, 0, 8);
      UI.addLog("[System] Respawned at the castle gate.");
    }, 3000);
  }

  // ---- Camera shake (public) ----
  function shakeCamera(amp, dur) {
    _shakeAmp = Math.max(_shakeAmp, amp || 0.1);
    _shakeT   = Math.max(_shakeT,   dur || 0.25);
  }
  function isSprinting() { return _sprinting; }

  // ---- Getters ----
  function getPosition()  { return pos.clone(); }
  function getPosRef()    { return pos; }
  function getYaw()       { return yaw; }
  function getPitch()     { return pitch; }
  function getFacing()    { return new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)).normalize(); }
  // 3D aim direction including vertical pitch — used for aimable ranged attacks
  function getAimDirection() {
    const cp = Math.cos(pitch);
    return new THREE.Vector3(-Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp).normalize();
  }
  function getEyePosition() {
    return new THREE.Vector3(pos.x, pos.y + EYE_H, pos.z);
  }
  function setPosition(x, z) { pos.set(x, 0, z); }
  function getState()     { return state; }

  // ---- Prestige system ----
  function getPrestigeLevel() { return state.prestigeLevel || 0; }
  function getPrestigeMultiplier() {
    if (typeof PrestigeSystem === "undefined") return 1.0;
    return PrestigeSystem.getPrestigeMultiplier(state.prestigeLevel || 0);
  }
  function setPrestige(level) {
    state.prestigeLevel = Math.max(0, level);
  }

  // ---- Appearance ----
  function setAppearance(partial) {
    state.appearance = Object.assign({}, state.appearance, partial || {});
    // Skin tone directly drives arm material — rebuild to reflect it
    if (partial && ("skin" in partial)) rebuildArm();
  }
  function getAppearance() { return state.appearance; }

  return {
    buildArm, rebuildArm, update, applyMouseLook,
    setAppearance, getAppearance,
    equipWeapon, setClass, isSkillUnlocked, gainXP,
    takeDamage, heal, restoreMP, spendMP, triggerAttackAnim,
    startDodge, isDodging, shakeCamera, isSprinting,
    applyStatusEffect, clearStatusEffect,
    setDifficulty, getDifficulty,
    getPosition, getPosRef, getYaw, getPitch, getFacing, getAimDirection, getEyePosition,
    setPosition, getState, updateWeaponArm,
    allocateStat,
    getPrestigeLevel, getPrestigeMultiplier, setPrestige,
  };
})();
