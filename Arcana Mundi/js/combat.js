// ============================================================
// combat.js -- weapon attacks, targeting system, time slow, skills
// ============================================================

const Combat = (() => {
  let _scene = null;

  // ---- Targeting state ----
  const Targeting = {
    active:     false,
    skillIndex: -1,
    point:      new THREE.Vector3(),
    raycaster:  null,
    groundPlane: null,
    ringColor:  "#1e90ff",
    ringRadius: 1.6,  // visible cursor ring size
    maxRange:   8,    // max distance from player the cursor can be placed
  };

  let _attackCooldown = 0;

  function init(scene) {
    _scene = scene;
    Targeting.raycaster   = new THREE.Raycaster();
    Targeting.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  }

  // ---- Basic attack (Space / LMB in normal mode) ----
  function basicAttack() {
    const pState = Player.getState();
    if (!pState.alive || _attackCooldown > 0) return;
    const weapDef = ITEMS[pState.equippedWeapon];
    if (!weapDef) return;

    _attackCooldown = weapDef.speed || 0.5;
    Player.triggerAttackAnim();
    if (typeof SFX !== "undefined") SFX.play(weapDef.swingType === "projectile" ? "cast" : "swing");

    if (weapDef.swingType === "thrown") {
      // ---- Thrown potion (aimable — uses camera pitch) ----
      const start = Player.getEyePosition();
      const aim   = Player.getAimDirection();
      Effects.spawnProjectile(_scene, start, aim, weapDef.color || "#ff4040", 16, weapDef.range, (hitPos) => {
        Effects.aoeRing(_scene, hitPos, 2.0, weapDef.color || "#ff4040", 0.4);
        Effects.alchemistSplash(_scene, hitPos, weapDef.color || "#ff4040");
        hitNear(hitPos, 2.0, weapDef.atk * 1.5);
        Inventory.removeItem(pState.equippedWeapon, 1);
        if (!Inventory.hasItem(pState.equippedWeapon)) {
          pState.equippedWeapon = null;
          Player.updateWeaponArm();
          UI.addLog("[System] Out of potions!", "error");
        }
      });

    } else if (weapDef.swingType === "projectile") {
      // ---- Staff / rod: fires a projectile in the camera's 3D aim direction ----
      const start = Player.getEyePosition();
      const aim   = Player.getAimDirection();
      const dmg   = pState.atk + (weapDef.atk || 0);
      const cls   = pState.classId ? MAGIC_CLASSES[pState.classId] : null;
      Effects.spawnProjectile(_scene, start, aim, weapDef.color || "#aaaaaa", 22, weapDef.range, (hitPos) => {
        hitNear(hitPos, 1.4, dmg);
        if (cls && pState.classId === "alchemist") Effects.alchemistSplash(_scene, hitPos, cls.color);
        else if (cls) Effects.aoeRing(_scene, hitPos, 1.2, cls.color, 0.22);
      });

    } else {
      // ---- Melee: aimable — raycast through crosshair to find a lock-on target ----
      const pPos    = Player.getPosition();
      const yaw     = Player.getYaw();
      const fX      = -Math.sin(yaw), fZ = -Math.cos(yaw);
      const range   = weapDef.range || 2.2;
      const dmgBase = pState.atk + (weapDef.atk || 0);
      const fwdPt   = pPos.clone().addScaledVector(new THREE.Vector3(fX, 0, fZ), range * 0.5);
      Effects.aoeRing(_scene, fwdPt, 1.2, weapDef.color || "#aaaaaa", 0.18);

      // Class-specific melee attack visuals
      const cls = pState.classId ? MAGIC_CLASSES[pState.classId] : null;
      if (cls) {
        switch (pState.classId) {
          case "sword_saint":    Effects.swordSlash(_scene, pPos, yaw, cls.color); break;
          case "necromancer":    Effects.deathBurst(_scene, fwdPt, cls.color); break;
          case "magic_engineer": Effects.screenFlash(cls.color, 0.06, 0.06); break;
          case "enchanter":      Effects.selfBuffEffect(_scene, fwdPt, cls.color); break;
        }
      }

      let hit = false;
      for (const m of Monsters.getInstances()) {
        if (!m.alive) continue;
        const dx  = m.mesh.position.x - pPos.x;
        const dz  = m.mesh.position.z - pPos.z;
        const dist = Math.sqrt(dx*dx + dz*dz);
        if (dist < range && dist > 0.01) {
          const dot = (dx/dist)*fX + (dz/dist)*fZ;
          if (dot > 0.35) {
            // Crit: base 5% + DEX scaling (capped at 35%), 1.8× damage
            const critChance = Math.min(0.35, 0.05 + (pState.dex || 0) * 0.01);
            const isCrit = Math.random() < critChance;
            let dmg = Math.max(1, dmgBase - (m.def.def || 0));
            if (isCrit) dmg = Math.round(dmg * 1.8);
            // Back-hit bonus: +15% if enemy is facing away (player behind enemy forward)
            Monsters.hit(m, dmg, _scene, { crit: isCrit });
            if (isCrit) Player.shakeCamera && Player.shakeCamera(0.09, 0.18);
            hit = true;
          }
        }
      }
      if (hit) {
        // Hit-stop: brief micro-slow for impactful feedback, plus a tiny screen kick
        window._timeScale = 0.35;
        setTimeout(() => { window._timeScale = 1.0; }, 45);
        if (Player.shakeCamera) Player.shakeCamera(0.05, 0.12);
      } else {
        UI.addLog("[System] Attack missed.");
      }
    }
  }

  // ---- Skill activation (1-4) ----
  function requestSkill(slotIndex) {
    const pState = Player.getState();
    if (!pState.alive || !pState.classId) return;
    if (!Player.isSkillUnlocked(slotIndex)) {
      const need = MAGIC_CLASSES[pState.classId].unlockLevels[slotIndex];
      UI.addLog("[System] Skill locked. Requires LV " + need + ".", "error");
      return;
    }
    if (pState.skillCooldowns[slotIndex] > 0) {
      UI.addLog("[System] Skill on cooldown.");
      return;
    }
    const skill = MAGIC_CLASSES[pState.classId].skills[slotIndex];
    if (pState.mp < skill.mp) {
      UI.addLog("[System] Not enough MP.", "error");
      return;
    }

    if (NEEDS_TARGETING.has(skill.effect)) {
      // Enter targeting mode — ring radius is the hard cast range
      Targeting.active     = true;
      Targeting.skillIndex = slotIndex;
      Targeting.ringColor  = MAGIC_CLASSES[pState.classId].color;
      // Hard-cap every targeted ability's range — visible ring === max cast distance
      Targeting.ringRadius = Math.max(2, Math.min(skill.range * 0.45, 9));
      Effects.showTargetRing(_scene, Targeting.ringRadius, Targeting.ringColor);
      document.getElementById("targeting-hint").classList.add("visible");
      Input.releaseLock();
      window._timeScale = 0.15; // TIME SLOW
    } else {
      // Non-targeted (self-buffs, melee arc) — inherently range-limited to player
      executeSkillDirect(slotIndex, Player.getPosition(), Player.getYaw());
    }
  }

  // ---- Confirm targeting ----
  function confirmTarget(targetPoint) {
    if (!Targeting.active) return;
    const slotIndex = Targeting.skillIndex;
    Targeting.active = false;
    Effects.removeTargetRing();
    document.getElementById("targeting-hint").classList.remove("visible");
    window._timeScale = 1.0; // restore time
    Input.requestLock();

    // Clamp target to the skill's max range from the player
    const pPos  = Player.getPosition();
    const toTgt = new THREE.Vector3(targetPoint.x - pPos.x, 0, targetPoint.z - pPos.z);
    const dist  = toTgt.length();
    if (dist > Targeting.ringRadius) {
      toTgt.normalize().multiplyScalar(Targeting.ringRadius);
      targetPoint = new THREE.Vector3(pPos.x + toTgt.x, 0, pPos.z + toTgt.z);
    }

    executeSkillAtPoint(slotIndex, targetPoint.clone());
  }

  function cancelTargeting() {
    Targeting.active = false;
    Effects.removeTargetRing();
    document.getElementById("targeting-hint").classList.remove("visible");
    window._timeScale = 1.0;
    Input.requestLock();
    UI.addLog("[System] Targeting cancelled.");
  }

  // Update targeting ring to follow cursor (clamped to skill range)
  function updateTargeting(camera, mouseX, mouseY, rendererEl) {
    if (!Targeting.active) return;
    const rect = rendererEl.getBoundingClientRect();
    const mx   = ((mouseX - rect.left) / rect.width)  * 2 - 1;
    const my   = -((mouseY - rect.top) / rect.height) * 2 + 1;
    Targeting.raycaster.setFromCamera({ x: mx, y: my }, camera);
    const hit = new THREE.Vector3();
    Targeting.raycaster.ray.intersectPlane(Targeting.groundPlane, hit);
    if (hit) {
      // Hard clamp the cursor to the skill's max range so aim never overshoots
      const pPos = Player.getPosition();
      const dx = hit.x - pPos.x;
      const dz = hit.z - pPos.z;
      const dist = Math.sqrt(dx*dx + dz*dz);
      const maxR = Targeting.ringRadius;
      if (dist > maxR && dist > 0.001) {
        const k = maxR / dist;
        hit.x = pPos.x + dx * k;
        hit.z = pPos.z + dz * k;
      }
      Targeting.point.copy(hit);
      Effects.moveTargetRing(hit.x, hit.z);
    }
  }

  // ---- Execute skill without targeting (self-buffs etc.) ----
  function executeSkillDirect(slotIndex, pPos, facing) {
    const pState = Player.getState();
    const skill  = MAGIC_CLASSES[pState.classId].skills[slotIndex];
    if (!Player.spendMP(skill.mp)) return;
    pState.skillCooldowns[slotIndex] = skill.cd;
    Effects.skillFlash(skill.name, MAGIC_CLASSES[pState.classId].color);
    // Casting circle under the player
    Effects.castingCircle(_scene, pPos, MAGIC_CLASSES[pState.classId].color, 1.6);
    UI.addLog("[System] " + skill.name + " activated.");
    UI.updateSkillCooldowns();

    const cls = MAGIC_CLASSES[pState.classId];
    const rawDmg = skill.dmgMult * pState.atk;

    switch (skill.effect) {
      case "self_buff": {
        Effects.selfBuffEffect(_scene, pPos, cls.color);
        if (skill.id === "mana_surge") {
          Player.restoreMP(pState.maxMp * 0.6);
          pState.buffs["speed_up"] = { duration: 6 };
          UI.addLog("[System] MP restored. Speed boosted for 6s.", "gold");
        } else {
          pState.buffs["atk_up"] = { duration: 8, mult: 1.35 };
          pState.atk = Math.floor(pState.atk * 1.35);
          UI.addLog("[System] ATK boosted for 8s.", "gold");
          setTimeout(() => { pState.atk = Math.floor(pState.atk / 1.35); delete pState.buffs["atk_up"]; }, 8000);
        }
        break;
      }
      case "barrier": {
        Effects.selfBuffEffect(_scene, pPos, cls.color);
        Effects.aoeRing(_scene, pPos, 2.5, cls.color, 1.2);
        pState.buffs["auto_block"] = { duration: 15 };
        UI.addLog("[System] Barrier raised. Next hit blocked.", "gold");
        break;
      }
      case "utility": {
        Effects.selfBuffEffect(_scene, pPos, cls.color);
        const mpAmt = 40;
        Player.restoreMP(mpAmt);
        Effects.spawnHealNumber(pPos.clone(), mpAmt);
        UI.addLog("[System] Transmute: +" + mpAmt + " MP", "green");
        break;
      }
      case "aoe_heal": {
        const healAmt = Math.floor(Math.abs(skill.dmgMult) * pState.int);
        Player.heal(healAmt);
        Effects.spawnHealNumber(pPos.clone(), healAmt);
        Effects.selfBuffEffect(_scene, pPos, cls.color);
        UI.addLog("[System] Healing mist: +" + healAmt + " HP", "green");
        break;
      }
      case "melee_arc": {
        Effects.aoeRing(_scene, pPos, skill.range, cls.color, 0.35);
        hitNearFacing(pPos, facing, skill.range, rawDmg, 1.3);
        break;
      }
    }
  }

  // ---- Execute skill AT a ground target point ----
  function executeSkillAtPoint(slotIndex, targetPoint) {
    const pState = Player.getState();
    const skill  = MAGIC_CLASSES[pState.classId].skills[slotIndex];
    if (!Player.spendMP(skill.mp)) return;
    pState.skillCooldowns[slotIndex] = skill.cd;
    Effects.skillFlash(skill.name, MAGIC_CLASSES[pState.classId].color);
    // Casting circle under the player
    Effects.castingCircle(_scene, Player.getPosition(), MAGIC_CLASSES[pState.classId].color, 1.6);
    UI.addLog("[System] " + skill.name);
    UI.updateSkillCooldowns();

    const cls    = MAGIC_CLASSES[pState.classId];
    const pPos   = Player.getPosition();
    const rawDmg = skill.dmgMult * pState.atk;
    const dirToTarget = targetPoint.clone().sub(pPos).setY(0).normalize();

    switch (skill.effect) {
      case "projectile": {
        const tp = targetPoint.clone();
        if (skill.id === "fire_bolt") {
          // Mage: fire bolt descends from the sky
          Effects.skyFireBolt(_scene, tp, cls.color);
          setTimeout(() => hitNear(tp, 2.5, rawDmg), 560);  // delay matches descent

        } else if (skill.id === "acid_flask") {
          // Alchemist: thrown corrosive flask with glass shatter
          const start = pPos.clone(); start.y = 1.5;
          const travelDist = Math.max(1.5, new THREE.Vector2(tp.x - pPos.x, tp.z - pPos.z).length());
          Effects.spawnProjectile(_scene, start, dirToTarget, cls.color, 16, travelDist, () => {
            Effects.alchemistSplash(_scene, tp, cls.color);
            hitNear(tp, 2.2, rawDmg);
          });

        } else {
          // Default: horizontal projectile
          const start = pPos.clone(); start.y = 1.5;
          const travelDist = Math.max(1.5, new THREE.Vector2(tp.x - pPos.x, tp.z - pPos.z).length());
          Effects.spawnProjectile(_scene, start, dirToTarget, cls.color, 18, travelDist, () => {
            Effects.magicCircle(_scene, tp, 2.2, cls.color, 0.65);
            hitNear(tp, 2.0, rawDmg);
          });
        }
        break;
      }
      case "chain": {
        const chainRadius = Math.min(skill.range * 0.6, 12);
        let targets = [...Monsters.getInstances()].filter(m => m.alive
          && m.mesh.position.distanceTo(targetPoint) < chainRadius);
        targets.sort((a,b) => a.mesh.position.distanceTo(targetPoint) - b.mesh.position.distanceTo(targetPoint));
        targets = targets.slice(0, 3);
        // Magic circle at origin, lightning arcs chain between hit enemies
        Effects.magicCircle(_scene, targetPoint, 2.5, cls.color, 0.60);
        let prev = targetPoint.clone(); prev.y = 0.5;
        for (const t of targets) {
          Monsters.hit(t, Math.max(1, rawDmg - (t.def.def||0)), _scene);
          const tPos = t.mesh.position.clone(); tPos.y = 0.5;
          Effects.lightning(_scene, prev.clone(), tPos.clone(), cls.color, 0.45);
          Effects.aoeRing(_scene, t.mesh.position.clone(), 1.0, cls.color, 0.28);
          prev = tPos;
        }
        Effects.screenFlash(cls.color, 0.20, 0.14);
        break;
      }
      case "aoe_circle": {
        const radius = Math.min(skill.range * 0.5, 9);
        Effects.magicCircle(_scene, targetPoint, radius, cls.color, 0.85);
        hitNear(targetPoint, radius, rawDmg);
        Effects.selfBuffEffect(_scene, pPos, cls.color);
        break;
      }
      case "aoe_big": {
        const radius = Math.min(skill.range * 0.55, 12);
        Effects.magicCircle(_scene, targetPoint, radius, cls.color, 1.40);
        Effects.screenFlash(cls.color, 0.40, 0.28);
        Effects.showEventText("[" + skill.name.toUpperCase() + "]", cls.color);
        // Slight delay so circle appears before damage applies
        setTimeout(() => hitNear(targetPoint, radius, rawDmg), 120);
        break;
      }
      case "dash_line": {
        const half = pPos.clone().lerp(targetPoint, 0.55);
        Player.getPosRef().set(half.x, 0, half.z);
        for (const m of Monsters.getInstances()) {
          if (!m.alive) continue;
          const lineClosest = closestPointOnSegment(m.mesh.position, pPos, half);
          if (lineClosest.distanceTo(m.mesh.position) < 1.4) {
            Monsters.hit(m, Math.max(1, rawDmg - (m.def.def||0)), _scene);
          }
        }
        Effects.magicCircle(_scene, half, 2.0, cls.color, 0.45);
        break;
      }
      case "summon": {
        Effects.magicCircle(_scene, targetPoint, 3.0, cls.color, 0.90);
        Effects.deathBurst(_scene, targetPoint, cls.color);
        if (skill.id === "summon_wolf") {
          // Summoner: light blue shadow wolf — 120 HP, regens slowly
          _spawnAlly("summon_wolf", "shadow_wolf", targetPoint, 120, rawDmg, 7, 1.8, "#82b1ff");
          UI.addLog("[System] Shadow Wolf ally summoned!");
        } else if (skill.id === "summon_golem") {
          // Summoner: light blue stone golem tank — 280 HP
          _spawnAlly("summon_golem", "stone_golem", targetPoint, 280, rawDmg, 8, 2.5, "#82b1ff");
          UI.addLog("[System] Stone Golem ally summoned!");
        } else if (skill.id === "summon_king") {
          // Summoner: light blue lich king — 450 HP, fast attacks
          _spawnAlly("summon_king", "skeleton_king", targetPoint, 450, rawDmg, 10, 1.2, "#82b1ff");
          Effects.showEventText("[LICH KING SUMMONED]", "#82b1ff");
          UI.addLog("[System] Lich King summoned!");
        } else if (skill.id === "raise_dead") {
          // Necromancer: dark purple undead — rises at nearest corpse
          let spawnPos = targetPoint.clone();
          let best = null, bd = 12;
          for (const c of Monsters.getCorpses()) {
            if (c.looted) continue;
            const d = c.mesh.position.distanceTo(targetPoint);
            if (d < bd) { bd = d; best = c; }
          }
          if (best) spawnPos = best.mesh.position.clone();
          _spawnAlly("raise_dead", "skeleton_soldier", spawnPos, 90, rawDmg, 6, 2.2, "#9c27b0");
          UI.addLog("[System] Undead raised!");
        } else {
          _spawnAlly(skill.id, "skeleton_soldier", targetPoint, 80, rawDmg, 6, 2.0, cls.color);
          UI.addLog("[System] Ally summoned!");
        }
        break;
      }
      case "lifesteal": {
        Effects.magicCircle(_scene, targetPoint, 2.0, cls.color, 0.55);
        hitNear(targetPoint, skill.range * 0.4, rawDmg);
        const heal = Math.floor(rawDmg * 0.45);
        Player.heal(heal);
        Effects.spawnHealNumber(pPos.clone(), heal);
        Effects.selfBuffEffect(_scene, pPos, cls.color);
        break;
      }
      case "debuff": {
        const nearest = getNearestTo(targetPoint, skill.range * 0.5);
        if (nearest) {
          nearest.def.def = Math.max(0, (nearest.def.def||0) - 15);
          Effects.magicCircle(_scene, nearest.mesh.position, 1.8, cls.color, 0.55);
          UI.addLog("[System] " + nearest.def.name + " weakened! DEF -15.");
        }
        break;
      }
      case "turret": {
        Effects.aoeRing(_scene, targetPoint, 1.2, cls.color, 0.5);
        _spawnTurret(targetPoint, rawDmg, 8, 1.5, cls.color);
        UI.addLog("[System] Turret deployed! (30s)");
        break;
      }
      case "trap": {
        Effects.aoeRing(_scene, targetPoint, 1.8, cls.color, 0.6);
        _spawnTrap(targetPoint, rawDmg, 1.8, cls.color);
        UI.addLog("[System] Arcane Mine planted!");
        break;
      }
    }
  }

  // ---- Helpers ----
  function hitNear(pos, radius, rawDmg) {
    for (const m of Monsters.getInstances()) {
      if (!m.alive) continue;
      if (m.mesh.position.distanceTo(pos) <= radius) {
        Monsters.hit(m, Math.max(1, Math.floor(rawDmg - (m.def.def||0))), _scene);
      }
    }
  }

  function hitNearFacing(pos, yaw, range, rawDmg, arcAngle) {
    const fX = -Math.sin(yaw), fZ = -Math.cos(yaw);
    const cosThresh = Math.cos(arcAngle);
    for (const m of Monsters.getInstances()) {
      if (!m.alive) continue;
      const dx = m.mesh.position.x - pos.x, dz = m.mesh.position.z - pos.z;
      const dist = Math.sqrt(dx*dx + dz*dz);
      if (dist > range || dist < 0.01) continue;
      const dot = (dx/dist)*fX + (dz/dist)*fZ;
      if (dot >= cosThresh) Monsters.hit(m, Math.max(1, Math.floor(rawDmg - (m.def.def||0))), _scene);
    }
  }

  function getNearestTo(pos, maxDist) {
    let best = null, bd = maxDist;
    for (const m of Monsters.getInstances()) {
      if (!m.alive) continue;
      const d = m.mesh.position.distanceTo(pos);
      if (d < bd) { bd = d; best = m; }
    }
    return best;
  }

  function closestPointOnSegment(p, a, b) {
    const ab = b.clone().sub(a);
    const t  = Math.max(0, Math.min(1, p.clone().sub(a).dot(ab) / ab.lengthSq()));
    return a.clone().addScaledVector(ab, t);
  }

  // ---- Allies / Turrets / Traps ----
  const _allies = [];

  // Turret mesh — a mechanical structure, not a creature
  function _buildTurretMesh(color) {
    const g   = new THREE.Group();
    const col = new THREE.Color(color);
    const mat = new THREE.MeshLambertMaterial({ color: col });
    const glow = new THREE.MeshLambertMaterial({ color: col, emissive: col, emissiveIntensity: 0.7 });
    const base    = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.56, 0.40, 8), mat);
    base.position.y = 0.20;
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.36, 0.54), mat);
    housing.position.y = 0.58;
    const barrel   = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.60, 6), glow);
    barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0.62, -0.44);
    const muzzle   = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.07, 0.12, 6), glow);
    muzzle.rotation.x = Math.PI / 2; muzzle.position.set(0, 0.62, -0.78);
    const vaneL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.20), mat);
    vaneL.position.set(-0.32, 0.62, 0);
    const vaneR = vaneL.clone(); vaneR.position.x = 0.32;
    const light   = new THREE.PointLight(col, 1.0, 7);
    light.position.y = 1.0;
    g.add(base, housing, barrel, muzzle, vaneL, vaneR, light);
    return g;
  }

  // Trap mesh — a rune disc on the ground
  function _buildTrapMesh(color) {
    const g   = new THREE.Group();
    const col = new THREE.Color(color);
    const glow = new THREE.MeshLambertMaterial({ color: col, emissive: col, emissiveIntensity: 0.8 });
    const disc  = new THREE.Mesh(new THREE.CylinderGeometry(0.60, 0.60, 0.06, 14), glow);
    disc.position.y = 0.03;
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.60, 0.055, 6, 18), glow);
    ring1.rotation.x = Math.PI / 2; ring1.position.y = 0.06;
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.040, 6, 14), glow);
    ring2.rotation.x = Math.PI / 2; ring2.position.y = 0.07;
    const light = new THREE.PointLight(col, 0.6, 3.5);
    light.position.y = 0.3;
    g.add(disc, ring1, ring2, light);
    return g;
  }

  // HP bar DOM element for allies
  function _makeAllyHPBar(label, fillColor) {
    const wrap = document.createElement("div");
    wrap.className = "monster-hp-bar";
    const fill = document.createElement("div");
    fill.className = "monster-hp-fill";
    fill.style.cssText = "width:100%;background:" + fillColor + ";transition:none";
    const name = document.createElement("div");
    name.className = "monster-hp-name";
    name.textContent = label;
    wrap.appendChild(fill);
    wrap.appendChild(name);
    document.body.appendChild(wrap);
    return { hpBar: wrap, hpFill: fill };
  }

  function _removeAlly(a, i) {
    Effects.deathBurst(_scene, a.mesh.position.clone(), a.classColor);
    _scene.remove(a.mesh);
    if (a.hpBar) { a.hpBar.style.display = "none"; document.body.removeChild(a.hpBar); }
    _allies.splice(i, 1);
  }

  function _updateAllyHPBar(a, camera, renderer) {
    if (!a.hpBar || !camera || !renderer) return;
    const wp = a.mesh.position.clone();
    wp.y += 1.8;
    wp.project(camera);
    const hw = renderer.domElement.clientWidth  / 2;
    const hh = renderer.domElement.clientHeight / 2;
    const sx = ( wp.x + 1) * hw;
    const sy = (-wp.y + 1) * hh;
    if (wp.z > 1 || sx < 0 || sx > hw*2 || sy < 0 || sy > hh*2) {
      a.hpBar.style.display = "none";
    } else {
      a.hpBar.style.display = "block";
      a.hpBar.style.left   = (sx - 28) + "px";
      a.hpBar.style.top    = sy + "px";
      a.hpFill.style.width = ((a.hp / a.maxHp) * 100) + "%";
    }
  }

  // Per-skill attack visual — each summon type looks distinct
  function _doAllyAttackEffect(a, targetPos) {
    switch (a.skillId) {
      case "summon_wolf":
        // Fast claw-swipe ring close to target
        Effects.aoeRing(_scene, targetPos, 0.9, a.classColor, 0.16);
        break;
      case "summon_golem":
        // Ground slam — large ring + screen jolt
        Effects.aoeRing(_scene, targetPos, 1.8, a.classColor, 0.28);
        Effects.screenFlash(a.classColor, 0.06, 0.05);
        break;
      case "summon_king":
        // Bone spell — magic circle
        Effects.magicCircle(_scene, targetPos, 1.3, a.classColor, 0.30);
        break;
      case "raise_dead":
        // Death drain — miniature death burst
        Effects.deathBurst(_scene, targetPos, a.classColor);
        break;
      case "deploy_turret": {
        // Rotate the turret body to face its target
        const dx = targetPos.x - a.mesh.position.x;
        const dz = targetPos.z - a.mesh.position.z;
        a.mesh.rotation.y = Math.atan2(dx, dz) + Math.PI;
        // Energy bolt from turret barrel to target
        const from = a.mesh.position.clone(); from.y = 0.68;
        const to   = targetPos.clone(); to.y = 0.9;
        const dir  = to.clone().sub(from).normalize();
        const dist = a.mesh.position.distanceTo(targetPos) + 0.5;
        Effects.spawnProjectile(_scene, from, dir, a.classColor, 26, dist, () => {
          Effects.aoeRing(_scene, to, 0.5, a.classColor, 0.14);
        });
        break;
      }
      default:
        Effects.aoeRing(_scene, targetPos, 0.9, a.classColor, 0.22);
    }
  }

  // Spawn a monster-model ally (summoner / necromancer)
  function _spawnAlly(skillId, typeKey, pos, hp, dmg, range, interval, classColor) {
    const mesh = Monsters.buildAllyMesh(typeKey, classColor);
    mesh.position.set(pos.x, 0, pos.z);
    _scene.add(mesh);
    const label = skillId === "raise_dead" ? "Undead" :
                  typeKey  === "shadow_wolf"   ? "Wolf Ally"  :
                  typeKey  === "stone_golem"   ? "Golem Ally" : "King Ally";
    const { hpBar, hpFill } = _makeAllyHPBar(label, classColor);
    _allies.push({
      mesh, type: "ally", skillId, typeKey, classColor,
      hp, maxHp: hp,
      hpRegen: hp * 0.018,  // slow HP regen — 1.8% max HP/s
      attackTimer: 0, attackInterval: interval,
      attackRange: range, dmg,
      damageTimer: 0,
      hpBar, hpFill,
    });
  }

  // Spawn an engineer turret (custom mesh)
  function _spawnTurret(pos, dmg, range, interval, classColor) {
    const mesh = _buildTurretMesh(classColor);
    // Clamp placement so the turret can't spawn inside a wall
    const safe = new THREE.Vector3(pos.x, 0, pos.z);
    if (typeof World !== "undefined" && World.resolveCollision) {
      World.resolveCollision(safe, 0.7);
    }
    mesh.position.set(safe.x, 0, safe.z);
    _scene.add(mesh);
    const hp = 150;
    const { hpBar, hpFill } = _makeAllyHPBar("Turret", "#ff9800");
    _allies.push({
      mesh, type: "turret", skillId: "deploy_turret", classColor,
      hp, maxHp: hp,
      hpRegen: 0,  // turrets don't regenerate
      attackTimer: 0, attackInterval: interval,
      attackRange: range, dmg,
      damageTimer: 0,
      hpBar, hpFill,
    });
  }

  // Spawn a proximity mine (custom mesh)
  function _spawnTrap(pos, dmg, triggerRadius, classColor) {
    const mesh = _buildTrapMesh(classColor);
    mesh.position.set(pos.x, 0, pos.z);
    _scene.add(mesh);
    _allies.push({
      mesh, type: "trap", skillId: "trap_mine", classColor,
      hp: 1, maxHp: 1, hpRegen: 0,
      trapDuration: 120,  // auto-expire after 2 minutes
      dmg, range: triggerRadius,
      attackTimer: 0, damageTimer: 0,
      hpBar: null, hpFill: null,
    });
  }

  function updateAllies(dt, camera, renderer) {
    const now = performance.now() / 1000;
    for (let i = _allies.length - 1; i >= 0; i--) {
      const a = _allies[i];

      // ---- Trap ----
      if (a.type === "trap") {
        a.trapDuration -= dt;
        if (a.trapDuration <= 0) { _removeAlly(a, i); continue; }
        let triggered = false;
        for (const m of Monsters.getInstances()) {
          if (!m.alive) continue;
          if (m.mesh.position.distanceTo(a.mesh.position) < a.range) { triggered = true; break; }
        }
        if (triggered) {
          Effects.magicCircle(_scene, a.mesh.position.clone(), a.range * 2.4, a.classColor, 0.75);
          Effects.screenFlash(a.classColor, 0.34, 0.22);
          hitNear(a.mesh.position, a.range * 2.2, a.dmg);
          UI.addLog("[System] Arcane Mine detonated!");
          _removeAlly(a, i);
        }
        continue;
      }

      // ---- HP regen ----
      if (a.hpRegen > 0) a.hp = Math.min(a.maxHp, a.hp + a.hpRegen * dt);

      // ---- Monsters damage this ally when in melee range ----
      a.damageTimer = Math.max(0, a.damageTimer - dt);
      if (a.damageTimer <= 0) {
        for (const m of Monsters.getInstances()) {
          if (!m.alive) continue;
          const mDist = m.mesh.position.distanceTo(a.mesh.position);
          if (mDist < 1.6 * (m.def.scale || 1)) {
            a.hp -= Math.max(1, m.def.atk * 0.5);
            a.damageTimer = 1.5;
            break;
          }
        }
      }

      // ---- Death check ----
      if (a.hp <= 0) {
        UI.addLog("[System] " + (a.type === "turret" ? "Turret" : "Ally") + " destroyed!", "error");
        _removeAlly(a, i);
        continue;
      }

      // ---- Auto-attack nearest enemy in range ----
      a.attackTimer -= dt;
      if (a.attackTimer <= 0) {
        a.attackTimer = a.attackInterval;
        const nearest = getNearestTo(a.mesh.position, a.attackRange);
        if (nearest) {
          const dmg = Math.max(1, Math.floor(a.dmg - (nearest.def.def || 0)));
          Monsters.hit(nearest, dmg, _scene);
          _doAllyAttackEffect(a, nearest.mesh.position.clone());
        }
      }

      // ---- Turret: smoothly track the nearest enemy even while on cooldown ----
      if (a.type === "turret") {
        const track = getNearestTo(a.mesh.position, a.attackRange * 1.2);
        if (track) {
          const dx = track.mesh.position.x - a.mesh.position.x;
          const dz = track.mesh.position.z - a.mesh.position.z;
          const targetAngle = Math.atan2(dx, dz) + Math.PI;
          let delta = targetAngle - a.mesh.rotation.y;
          while (delta >  Math.PI) delta -= Math.PI * 2;
          while (delta < -Math.PI) delta += Math.PI * 2;
          a.mesh.rotation.y += delta * Math.min(1, dt * 6);
        }
      }

      // ---- Ally AI: move toward nearest enemy, or follow player ----
      if (a.type === "ally") {
        const nearestEnemy = getNearestTo(a.mesh.position, a.attackRange * 1.6);
        const target       = nearestEnemy ? nearestEnemy.mesh.position : Player.getPosition();
        const dx           = target.x - a.mesh.position.x;
        const dz           = target.z - a.mesh.position.z;
        const dist         = Math.sqrt(dx * dx + dz * dz);
        const minDist      = nearestEnemy ? 1.35 : 3.0; // stop when close enough
        if (dist > minDist + 0.1) {
          const moveSpd = a.typeKey === "shadow_wolf"  ? 2.8 :
                          a.typeKey === "stone_golem"  ? 0.7 :
                          a.typeKey === "skeleton_king"? 1.2 : 1.5;
          const norm = 1 / dist;
          a.mesh.position.x += dx * norm * moveSpd * dt;
          a.mesh.position.z += dz * norm * moveSpd * dt;
          // Smoothly rotate to face movement direction
          const targetAngle = a.typeKey === "shadow_wolf"
            ? Math.atan2(dx, dz) - Math.PI / 2
            : Math.atan2(dx, dz);
          let delta = targetAngle - a.mesh.rotation.y;
          while (delta >  Math.PI) delta -= Math.PI * 2;
          while (delta < -Math.PI) delta += Math.PI * 2;
          a.mesh.rotation.y += delta * Math.min(1, dt * 9);
        }
        // Idle bob (applied on top of movement position)
        a.mesh.position.y = Math.sin(now * 1.8 + i * 1.3) * 0.05;
      }

      // ---- HP bar ----
      _updateAllyHPBar(a, camera, renderer);
    }
  }

  // ---- Monster attacks player ----
  function monsterAttackPlayer(dt) {
    const pPos = Player.getPosition();
    for (const m of Monsters.getInstances()) {
      if (!m.alive || m.state !== "chase") continue;
      const dist = m.mesh.position.distanceTo(pPos);
      if (dist < 1.4 * m.def.scale) {
        m.attackTimer = (m.attackTimer || 1.5) - dt;
        if (m.attackTimer <= 0) {
          m.attackTimer = 1.5;
          const dmg = Math.max(1, m.def.atk - Player.getState().def);
          Player.takeDamage(dmg);
          UI.addLog("[System] " + m.def.name + " hit you for " + dmg + ".", "error");
        }
      }
    }
  }

  // ---- Cooldown tick ----
  function tickCooldowns(dt) {
    const cds = Player.getState().skillCooldowns;
    let   any = false;
    for (let i = 0; i < cds.length; i++) {
      if (cds[i] > 0) { cds[i] = Math.max(0, cds[i] - dt); any = true; }
    }
    if (any) UI.updateSkillCooldowns();
    _attackCooldown = Math.max(0, _attackCooldown - dt);
  }

  // ---- Nearby loot/NPC (F key) ----
  function checkInteractF() {
    const pPos = Player.getPosition();
    // Corpses
    for (const c of Monsters.getCorpses()) {
      if (c.looted) continue;
      if (c.mesh.position.distanceTo(pPos) < 2.5) {
        UI.showLootPanel(c);
        return;
      }
    }
    // NPCs
    for (const npc of World.npcObjects) {
      if (npc.position.distanceTo(pPos) < 2.8) {
        UI.showNPCDialog(npc.npcId);
        return;
      }
    }
  }

  function getActiveAllies() { return _allies; }

  return {
    init, basicAttack, requestSkill, confirmTarget, cancelTargeting,
    updateTargeting, monsterAttackPlayer, tickCooldowns, checkInteractF,
    updateAllies, Targeting, getActiveAllies,
  };
})();
