// ============================================================
// effects.js -- particles, flashes, targeting ring, skill FX
// ============================================================

const Effects = (() => {
  const particles   = [];
  const projectiles = [];
  let _scene = null;

  // Targeting ring
  let _ring  = null;
  let _ringLight = null;

  // Ambient mana particles
  const _ambientMeshes = [];
  const _ambientVels   = [];

  function init(scene) { _scene = scene; }

  // ---- Targeting ring ----
  function showTargetRing(scene, radius, color) {
    removeTargetRing();
    const col = parseInt(color.replace("#",""), 16);

    const geo = new THREE.RingGeometry(radius - 0.14, radius + 0.14, 48);
    const mat = new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, transparent: true, opacity: 0.90 });
    _ring = new THREE.Mesh(geo, mat);
    _ring.rotation.x = -Math.PI / 2;
    _ring.position.y  = 0.08;
    scene.add(_ring);

    // Inner detail ring
    const iGeo = new THREE.RingGeometry(radius * 0.55 - 0.07, radius * 0.55 + 0.07, 36);
    const iMat = new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, transparent: true, opacity: 0.55 });
    const inner = new THREE.Mesh(iGeo, iMat);
    inner.rotation.x = -Math.PI / 2;
    inner.position.y = 0.085;
    scene.add(inner);
    _ring.userData.inner = inner;

    // Rotating inner rune ring
    const runeGeo = new THREE.RingGeometry(radius * 0.78 - 0.04, radius * 0.78 + 0.04, 24);
    const runeMat = new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, transparent: true, opacity: 0.45 });
    const runeRing = new THREE.Mesh(runeGeo, runeMat);
    runeRing.rotation.x = -Math.PI / 2;
    runeRing.position.y = 0.082;
    scene.add(runeRing);
    _ring.userData.runeRing = runeRing;

    // 8 tick marks
    const ticks = [];
    for (let i = 0; i < 8; i++) {
      const a   = (i / 8) * Math.PI * 2;
      const pts = [
        new THREE.Vector3(Math.cos(a) * (radius - 0.32), 0, Math.sin(a) * (radius - 0.32)),
        new THREE.Vector3(Math.cos(a) * (radius + 0.32), 0, Math.sin(a) * (radius + 0.32)),
      ];
      const tMat = new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.7 });
      const tick = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), tMat);
      tick.position.y = 0.09;
      scene.add(tick);
      ticks.push(tick);
    }
    _ring.userData.ticks = ticks;

    // Center dot
    const dotGeo = new THREE.CircleGeometry(0.14, 10);
    const dotMat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.70, side: THREE.DoubleSide });
    const dot    = new THREE.Mesh(dotGeo, dotMat);
    dot.rotation.x = -Math.PI / 2;
    dot.position.y = 0.09;
    scene.add(dot);
    _ring.userData.dot = dot;

    _ringLight = new THREE.PointLight(col, 2.2, 7);
    _ringLight.position.y = 0.5;
    scene.add(_ringLight);
  }

  function moveTargetRing(x, z) {
    if (!_ring) return;
    _ring.position.set(x, 0.08, z);
    if (_ring.userData.dot)      _ring.userData.dot.position.set(x, 0.09, z);
    if (_ring.userData.inner)    _ring.userData.inner.position.set(x, 0.085, z);
    if (_ring.userData.runeRing) _ring.userData.runeRing.position.set(x, 0.082, z);
    if (_ring.userData.ticks) {
      for (const tick of _ring.userData.ticks) tick.position.set(x, 0.09, z);
    }
    if (_ringLight) _ringLight.position.set(x, 0.5, z);
    const t = performance.now() / 400;
    _ring.material.opacity = 0.75 + 0.25 * Math.sin(t);
    if (_ring.userData.inner)    _ring.userData.inner.rotation.y   += 0.030;
    if (_ring.userData.runeRing) _ring.userData.runeRing.rotation.y -= 0.020;
  }

  function removeTargetRing() {
    if (_ring) {
      if (_scene) {
        _scene.remove(_ring);
        if (_ring.userData.dot)      _scene.remove(_ring.userData.dot);
        if (_ring.userData.inner)    _scene.remove(_ring.userData.inner);
        if (_ring.userData.runeRing) _scene.remove(_ring.userData.runeRing);
        if (_ring.userData.ticks) {
          for (const tick of _ring.userData.ticks) _scene.remove(tick);
        }
      }
      _ring = null;
    }
    if (_ringLight) { if (_scene) _scene.remove(_ringLight); _ringLight = null; }
  }

  // ---- Screen flash ----
  function screenFlash(color, alpha, duration) {
    const el = document.getElementById("screen-flash");
    el.style.background = color;
    el.style.opacity    = alpha;
    setTimeout(() => {
      el.style.transition = "opacity " + duration + "s";
      el.style.opacity    = 0;
      setTimeout(() => { el.style.transition = ""; }, duration * 1000 + 50);
    }, 20);
  }

  // ---- Event text ----
  function showEventText(text, color) {
    const el = document.createElement("div");
    el.className = "event-text";
    el.style.color      = color || "#ffd700";
    el.style.textShadow = "0 0 40px " + (color || "#ffd700") + ", 0 0 80px " + (color || "#ffd700");
    el.textContent = text;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 2600);
  }

  // ---- Skill name flash ----
  function skillFlash(name, color) {
    const el = document.getElementById("skill-flash");
    el.textContent      = "[" + name.toUpperCase() + "]";
    el.style.color      = color || "#1e90ff";
    el.style.textShadow = "0 0 40px " + (color || "#1e90ff") + ", 0 0 80px " + (color || "#1e90ff");
    el.style.opacity    = 1;
    clearTimeout(el._t);
    el._t = setTimeout(() => {
      el.style.transition = "opacity 0.4s";
      el.style.opacity    = 0;
      setTimeout(() => { el.style.transition = ""; }, 450);
    }, 380);
  }

  // ---- Damage number ----
  function spawnDamageNumber(worldPos, damage, opts) {
    const el = document.createElement("div");
    const crit = opts && opts.crit;
    el.className = "dmg-number" + (crit ? " crit" : "");
    el.textContent = (crit ? "CRIT " : "") + "-" + Math.round(damage);
    el.style.left = "50%"; el.style.top = "40%";
    el._wp = worldPos.clone();
    // Stagger vertically so stacked hits don't overlap
    el._wp.y += 1.5 + Math.random() * 0.35;
    // Random horizontal kick
    el._kick = { x: (Math.random() - 0.5) * 24, t: 0 };
    if (crit) {
      el.style.color = "#ffd700";
      el.style.textShadow = "0 0 8px #ff8800, 0 0 2px #000";
      el.style.fontSize = "1.6rem";
      el.style.fontWeight = "900";
    }
    document.body.appendChild(el);
    setTimeout(() => { if (el.parentNode) el.remove(); }, crit ? 1400 : 1000);
  }

  function spawnHealNumber(worldPos, amount) {
    const el = document.createElement("div");
    el.className = "dmg-number heal";
    el.textContent = "+" + Math.round(amount);
    el.style.left = "50%"; el.style.top = "40%";
    el._wp = worldPos.clone();
    el._wp.y += 1.5;
    document.body.appendChild(el);
    setTimeout(() => { if (el.parentNode) el.remove(); }, 1000);
  }

  function projectDamageNumbers(camera, renderer) {
    const el = document.getElementsByClassName("dmg-number");
    for (let i = 0; i < el.length; i++) {
      const e = el[i];
      if (!e._wp) continue;
      // Float upward over lifetime for RPG-style pop
      e._wp.y += 0.018;
      if (e._kick) {
        e._kick.t += 1;
      }
      const v = e._wp.clone().project(camera);
      const x = ( v.x + 1) * renderer.domElement.clientWidth  / 2
              + (e._kick ? e._kick.x * Math.min(1, e._kick.t / 30) : 0);
      const y = (-v.y + 1) * renderer.domElement.clientHeight / 2;
      e.style.left = x + "px";
      e.style.top  = y + "px";
    }
  }

  // ---- Death burst ---- (shockwave + particles + flash light)
  function deathBurst(scene, pos, color) {
    const col = parseInt(color.replace("#",""), 16);
    const geo = new THREE.OctahedronGeometry(0.13, 0);
    const meshes = [], vels = [];

    for (let i = 0; i < 32; i++) {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
        color: i % 3 === 0 ? 0xffffff : col, transparent: true, opacity: 1,
      }));
      m.position.copy(pos); m.position.y += 0.5;
      scene.add(m); meshes.push(m);
      const spd = 4 + Math.random() * 9;
      const a   = (i / 32) * Math.PI * 2;
      const elev = Math.random() * Math.PI * 0.55;
      vels.push(new THREE.Vector3(
        Math.cos(a) * Math.cos(elev) * spd,
        Math.sin(elev) * spd + 3,
        Math.sin(a) * Math.cos(elev) * spd
      ));
    }

    // Shockwave ring
    const shockMat = new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, transparent: true, opacity: 0.90 });
    const shock    = new THREE.Mesh(new THREE.RingGeometry(0.05, 0.5, 40), shockMat);
    shock.rotation.x = -Math.PI / 2;
    shock.position.copy(pos); shock.position.y = 0.06;
    scene.add(shock);

    // Second outer shockwave (white)
    const shock2Mat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0.55 });
    const shock2    = new THREE.Mesh(new THREE.RingGeometry(0.05, 0.25, 40), shock2Mat);
    shock2.rotation.x = -Math.PI / 2;
    shock2.position.copy(pos); shock2.position.y = 0.07;
    scene.add(shock2);

    // Flash light
    const lgt = new THREE.PointLight(col, 10, 16);
    lgt.position.copy(pos); lgt.position.y += 1;
    scene.add(lgt);
    setTimeout(() => scene.remove(lgt), 700);

    const allMeshes = [...meshes, shock, shock2];

    particles.push({
      meshes: allMeshes, vels, life: 0.88, maxLife: 0.88, scene,
      onUpdate(dt, t) {
        const prog = 1 - t / this.maxLife;  // 0→1 as time passes
        for (let i = 0; i < meshes.length; i++) {
          vels[i].y -= 12 * dt;
          meshes[i].position.addScaledVector(vels[i], dt);
          meshes[i].scale.setScalar(Math.max(0.01, 1.0 - prog));
          meshes[i].material.opacity = 1.0 - prog;
        }
        shock.scale.setScalar(1 + prog * 7);
        shockMat.opacity = 0.90 * (1 - prog);
        shock2.scale.setScalar(1 + prog * 12);
        shock2Mat.opacity = 0.55 * (1 - prog);
      }
    });
  }

  // ---- Self buff — double helix spiral + pillar of light ----
  function selfBuffEffect(scene, pos, color) {
    const col = parseInt(color.replace("#",""), 16);
    const geo = new THREE.OctahedronGeometry(0.09, 0);
    const meshes = [];
    const count  = 20;
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col, transparent: true }));
      m.position.copy(pos);
      m.userData.a     = (i / count) * Math.PI * 2;
      m.userData.h     = 0;
      m.userData.layer = i % 2;  // two interleaved spirals
      scene.add(m); meshes.push(m);
    }

    // Vertical light pillar (open cylinder)
    const pillarMat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.55, side: THREE.DoubleSide });
    const pillar    = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.28, 3.2, 10, 1, true), pillarMat);
    pillar.position.copy(pos); pillar.position.y += 1.6;
    scene.add(pillar);

    // Flash light
    const lgt = new THREE.PointLight(col, 6, 10);
    lgt.position.copy(pos); lgt.position.y += 1;
    scene.add(lgt);
    setTimeout(() => scene.remove(lgt), 1300);

    const allMeshes = [...meshes, pillar];

    particles.push({
      meshes: allMeshes, vels: [], life: 1.2, maxLife: 1.2, scene,
      onUpdate(dt, t) {
        const prog = 1 - t / this.maxLife;
        for (let i = 0; i < meshes.length; i++) {
          const spd = meshes[i].userData.layer === 0 ? 4.8 : 3.5;
          meshes[i].userData.a += dt * spd;
          meshes[i].userData.h += dt * 2.6;
          const a   = meshes[i].userData.a;
          const h   = meshes[i].userData.h;
          const rad = 0.85 + meshes[i].userData.layer * 0.30;
          meshes[i].position.set(pos.x + Math.cos(a)*rad, pos.y + h, pos.z + Math.sin(a)*rad);
          meshes[i].material.opacity = Math.max(0, 1 - prog);
        }
        pillarMat.opacity = 0.55 * (1 - prog);
        pillar.scale.x    = 1 + prog * 1.8;
        pillar.scale.z    = 1 + prog * 1.8;
      }
    });
  }

  // ---- Projectile (IcosahedronGeometry core + glow ring + trail) ----
  function spawnProjectile(scene, start, dir, color, speed, range, onHit) {
    const col = parseInt(color.replace("#",""), 16);

    // Core orb
    const geo = new THREE.IcosahedronGeometry(0.22, 1);
    const mat = new THREE.MeshBasicMaterial({ color: col });
    const m   = new THREE.Mesh(geo, mat);
    m.position.copy(start);

    // Equatorial glow ring
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.65, side: THREE.DoubleSide });
    const ring    = new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.055, 6, 14), ringMat);
    m.add(ring);

    const l = new THREE.PointLight(col, 3.0, 7);
    m.add(l);
    scene.add(m);

    const vel = dir.clone().normalize().multiplyScalar(speed);
    projectiles.push({
      mesh: m, vel, range, traveled: 0, scene, onHit, dead: false,
      trailTimer: 0, col,
    });
  }

  // ---- Magic Circle (multi-ring ritual diagram with sparkles) ----
  function magicCircle(scene, pos, radius, color, duration) {
    const col = parseInt(color.replace("#",""), 16);
    const G   = new THREE.Group();
    G.position.set(pos.x, 0.07, pos.z);

    const grpA = new THREE.Group();  // fast CW
    const grpB = new THREE.Group();  // medium CCW
    const grpC = new THREE.Group();  // slow CW
    G.add(grpA, grpB, grpC);
    const mats = [];

    function mkRing(r, thick, opacity, parent) {
      const m2 = new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, transparent: true, opacity });
      const mesh = new THREE.Mesh(new THREE.RingGeometry(r - thick, r + thick, 64), m2);
      mesh.rotation.x = -Math.PI / 2;
      (parent || G).add(mesh);
      mats.push({ mat: m2, base: opacity });
    }

    function mkPoly(sides, r, yOff, opacity, parent, rotOff) {
      const pts = [];
      for (let i = 0; i <= sides; i++) {
        const a = (i / sides) * Math.PI * 2 + (rotOff || 0);
        pts.push(new THREE.Vector3(Math.cos(a) * r, yOff || 0.01, Math.sin(a) * r));
      }
      const m2 = new THREE.LineBasicMaterial({ color: col, transparent: true, opacity });
      (parent || G).add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), m2));
      mats.push({ mat: m2, base: opacity });
    }

    function mkStar(nPts, r1, r2, yOff, opacity, parent) {
      const pts = [];
      for (let i = 0; i <= nPts * 2; i++) {
        const a = (i / (nPts * 2)) * Math.PI * 2;
        const r = i % 2 === 0 ? r1 : r2;
        pts.push(new THREE.Vector3(Math.cos(a) * r, yOff || 0.01, Math.sin(a) * r));
      }
      const m2 = new THREE.LineBasicMaterial({ color: col, transparent: true, opacity });
      (parent || G).add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), m2));
      mats.push({ mat: m2, base: opacity });
    }

    // 5 concentric rings across 3 rotation groups
    mkRing(radius,        0.055, 0.92, grpA);
    mkRing(radius * 0.82, 0.032, 0.70, grpB);
    mkRing(radius * 0.63, 0.045, 0.80, grpC);
    mkRing(radius * 0.44, 0.028, 0.65, grpB);
    mkRing(radius * 0.25, 0.038, 0.78, G);

    // Geometric inscriptions
    mkPoly(5, radius * 0.74, 0.015, 0.62, grpA, -Math.PI / 2);       // pentagon outer
    mkPoly(6, radius * 0.58, 0.012, 0.55, grpB);                      // hexagon middle
    mkPoly(3, radius * 0.54, 0.014, 0.60, grpC, -Math.PI / 2);        // up-triangle
    mkPoly(3, radius * 0.54, 0.014, 0.52, grpC,  Math.PI / 6);        // down-triangle (Star of David)
    mkStar(8, radius * 0.68, radius * 0.36, 0.016, 0.40, grpA);       // 8-pointed star

    // 12 arc notches around the outer ring
    for (let i = 0; i < 12; i++) {
      const a0 = (i / 12) * Math.PI * 2;
      const a1 = (i / 12 + 0.042) * Math.PI * 2;
      const ro = radius * 1.05, ri = radius * 0.97;
      const pts = [];
      for (let j = 0; j <= 6; j++) { const a = a0 + (a1-a0)*j/6; pts.push(new THREE.Vector3(Math.cos(a)*ro,  0.012, Math.sin(a)*ro)); }
      for (let j = 6; j >= 0; j--) { const a = a0 + (a1-a0)*j/6; pts.push(new THREE.Vector3(Math.cos(a)*ri,  0.012, Math.sin(a)*ri)); }
      pts.push(pts[0].clone());
      const m2 = new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.70 });
      grpA.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), m2));
      mats.push({ mat: m2, base: 0.70 });
    }

    // 6 radial spokes
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const m2 = new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.22 });
      G.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0.01, 0),
        new THREE.Vector3(Math.cos(a) * radius * 0.62, 0.01, Math.sin(a) * radius * 0.62),
      ]), m2));
      mats.push({ mat: m2, base: 0.22 });
    }

    // 8 rune glyphs on the 0.82r ring (flat box-runes)
    for (let i = 0; i < 8; i++) {
      const a   = (i / 8) * Math.PI * 2;
      const r   = radius * 0.82;
      const gMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.84 });
      const glyph = new THREE.Mesh(new THREE.PlaneGeometry(radius * 0.045, radius * 0.115), gMat);
      glyph.rotation.x = -Math.PI / 2;
      glyph.rotation.z = a + Math.PI / 2;
      glyph.position.set(Math.cos(a) * r, 0.02, Math.sin(a) * r);
      grpB.add(glyph);
      mats.push({ mat: gMat, base: 0.84 });
    }

    // Center glow disc (white core)
    const cdMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0.94 });
    const cd    = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.10, 16), cdMat);
    cd.rotation.x = -Math.PI / 2; cd.position.y = 0.02;
    G.add(cd);
    mats.push({ mat: cdMat, base: 0.94 });

    // Dual lights (class color + white center)
    const lgt   = new THREE.PointLight(col, 7.0, radius * 4.5);
    lgt.position.set(0, 0.7, 0); G.add(lgt);
    const white = new THREE.PointLight(0xffffff, 3.0, radius * 1.8);
    white.position.set(0, 0.3, 0); G.add(white);

    // Rising sparkle particles
    const sparkGeo    = new THREE.OctahedronGeometry(radius * 0.042, 0);
    const sparkMeshes = [], sparkMats = [];
    for (let i = 0; i < 20; i++) {
      const sm = new THREE.MeshBasicMaterial({ color: i % 3 === 0 ? 0xffffff : col, transparent: true, opacity: 0 });
      const sp = new THREE.Mesh(sparkGeo, sm);
      const a  = (i / 20) * Math.PI * 2;
      const r  = radius * (0.12 + Math.random() * 0.70);
      sp.userData.a     = a;
      sp.userData.r     = r;
      sp.userData.phase = Math.random();
      sp.position.set(pos.x + Math.cos(a)*r, 0, pos.z + Math.sin(a)*r);
      scene.add(sp);
      sparkMeshes.push(sp);
      sparkMats.push(sm);
    }

    scene.add(G);

    particles.push({
      meshes: [G, ...sparkMeshes], vels: [], life: duration, maxLife: duration, scene,
      onUpdate(dt, t) {
        const prog    = 1 - t / this.maxLife;
        const fadeIn  = prog < 0.10 ? prog / 0.10 : 1;
        const fadeOut = prog > 0.72 ? 1 - (prog - 0.72) / 0.28 : 1;
        const alpha   = fadeIn * fadeOut;

        grpA.rotation.y += dt * 0.92;
        grpB.rotation.y -= dt * 1.45;
        grpC.rotation.y += dt * 0.58;

        for (const { mat, base } of mats) mat.opacity = base * alpha;
        lgt.intensity   = 7.0 * alpha;
        white.intensity = 3.0 * alpha;

        const now = performance.now() / 1000;
        for (let i = 0; i < sparkMeshes.length; i++) {
          const sp    = sparkMeshes[i];
          const phase = (now * 0.70 + sp.userData.phase) % 1;
          const yy    = phase * 3.0;
          sp.position.set(
            pos.x + Math.cos(sp.userData.a) * sp.userData.r,
            yy,
            pos.z + Math.sin(sp.userData.a) * sp.userData.r
          );
          sparkMats[i].opacity = alpha * Math.sin(phase * Math.PI) * 0.92;
        }
      }
    });
  }

  // ---- AoE ring flash (rune-edged) ----
  function aoeRing(scene, pos, radius, color, duration) {
    const col = parseInt(color.replace("#",""), 16);
    const G   = new THREE.Group();
    G.position.copy(pos); G.position.y = 0.06;
    G.rotation.x = -Math.PI / 2;

    // Filled disc
    const matFill = new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, transparent: true });
    G.add(new THREE.Mesh(new THREE.CircleGeometry(radius, 40), matFill));

    // Bright outer ring border
    const thick  = Math.max(0.06, radius * 0.08);
    const matRim = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true });
    G.add(new THREE.Mesh(new THREE.RingGeometry(radius - thick, radius + thick * 0.5, 48), matRim));

    // 4 tick marks
    const matTick = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      G.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(Math.cos(a) * (radius - thick * 2), Math.sin(a) * (radius - thick * 2), 0),
        new THREE.Vector3(Math.cos(a) * (radius + thick * 1.5), Math.sin(a) * (radius + thick * 1.5), 0),
      ]), matTick));
    }

    scene.add(G);
    particles.push({
      meshes: [G], vels: [], life: duration, maxLife: duration, scene,
      onUpdate(dt, t) {
        const prog = 1 - t / this.maxLife;
        G.scale.setScalar(1 + prog * 0.40);
        matFill.opacity = 0.50 * (1 - prog);
        matRim.opacity  = 0.95 * (1 - prog);
        matTick.opacity = 0.85 * (1 - prog);
      }
    });
  }

  // ---- Lightning bolt (jagged, flickering) ----
  function lightning(scene, from, to, color, duration) {
    const col = parseInt(color.replace("#",""), 16);
    const G   = new THREE.Group();
    scene.add(G);

    function makePts(a, b, spread, depth) {
      if (depth === 0) return [a.clone(), b.clone()];
      const mid  = a.clone().lerp(b, 0.5 + (Math.random()-0.5) * 0.25);
      const perp = new THREE.Vector3(Math.random()-0.5, 0.05, Math.random()-0.5).normalize();
      mid.addScaledVector(perp, a.distanceTo(b) * spread * (Math.random() * 0.6 + 0.15));
      return [...makePts(a, mid, spread*0.55, depth-1), ...makePts(mid, b, spread*0.55, depth-1)];
    }

    let mats1 = [], mats2 = [];

    function rebolt() {
      while (G.children.length) G.remove(G.children[0]);
      mats1 = []; mats2 = [];

      const f   = from.clone(); f.y += 1.2;
      const t2  = to.clone();   t2.y += 0.2;
      const pts = makePts(f, t2, 0.34, 4);

      const m1 = new THREE.LineBasicMaterial({ color: col,      transparent: true, opacity: 0.96 });
      const m2 = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.52 });
      G.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), m1));
      G.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), m2));
      mats1.push(m1); mats2.push(m2);

      // Lights along path
      const step = Math.max(1, Math.floor(pts.length / 5));
      for (let i = 0; i < pts.length; i += step) {
        const lgt = new THREE.PointLight(col, 2.0, 6);
        lgt.position.copy(pts[i]);
        G.add(lgt);
      }
    }

    rebolt();
    let reboltTimer = 0;

    particles.push({
      meshes: [G], vels: [], life: duration, maxLife: duration, scene,
      onUpdate(dt, lf) {
        reboltTimer -= dt;
        if (reboltTimer <= 0) { reboltTimer = 0.055 + Math.random() * 0.07; rebolt(); }
        const prog    = 1 - lf / this.maxLife;
        const fadeOut = prog > 0.68 ? 1 - (prog - 0.68) / 0.32 : 1;
        for (const m of mats1) m.opacity = 0.96 * fadeOut;
        for (const m of mats2) m.opacity = 0.52 * fadeOut;
      }
    });
  }

  // ---- Gold explosion (enchant success) ----
  function goldExplosion(scene, pos) {
    const geo = new THREE.OctahedronGeometry(0.09, 0);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffd700, transparent: true });
    const meshes = [], vels = [];
    for (let i = 0; i < 50; i++) {
      const m = new THREE.Mesh(geo, mat.clone()); m.position.copy(pos); m.position.y += 0.5;
      scene.add(m); meshes.push(m);
      const a = (i/50)*Math.PI*2;
      vels.push(new THREE.Vector3(Math.cos(a)*(3+Math.random()*5), Math.random()*7+2, Math.sin(a)*(3+Math.random()*5)));
    }
    // Gold light flash
    const lgt = new THREE.PointLight(0xffd700, 8, 14);
    lgt.position.copy(pos); lgt.position.y += 1;
    scene.add(lgt);
    setTimeout(() => scene.remove(lgt), 600);

    particles.push({
      meshes, vels, life: 1.4, maxLife: 1.4, scene,
      onUpdate(dt, t) {
        const prog = 1 - t / this.maxLife;
        for (let i = 0; i < meshes.length; i++) {
          vels[i].y -= 9*dt;
          meshes[i].position.addScaledVector(vels[i], dt);
          meshes[i].scale.setScalar(Math.max(0.01, 1 - prog));
          meshes[i].material.opacity = 1 - prog;
        }
      }
    });
  }

  // ---- Red cracks (enchant fail) ----
  function enchantFail() {
    const canvas = document.getElementById("crack-canvas");
    canvas.width = window.innerWidth; canvas.height = window.innerHeight;
    const ctx = canvas.getContext("2d");
    canvas.style.opacity = 1;
    ctx.strokeStyle = "#ff1744"; ctx.lineWidth = 2;
    ctx.shadowColor = "#ff1744"; ctx.shadowBlur = 12;
    const cx = canvas.width/2, cy = canvas.height/2;
    for (let i = 0; i < 16; i++) {
      const angle = (i/16)*Math.PI*2 + (Math.random()-0.5)*0.3;
      const len   = 80 + Math.random()*240;
      ctx.beginPath(); ctx.moveTo(cx, cy);
      let x = cx, y = cy;
      for (let j = 0; j < 6; j++) {
        x += Math.cos(angle+(Math.random()-0.5)*0.5)*(len/6);
        y += Math.sin(angle+(Math.random()-0.5)*0.5)*(len/6);
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    screenFlash("#ff0000", 0.45, 0.28);
    let op = 1;
    const fade = setInterval(() => { op -= 0.06; canvas.style.opacity = Math.max(0, op); if(op<=0) clearInterval(fade); }, 40);
  }

  // ---- Gold border pulse ----
  function goldBorderPulse() {
    const el = document.createElement("div");
    el.className = "gold-border-pulse";
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1100);
  }

  // ---- Sword slash arc (Sword Saint basic attack) ----
  function swordSlash(scene, pos, yaw, color) {
    const col  = parseInt(color.replace("#",""), 16);
    const G    = new THREE.Group();
    G.position.set(pos.x, pos.y + 1.05, pos.z);
    G.rotation.y = yaw;

    const arcMats = [];
    const slashR  = 2.6;

    // 5 concentric arcs — inner two white, outer three class color
    for (let arc = 0; arc < 5; arc++) {
      const r    = slashR * (0.38 + arc * 0.15);
      const pts  = [];
      const span = Math.PI * 0.80;
      for (let j = 0; j <= 18; j++) {
        const a = -span / 2 + (j / 18) * span;
        pts.push(new THREE.Vector3(
          Math.sin(a) * r,
          Math.cos(a) * r * 0.20,
          -0.06
        ));
      }
      const op   = 0.95 - arc * 0.13;
      const matA = new THREE.LineBasicMaterial({ color: arc < 2 ? 0xffffff : col, transparent: true, opacity: op });
      G.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), matA));
      arcMats.push({ mat: matA, base: op });
    }

    // Diagonal main cut — the "blade line"
    const cutPts = [
      new THREE.Vector3(-slashR * 0.60, slashR * 0.22, 0),
      new THREE.Vector3( slashR * 0.60, -slashR * 0.22, 0),
    ];
    const cutMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1.0 });
    G.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(cutPts), cutMat));
    arcMats.push({ mat: cutMat, base: 1.0 });

    // Faint after-image arcs (larger, dimmer)
    const afterMats = [];
    for (let arc = 0; arc < 3; arc++) {
      const r   = slashR * (0.55 + arc * 0.18);
      const pts = [];
      for (let j = 0; j <= 12; j++) {
        const a = -Math.PI * 0.36 + (j / 12) * Math.PI * 0.72;
        pts.push(new THREE.Vector3(Math.sin(a) * r, Math.cos(a) * r * 0.12, -0.03));
      }
      const am = new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.32 });
      G.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), am));
      afterMats.push(am);
    }

    // Flash point light
    const lgt = new THREE.PointLight(col, 4.5, 6.5);
    lgt.position.set(0, 0, -0.6);
    G.add(lgt);

    scene.add(G);
    const dur = 0.27;
    particles.push({
      meshes: [G], vels: [], life: dur, maxLife: dur, scene,
      onUpdate(dt, t) {
        const prog = 1 - t / this.maxLife;
        G.rotation.z += dt * 1.6; // slow roll — slash sweeping
        for (const { mat, base } of arcMats) mat.opacity = base * (1 - prog);
        for (const am of afterMats) am.opacity = Math.max(0, 0.32 * (1 - prog * 1.4));
        lgt.intensity = 4.5 * (1 - prog);
      }
    });
  }

  // ---- Sky fire bolt (Mage) — comet descends from above ----
  function skyFireBolt(scene, targetPos, color) {
    const col    = parseInt(color.replace("#",""), 16);
    const startH = 16;
    const tPos   = targetPos.clone();
    const meshes = [];

    // Comet head
    const headMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const head    = new THREE.Mesh(new THREE.IcosahedronGeometry(0.30, 1), headMat);
    head.position.set(tPos.x, startH, tPos.z);
    scene.add(head);
    meshes.push(head);

    // Tail segments (stacked above the head)
    const tailMats = [];
    for (let i = 0; i < 7; i++) {
      const tm  = new THREE.MeshBasicMaterial({
        color: i < 3 ? 0xffcc44 : col, transparent: true, opacity: 0.88 - i * 0.10
      });
      const seg = new THREE.Mesh(new THREE.OctahedronGeometry(0.22 - i * 0.022, 0), tm);
      seg.position.set(tPos.x, startH + 0.72 + i * 0.52, tPos.z);
      scene.add(seg);
      meshes.push(seg);
      tailMats.push({ mat: tm, seg });
    }

    // Vertical streak line
    const streakPts = [
      new THREE.Vector3(tPos.x, startH, tPos.z),
      new THREE.Vector3(tPos.x, tPos.y + 0.4, tPos.z),
    ];
    const streakMat = new THREE.LineBasicMaterial({ color: 0xffcc44, transparent: true, opacity: 0.50 });
    const streak    = new THREE.Line(new THREE.BufferGeometry().setFromPoints(streakPts), streakMat);
    scene.add(streak);
    meshes.push(streak);

    // Travelling point light
    const lgt = new THREE.PointLight(col, 6, 18);
    lgt.position.set(tPos.x, startH, tPos.z);
    scene.add(lgt);

    let landed = false;
    const speed      = 30;
    const travelTime = (startH - 0.45) / speed;

    particles.push({
      meshes, vels: [], life: travelTime + 0.60, maxLife: travelTime + 0.60, scene,
      onUpdate(dt, t) {
        const elapsed = this.maxLife - t;
        const curY    = Math.max(0.40, startH - elapsed * speed);
        head.position.y = curY;
        head.rotation.x += dt * 11;
        head.rotation.z += dt * 7;
        for (let i = 0; i < tailMats.length; i++) {
          tailMats[i].seg.position.y = curY + 0.65 + i * 0.50;
          tailMats[i].mat.opacity    = (0.88 - i * 0.10) * Math.min(1, elapsed * 3.5);
        }
        lgt.position.y = curY + 0.4;
        lgt.intensity  = 6 * Math.min(1, elapsed * 4);

        if (curY <= 0.45 && !landed) {
          landed = true;
          deathBurst(scene, tPos, color);
          aoeRing(scene, tPos, 3.0, color, 0.70);
          screenFlash(color, 0.30, 0.20);
          scene.remove(lgt);
        }
        // Fade out after landing
        if (landed) {
          headMat.opacity = Math.max(0, (headMat.opacity || 1) - dt * 5);
          streakMat.opacity = Math.max(0, streakMat.opacity - dt * 4);
        }
      }
    });
  }

  // ---- Alchemist splash — glass shatter + acid puddle ----
  function alchemistSplash(scene, pos, color) {
    const col    = parseInt(color.replace("#",""), 16);
    const meshes = [], vels = [];

    // Glass shards (wireframe tetrahedra — broken vial)
    const shardGeo = new THREE.TetrahedronGeometry(0.088, 0);
    const SHARD_COUNT = 12;
    for (let i = 0; i < SHARD_COUNT; i++) {
      const m = new THREE.Mesh(shardGeo, new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xaaddff : 0xffffff,
        transparent: true, opacity: 0.80, wireframe: true,
      }));
      m.position.copy(pos); m.position.y += 0.5;
      scene.add(m); meshes.push(m);
      const a = (i / SHARD_COUNT) * Math.PI * 2;
      const s = 3.5 + Math.random() * 5;
      vels.push(new THREE.Vector3(Math.cos(a) * s, 3 + Math.random() * 5.5, Math.sin(a) * s));
    }

    // Acid / liquid droplets
    const DROP_COUNT = 22;
    for (let i = 0; i < DROP_COUNT; i++) {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(0.040 + Math.random() * 0.030, 4, 3),
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.92 })
      );
      m.position.copy(pos); m.position.y += 0.35;
      scene.add(m); meshes.push(m);
      const a = Math.random() * Math.PI * 2;
      const s = 2 + Math.random() * 7;
      vels.push(new THREE.Vector3(Math.cos(a) * s, 1.5 + Math.random() * 5.5, Math.sin(a) * s));
    }

    // Acid ground puddle
    const pudMat = new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, transparent: true, opacity: 0.50 });
    const puddle = new THREE.Mesh(new THREE.CircleGeometry(1.4, 20), pudMat);
    puddle.rotation.x = -Math.PI / 2;
    puddle.position.set(pos.x, 0.035, pos.z);
    scene.add(puddle);
    meshes.push(puddle);
    vels.push(new THREE.Vector3(0, 0, 0)); // puddle doesn't fly

    // Flash light
    const lgt = new THREE.PointLight(col, 5.5, 9);
    lgt.position.copy(pos); lgt.position.y += 1;
    scene.add(lgt);
    setTimeout(() => scene.remove(lgt), 480);

    particles.push({
      meshes, vels, life: 1.5, maxLife: 1.5, scene,
      onUpdate(dt, t) {
        const prog = 1 - t / this.maxLife;
        // Glass shards
        for (let i = 0; i < SHARD_COUNT; i++) {
          vels[i].y -= 9 * dt;
          meshes[i].position.addScaledVector(vels[i], dt);
          meshes[i].rotation.x += dt * (2 + i * 0.5);
          meshes[i].rotation.z += dt * (1 + i * 0.3);
          meshes[i].material.opacity = Math.max(0, 0.80 * (1 - prog));
        }
        // Acid drops
        for (let i = SHARD_COUNT; i < SHARD_COUNT + DROP_COUNT; i++) {
          vels[i].y -= 11 * dt;
          meshes[i].position.addScaledVector(vels[i], dt);
          meshes[i].material.opacity = Math.max(0, 0.92 * (1 - prog));
        }
        // Puddle grows then fades
        const puddleIdx = SHARD_COUNT + DROP_COUNT;
        meshes[puddleIdx].scale.setScalar(1 + prog * 0.55);
        pudMat.opacity = 0.50 * (prog < 0.65 ? 1 : 1 - (prog - 0.65) / 0.35);
      }
    });
  }

  // ---- Casting circle — elaborate rune circle under caster's feet ----
  function castingCircle(scene, pos, color, radius) {
    const col = parseInt((color || "#88aaff").replace("#",""), 16);
    const r   = radius || 1.4;
    const G   = new THREE.Group();
    G.position.set(pos.x, 0.06, pos.z);

    const spinA = new THREE.Group(); // CW fast
    const spinB = new THREE.Group(); // CCW medium
    G.add(spinA, spinB);
    const mats = [];

    function ring(rad, thick, op, parent) {
      const m = new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, transparent: true, opacity: op });
      const mesh = new THREE.Mesh(new THREE.RingGeometry(rad - thick, rad + thick, 48), m);
      mesh.rotation.x = -Math.PI / 2;
      (parent || G).add(mesh);
      mats.push({ mat: m, base: op });
    }

    function poly(sides, rad, op, parent, rotOff) {
      const pts = [];
      for (let i = 0; i <= sides; i++) {
        const a = (i / sides) * Math.PI * 2 + (rotOff || 0);
        pts.push(new THREE.Vector3(Math.cos(a)*rad, 0.01, Math.sin(a)*rad));
      }
      const m = new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: op });
      (parent || G).add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), m));
      mats.push({ mat: m, base: op });
    }

    // Rings
    ring(r,         0.04, 0.95, spinA);
    ring(r * 0.78,  0.028, 0.85, spinB);
    ring(r * 0.52,  0.022, 0.75, spinA);
    ring(r * 0.22,  0.022, 0.90, G);

    // Inscriptions
    poly(6, r * 0.72, 0.80, spinA);
    poly(3, r * 0.50, 0.75, spinB, -Math.PI/2);
    poly(3, r * 0.50, 0.75, spinB,  Math.PI/6);  // Star of David

    // Rune glyphs (8 boxes around outer ring)
    for (let i = 0; i < 8; i++) {
      const a  = (i / 8) * Math.PI * 2;
      const gm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 });
      const g  = new THREE.Mesh(new THREE.PlaneGeometry(r * 0.062, r * 0.14), gm);
      g.rotation.x = -Math.PI / 2;
      g.rotation.z = a + Math.PI / 2;
      g.position.set(Math.cos(a) * r * 0.88, 0.018, Math.sin(a) * r * 0.88);
      spinA.add(g);
      mats.push({ mat: gm, base: 0.95 });
    }

    // Center glow dot
    const cm   = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0.95 });
    const core = new THREE.Mesh(new THREE.CircleGeometry(r * 0.12, 12), cm);
    core.rotation.x = -Math.PI / 2;
    core.position.y = 0.015;
    G.add(core);
    mats.push({ mat: cm, base: 0.95 });

    // Upward light beam
    const light = new THREE.PointLight(col, 5, r * 6);
    light.position.set(0, 0.6, 0);
    G.add(light);

    scene.add(G);
    const duration = 0.8;

    particles.push({
      meshes: [G], vels: [], life: duration, maxLife: duration, scene,
      onUpdate(dt, t) {
        const prog = 1 - t / duration;
        spinA.rotation.y += dt * 2.2;
        spinB.rotation.y -= dt * 1.4;
        // Fade in-out: rise fast, hold, fade
        const fade = prog < 0.15 ? prog / 0.15 : (prog > 0.65 ? 1 - (prog - 0.65) / 0.35 : 1);
        for (const m of mats) m.mat.opacity = m.base * fade;
        light.intensity = 5 * fade;
        G.scale.setScalar(0.5 + Math.min(1, prog / 0.15) * 0.5);
      }
    });
  }

  // ---- Level-up pillar — rising light + ascending runes ----
  function levelUpPillar(scene, pos, color) {
    const col = parseInt((color || "#1e90ff").replace("#",""), 16);
    const meshes = [];

    // Central light pillar (tall cylinder)
    const pillarMat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.55, side: THREE.DoubleSide });
    const pillar    = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.9, 12, 10, 1, true), pillarMat);
    pillar.position.set(pos.x, 6, pos.z);
    scene.add(pillar);
    meshes.push(pillar);

    // Inner bright pillar
    const innerMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.80, side: THREE.DoubleSide });
    const inner    = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.40, 12, 8, 1, true), innerMat);
    inner.position.set(pos.x, 6, pos.z);
    scene.add(inner);
    meshes.push(inner);

    // Base magic circle
    castingCircle(scene, pos, color, 2.4);

    // Rising runes (8 plates floating upward)
    const runes = [];
    for (let i = 0; i < 14; i++) {
      const rm = new THREE.MeshBasicMaterial({ color: i % 3 === 0 ? 0xffffff : col, transparent: true, opacity: 0.95 });
      const rune = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.34), rm);
      const a = Math.random() * Math.PI * 2;
      const r = 0.4 + Math.random() * 1.4;
      rune.position.set(pos.x + Math.cos(a)*r, 0.2 + Math.random()*0.5, pos.z + Math.sin(a)*r);
      rune.rotation.y = Math.random() * Math.PI * 2;
      rune.userData.spin = 1 + Math.random() * 2;
      rune.userData.rise = 2 + Math.random() * 2.5;
      scene.add(rune);
      runes.push(rune);
      meshes.push(rune);
    }

    // Expanding ring shockwave
    const ringMat  = new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, transparent: true, opacity: 0.9 });
    const shockRing = new THREE.Mesh(new THREE.RingGeometry(0.6, 0.85, 36), ringMat);
    shockRing.rotation.x = -Math.PI / 2;
    shockRing.position.set(pos.x, 0.12, pos.z);
    scene.add(shockRing);
    meshes.push(shockRing);

    // Big light
    const lgt = new THREE.PointLight(col, 12, 18);
    lgt.position.set(pos.x, 3, pos.z);
    scene.add(lgt);
    const whiteLgt = new THREE.PointLight(0xffffff, 6, 10);
    whiteLgt.position.set(pos.x, 1, pos.z);
    scene.add(whiteLgt);

    const duration = 2.0;
    particles.push({
      meshes, vels: [], life: duration, maxLife: duration, scene,
      onUpdate(dt, t) {
        const prog = 1 - t / duration;
        // Pillar pulse
        const pulse = 0.9 + 0.1 * Math.sin(prog * 22);
        pillar.scale.set(pulse, 1, pulse);
        inner.scale.set(pulse * 0.9, 1, pulse * 0.9);
        pillarMat.opacity = 0.55 * (1 - prog * 0.7);
        innerMat.opacity  = 0.80 * (1 - prog * 0.6);

        // Rising runes
        for (const r2 of runes) {
          r2.position.y += r2.userData.rise * dt;
          r2.rotation.y += r2.userData.spin * dt;
          r2.material.opacity = 0.95 * (1 - prog);
        }

        // Shockwave expands then fades
        const s = 1 + prog * 6;
        shockRing.scale.set(s, s, s);
        ringMat.opacity = 0.9 * (1 - prog);

        lgt.intensity    = 12 * (1 - prog);
        whiteLgt.intensity = 6 * (1 - prog);
      }
    });

    // Floating text
    showEventText("[LEVEL UP]", color || "#1e90ff");
    setTimeout(() => { scene.remove(lgt); scene.remove(whiteLgt); }, 2100);
  }

  // ---- Persistent ambient magic circle — drops into the scene and never expires ----
  function persistentMagicCircle(scene, pos, radius, color) {
    const col = parseInt(color.replace("#",""), 16);
    const G   = new THREE.Group();
    G.position.set(pos.x, 0.05, pos.z);

    const spinA = new THREE.Group();
    const spinB = new THREE.Group();
    G.add(spinA, spinB);

    function ring(rad, thick, op, parent) {
      const m = new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, transparent: true, opacity: op });
      const mesh = new THREE.Mesh(new THREE.RingGeometry(rad - thick, rad + thick, 48), m);
      mesh.rotation.x = -Math.PI / 2;
      (parent || G).add(mesh);
    }
    function poly(sides, rad, op, parent, rotOff) {
      const pts = [];
      for (let i = 0; i <= sides; i++) {
        const a = (i / sides) * Math.PI * 2 + (rotOff || 0);
        pts.push(new THREE.Vector3(Math.cos(a)*rad, 0.01, Math.sin(a)*rad));
      }
      const m = new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: op });
      (parent || G).add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), m));
    }

    ring(radius,         0.055, 0.70, spinA);
    ring(radius * 0.76,  0.035, 0.55, spinB);
    ring(radius * 0.42,  0.028, 0.60, spinA);
    poly(6, radius * 0.68, 0.50, spinA);
    poly(3, radius * 0.48, 0.55, spinB, -Math.PI/2);
    poly(3, radius * 0.48, 0.55, spinB,  Math.PI/6);

    for (let i = 0; i < 8; i++) {
      const a  = (i / 8) * Math.PI * 2;
      const gm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.60 });
      const g  = new THREE.Mesh(new THREE.PlaneGeometry(radius * 0.050, radius * 0.115), gm);
      g.rotation.x = -Math.PI / 2;
      g.rotation.z = a + Math.PI / 2;
      g.position.set(Math.cos(a) * radius * 0.86, 0.018, Math.sin(a) * radius * 0.86);
      spinA.add(g);
    }

    const lgt = new THREE.PointLight(col, 1.4, radius * 4);
    lgt.position.set(0, 0.8, 0);
    G.add(lgt);

    scene.add(G);
    // Register with ambient so update hook spins it
    _persistentCircles.push({ spinA, spinB, light: lgt, baseIntensity: 1.4 });
    return G;
  }

  const _persistentCircles = [];
  function updatePersistentCircles(dt, t) {
    for (const c of _persistentCircles) {
      c.spinA.rotation.y += dt * 0.35;
      c.spinB.rotation.y -= dt * 0.22;
      c.light.intensity = c.baseIntensity + Math.sin(t * 1.3) * 0.4;
    }
  }

  // ---- Ambient mana dust ----
  function initAmbient(scene) {
    // --- Mana motes (glowing octahedra) ---
    const geo    = new THREE.OctahedronGeometry(0.065, 0);
    const colors = [0x6644ff, 0xff44aa, 0x44aaff, 0xffaa22, 0x44ffcc, 0xaa44ff];
    for (let i = 0; i < 55; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: colors[i % colors.length], transparent: true, opacity: 0 });
      const m   = new THREE.Mesh(geo, mat);
      m.position.set((Math.random()-0.5)*100, 0.3 + Math.random()*3.2, (Math.random()-0.5)*100);
      m.userData.phase = Math.random() * Math.PI * 2;
      m.userData.baseY = m.position.y;
      m.userData.drift = new THREE.Vector3((Math.random()-0.5)*0.45, 0.08+Math.random()*0.18, (Math.random()-0.5)*0.45);
      m.userData.type  = "mote";
      scene.add(m);
      _ambientMeshes.push(m);
    }
    // --- Dust motes (tiny floating specks, lit by sunlight) ---
    const dustGeo = new THREE.SphereGeometry(0.02, 3, 2);
    for (let i = 0; i < 120; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffeecc, transparent: true, opacity: 0 });
      const d   = new THREE.Mesh(dustGeo, mat);
      d.position.set((Math.random()-0.5)*60, 0.5 + Math.random()*4, (Math.random()-0.5)*60);
      d.userData.phase = Math.random() * Math.PI * 2;
      d.userData.baseY = d.position.y;
      d.userData.drift = new THREE.Vector3((Math.random()-0.5)*0.12, 0, (Math.random()-0.5)*0.12);
      d.userData.type  = "dust";
      scene.add(d);
      _ambientMeshes.push(d);
    }
    // --- Fireflies (only near marsh biome z=140-190) ---
    const ffGeo = new THREE.SphereGeometry(0.035, 4, 3);
    for (let i = 0; i < 35; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0x88ff44, transparent: true, opacity: 0 });
      const f   = new THREE.Mesh(ffGeo, mat);
      f.position.set((Math.random()-0.5)*40, 0.8 + Math.random()*2.5, 145 + Math.random()*45);
      f.userData.phase = Math.random() * Math.PI * 2;
      f.userData.baseY = f.position.y;
      f.userData.drift = new THREE.Vector3((Math.random()-0.5)*0.6, 0, (Math.random()-0.5)*0.6);
      f.userData.type  = "firefly";
      f.userData.homeZ = f.position.z;
      scene.add(f);
      _ambientMeshes.push(f);
    }
  }

  function updateAmbient(dt, t) {
    const pPos = (typeof Player !== "undefined") ? Player.getPosition() : null;
    const px = pPos ? pPos.x : 0, pz = pPos ? pPos.z : 0;
    for (let i = 0; i < _ambientMeshes.length; i++) {
      const m = _ambientMeshes[i];
      const typ = m.userData.type || "mote";

      m.position.x += m.userData.drift.x * dt;
      m.position.z += m.userData.drift.z * dt;

      if (typ === "mote") {
        m.position.y = m.userData.baseY + Math.sin(t * 1.1 + m.userData.phase) * 0.55;
        m.material.opacity = 0.22 + 0.22 * Math.sin(t * 1.6 + m.userData.phase);
        m.rotation.y = t * 0.5 + m.userData.phase;
        m.rotation.x = t * 0.3;
      } else if (typ === "dust") {
        m.position.y = m.userData.baseY + Math.sin(t * 0.4 + m.userData.phase) * 0.35;
        // Subtle shimmer — bright in "sunlight" (daytime)
        const dayBright = typeof World !== "undefined" && World.getDayNorm ? World.getDayNorm() : 0.25;
        const dayFactor = dayBright < 0.5 ? dayBright * 2 : 2 - dayBright * 2; // peak at 0.25 norm
        m.material.opacity = dayFactor * (0.15 + 0.15 * Math.sin(t * 0.8 + m.userData.phase));
      } else if (typ === "firefly") {
        m.position.y = m.userData.baseY + Math.sin(t * 0.7 + m.userData.phase) * 0.4;
        // Fireflies blink on/off with intermittent glow
        const blink = Math.sin(t * 2.2 + m.userData.phase * 5) > 0.3 ? 1 : 0;
        const pulse = blink * (0.5 + 0.5 * Math.sin(t * 4 + m.userData.phase));
        m.material.opacity = pulse * 0.85;
        m.scale.setScalar(0.8 + pulse * 0.5);
      }

      // Re-center around player (motes/dust) or home zone (fireflies)
      const rdx = m.position.x - px, rdz = m.position.z - pz;
      if (typ === "firefly") {
        if (Math.abs(m.position.z - m.userData.homeZ) > 30 || rdx*rdx > 900) {
          m.position.set(px + (Math.random()-0.5)*30, 0.8+Math.random()*2.5, m.userData.homeZ + (Math.random()-0.5)*40);
          m.userData.baseY = m.position.y;
        }
      } else if (m.position.y > 5.5 || rdx*rdx + rdz*rdz > 1600) {
        m.position.set(px + (Math.random()-0.5)*50, 0.3+Math.random()*(typ === "dust" ? 4 : 2), pz + (Math.random()-0.5)*50);
        m.userData.baseY = m.position.y;
      }
    }
  }

  // ---- Master update ----
  function update(dt) {
    for (let i = particles.length-1; i >= 0; i--) {
      const p = particles[i];
      p.onUpdate(dt, p.life);
      p.life -= dt;
      if (p.life <= 0) { for (const m of p.meshes) p.scene.remove(m); particles.splice(i, 1); }
    }
    for (let i = projectiles.length-1; i >= 0; i--) {
      const p = projectiles[i];
      if (p.dead) { projectiles.splice(i, 1); continue; }
      const step = p.vel.clone().multiplyScalar(dt);
      p.mesh.position.add(step);
      p.mesh.rotation.x += dt * 7;
      p.mesh.rotation.y += dt * 5;
      p.traveled += step.length();

      // Trail particles
      p.trailTimer -= dt;
      if (p.trailTimer <= 0) {
        p.trailTimer = 0.042;
        const trailPos = p.mesh.position.clone();
        const tGeo = new THREE.OctahedronGeometry(0.11, 0);
        const tMat = new THREE.MeshBasicMaterial({ color: p.col, transparent: true, opacity: 0.75 });
        const trail = new THREE.Mesh(tGeo, tMat);
        trail.position.copy(trailPos);
        _scene.add(trail);
        particles.push({
          meshes: [trail], vels: [], life: 0.28, maxLife: 0.28, scene: _scene,
          onUpdate(dt2, t2) {
            const prog = 1 - t2 / this.maxLife;
            trail.scale.setScalar(Math.max(0.01, 1 - prog * 0.85));
            tMat.opacity = 0.75 * (1 - prog);
          }
        });
      }

      // Check collision against live monsters during flight
      // Use horizontal (XZ) distance with a loose Y tolerance so aimed projectiles
      // from eye height still register hits on ground-level enemies.
      let hitMonster = false;
      for (const m of Monsters.getInstances()) {
        if (!m.alive) continue;
        const hitRadius = 0.55 * (m.def.scale || 1) + 0.28;
        const dx = p.mesh.position.x - m.mesh.position.x;
        const dz = p.mesh.position.z - m.mesh.position.z;
        const dy = p.mesh.position.y - (m.mesh.position.y + (m.def.scale || 1) * 0.9);
        const horiz = Math.sqrt(dx*dx + dz*dz);
        if (horiz < hitRadius && Math.abs(dy) < (m.def.scale || 1) * 1.4 + 0.5) {
          hitMonster = true;
          break;
        }
      }

      // Also check collision with world walls so projectiles don't go through
      if (!hitMonster && typeof World !== "undefined" && World.wallBoxes) {
        for (const box of World.wallBoxes) {
          const x = p.mesh.position.x, z = p.mesh.position.z, y = p.mesh.position.y;
          if (x >= box.minX - 0.15 && x <= box.maxX + 0.15 &&
              z >= box.minZ - 0.15 && z <= box.maxZ + 0.15 &&
              y >= 0 && y <= 3.5) {
            p.scene.remove(p.mesh);
            p.dead = true;
            break;
          }
        }
        if (p.dead) continue;
      }

      if (hitMonster) {
        // Hit an enemy mid-flight — deal damage at current position
        p.scene.remove(p.mesh); p.dead = true;
        if (p.onHit) p.onHit(p.mesh.position.clone());
      } else if (p.traveled >= p.range) {
        // Reached max range without hitting anything — fizzle, no damage
        p.scene.remove(p.mesh); p.dead = true;
        // Small dissipation puff
        const fizzGeo = new THREE.IcosahedronGeometry(0.18, 0);
        const fizzMat = new THREE.MeshBasicMaterial({ color: p.col, transparent: true, opacity: 0.5 });
        const fizzMesh = new THREE.Mesh(fizzGeo, fizzMat);
        fizzMesh.position.copy(p.mesh.position);
        _scene.add(fizzMesh);
        particles.push({
          meshes: [fizzMesh], vels: [], life: 0.22, maxLife: 0.22, scene: _scene,
          onUpdate(dt2, t2) {
            const prog = 1 - t2 / this.maxLife;
            fizzMesh.scale.setScalar(Math.max(0.01, 1 + prog * 0.6));
            fizzMat.opacity = 0.5 * (1 - prog);
          }
        });
      }
    }
  }

  function getProjectiles() { return projectiles; }

  return {
    init, initAmbient, updateAmbient,
    screenFlash, showEventText, skillFlash,
    spawnDamageNumber, spawnHealNumber, projectDamageNumbers,
    deathBurst, selfBuffEffect,
    spawnProjectile, aoeRing, magicCircle, lightning,
    swordSlash, skyFireBolt, alchemistSplash,
    castingCircle, levelUpPillar, persistentMagicCircle, updatePersistentCircles,
    goldExplosion, enchantFail, goldBorderPulse,
    showTargetRing, moveTargetRing, removeTargetRing,
    update, getProjectiles,
  };
})();
