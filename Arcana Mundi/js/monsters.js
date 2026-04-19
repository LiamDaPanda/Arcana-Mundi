// ============================================================
// monsters.js -- low-poly monster models, AI, HP bars, corpses
// ============================================================

const Monsters = (() => {
  const instances = [];
  const corpses   = [];

  // ---- Rotation helpers ----
  // Returns the target rotation.y for a monster to face direction (dx, dz).
  // Skeleton/slime/imp/golem/boss all face +Z in model space → atan2(dx, dz).
  // Wolf faces +X in model space → subtract PI/2.
  function _faceAngle(def, dx, dz) {
    const base = Math.atan2(dx, dz);
    return def.shape === "wolf" ? base - Math.PI / 2 : base;
  }

  // Smoothly rotate mesh.rotation.y toward targetAngle (handles wrap-around).
  function _smoothFace(mesh, targetAngle, dt, turnSpeed) {
    let delta = targetAngle - mesh.rotation.y;
    while (delta >  Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    mesh.rotation.y += delta * Math.min(1.0, dt * turnSpeed);
  }

  function flatMat(col, emit, emitInt) {
    const m = new THREE.MeshLambertMaterial({ color: col, flatShading: true });
    if (emit !== undefined) { m.emissive = new THREE.Color(emit); m.emissiveIntensity = emitInt||0.2; }
    return m;
  }

  // ---- Low-poly model builders ----
  function buildSlime(def) {
    const g = new THREE.Group();
    const col = parseInt(def.color.replace("#",""), 16);
    const eye = parseInt(def.eyeColor.replace("#",""), 16);
    const s   = def.scale;

    // Body: squished icosahedron
    const body = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.5*s, 0),
      flatMat(col, col, 0.25)
    );
    body.scale.y = 0.65;
    body.position.y = 0.38*s;
    g.add(body);
    // Eyes
    const eyeM = flatMat(eye);
    for (const side of [-1,1]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.06*s, 4, 4), eyeM);
      e.position.set(side*0.22*s, 0.45*s, 0.42*s);
      g.add(e);
    }
    // Outline ring
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.5*s, 0.04*s, 4, 8),
      flatMat(col)
    );
    ring.rotation.x = Math.PI/2;
    ring.position.y = 0.2*s;
    g.add(ring);
    return g;
  }

  function buildSkeleton(def) {
    const g   = new THREE.Group();
    const s   = def.scale;
    const col = parseInt(def.color.replace("#",""), 16);
    const eye = parseInt(def.eyeColor.replace("#",""), 16);
    const bm  = flatMat(col, col, 0.12);

    // Pelvis
    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.5*s, 0.35*s, 0.28*s), bm);
    pelvis.position.y = 0.5*s;
    g.add(pelvis);
    // Ribcage / torso
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.55*s, 0.6*s, 0.3*s), bm);
    torso.position.y = 1.05*s;
    g.add(torso);
    // Head (diamond-ish)
    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.3*s, 0), flatMat(col));
    head.position.y = 1.58*s;
    g.add(head);
    // Arms
    for (const side of [-1,1]) {
      const shoulder = new THREE.Mesh(new THREE.BoxGeometry(0.14*s, 0.5*s, 0.14*s), bm);
      shoulder.position.set(side*0.36*s, 0.95*s, 0);
      g.add(shoulder);
      const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.1*s, 0.4*s, 0.1*s), bm);
      forearm.position.set(side*0.4*s, 0.6*s, 0.05*s);
      forearm.rotation.z = -side*0.3;
      g.add(forearm);
    }
    // Legs
    for (const side of [-1,1]) {
      const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.16*s, 0.44*s, 0.16*s), bm);
      thigh.position.set(side*0.18*s, 0.25*s, 0);
      g.add(thigh);
    }
    // Eyes
    const eyeM = flatMat(eye, eye, 1.0);
    for (const side of [-1,1]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.06*s, 4, 4), eyeM);
      e.position.set(side*0.12*s, 1.6*s, 0.25*s);
      g.add(e);
    }
    // Weapon (thin box)
    const wep = new THREE.Mesh(new THREE.BoxGeometry(0.06*s, 0.7*s, 0.06*s), flatMat(0x888888));
    wep.position.set(0.55*s, 0.7*s, 0);
    g.add(wep);
    return g;
  }

  function buildWolf(def) {
    const g   = new THREE.Group();
    const s   = def.scale;
    const col = parseInt(def.color.replace("#",""), 16);
    const eye = parseInt(def.eyeColor.replace("#",""), 16);
    const bm  = flatMat(col, col, 0.15);

    // Body (low-poly stretched box)
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.2*s, 0.55*s, 0.5*s), bm);
    body.position.y = 0.65*s;
    g.add(body);
    // Head (wedge-ish)
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.45*s, 0.38*s, 0.55*s), bm);
    head.position.set(0.75*s, 0.88*s, 0);
    g.add(head);
    // Snout
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.22*s, 0.2*s, 0.28*s), bm);
    snout.position.set(1.02*s, 0.8*s, 0);
    g.add(snout);
    // Ears
    for (const side of [-1,1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.1*s, 0.22*s, 3), flatMat(col));
      ear.position.set(0.72*s, 1.14*s, side*0.18*s);
      g.add(ear);
    }
    // Legs (4)
    for (const [lx,lz] of [[0.4,0.18],[0.4,-0.18],[-0.4,0.18],[-0.4,-0.18]]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14*s, 0.5*s, 0.14*s), bm);
      leg.position.set(lx*s, 0.32*s, lz*s);
      g.add(leg);
    }
    // Tail
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.6*s, 0.12*s, 0.12*s), bm);
    tail.position.set(-0.85*s, 0.85*s, 0);
    tail.rotation.z = 0.4;
    g.add(tail);
    // Eyes
    const eyeM = flatMat(eye, eye, 1.0);
    for (const side of [-1,1]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.06*s, 4, 4), eyeM);
      e.position.set(0.98*s, 0.94*s, side*0.14*s);
      g.add(e);
    }
    return g;
  }

  function buildImp(def) {
    const g   = new THREE.Group();
    const s   = def.scale;
    const col = parseInt(def.color.replace("#",""), 16);
    const eye = parseInt(def.eyeColor.replace("#",""), 16);
    const bm  = flatMat(col, col, 0.30);

    // Small round body
    const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.38*s, 0), bm);
    body.scale.y = 0.9;
    body.position.y = 0.55*s;
    g.add(body);
    // Head (slightly separate)
    const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.26*s, 0), bm);
    head.position.y = 1.05*s;
    g.add(head);
    // Horns
    for (const side of [-1,1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.06*s, 0.28*s, 4), flatMat(0x8b0000));
      horn.position.set(side*0.12*s, 1.34*s, 0);
      horn.rotation.z = -side * 0.35;
      g.add(horn);
    }
    // Wings (flat triangles — single triangle per side, DoubleSide renders both faces)
    for (const side of [-1,1]) {
      const pts = [
        new THREE.Vector3(0,          0,         0),
        new THREE.Vector3(side*0.7*s,  0.45*s,   0),
        new THREE.Vector3(side*0.45*s,-0.15*s,   0),
      ];
      // CCW winding for left wing, CW for right so normals face outward on both
      const wingGeo = new THREE.BufferGeometry().setFromPoints(side === -1 ? pts : [pts[0], pts[2], pts[1]]);
      wingGeo.computeVertexNormals();
      const wing = new THREE.Mesh(wingGeo, new THREE.MeshLambertMaterial({
        color: 0x8b0000, emissive: new THREE.Color(0x3a0000), emissiveIntensity: 0.3,
        side: THREE.DoubleSide,
      }));
      wing.position.set(side*0.32*s, 0.7*s, 0);
      g.add(wing);
    }
    // Tail (thin cylinder + spike)
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.04*s, 0.07*s, 0.5*s, 4), bm);
    tail.position.set(-0.42*s, 0.48*s, 0);
    tail.rotation.z = 1.1;
    g.add(tail);
    const tailTip = new THREE.Mesh(new THREE.ConeGeometry(0.07*s, 0.16*s, 4), flatMat(0x8b0000));
    tailTip.position.set(-0.67*s, 0.25*s, 0);
    tailTip.rotation.z = 1.1;
    g.add(tailTip);
    // Eyes
    const eyeM = flatMat(eye, eye, 1.2);
    for (const side of [-1,1]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.06*s, 4, 4), eyeM);
      e.position.set(side*0.10*s, 1.08*s, 0.22*s);
      g.add(e);
    }
    // Legs (stubby)
    for (const side of [-1,1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12*s, 0.28*s, 0.12*s), bm);
      leg.position.set(side*0.18*s, 0.2*s, 0);
      g.add(leg);
    }
    return g;
  }

  function buildGolem(def) {
    const g   = new THREE.Group();
    const s   = def.scale;
    const col = parseInt(def.color.replace("#",""), 16);
    const eye = parseInt(def.eyeColor.replace("#",""), 16);
    const bm  = flatMat(col, col, 0.08);

    // Chunky torso (wide, squat)
    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.1*s, 0.9*s, 0.75*s), bm);
    torso.position.y = 1.1*s;
    g.add(torso);
    // Shoulder caps
    for (const side of [-1,1]) {
      const shldr = new THREE.Mesh(new THREE.BoxGeometry(0.4*s, 0.4*s, 0.4*s), bm);
      shldr.position.set(side*0.82*s, 1.55*s, 0);
      g.add(shldr);
    }
    // Head (angular block)
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.7*s, 0.58*s, 0.65*s), bm);
    head.position.y = 1.94*s;
    g.add(head);
    // Boulder fists (oversized)
    for (const side of [-1,1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.3*s, 0.8*s, 0.3*s), bm);
      arm.position.set(side*0.9*s, 0.9*s, 0.05*s);
      g.add(arm);
      const fist = new THREE.Mesh(new THREE.BoxGeometry(0.48*s, 0.48*s, 0.48*s), flatMat(col, col, 0.06));
      fist.position.set(side*0.92*s, 0.44*s, 0.05*s);
      g.add(fist);
    }
    // Legs (thick pillars)
    for (const side of [-1,1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.38*s, 0.7*s, 0.38*s), bm);
      leg.position.set(side*0.3*s, 0.38*s, 0);
      g.add(leg);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.44*s, 0.2*s, 0.52*s), bm);
      foot.position.set(side*0.3*s, 0.1*s, 0.08*s);
      g.add(foot);
    }
    // Cracks / stone seams (darker inlay boxes)
    const crackMat = flatMat(0x37474f, 0x263238, 0.04);
    for (const [cx,cy,cz,cw,ch,cd] of [
      [0.0, 1.2, 0.39, 0.5, 0.05, 0.02],
      [0.0, 0.95, 0.39, 0.8, 0.04, 0.02],
      [0.0, 1.1, -0.39, 0.6, 0.04, 0.02],
    ]) {
      const crack = new THREE.Mesh(new THREE.BoxGeometry(cw*s, ch*s, cd*s), crackMat);
      crack.position.set(cx*s, cy*s, cz*s);
      g.add(crack);
    }
    // Glowing eyes (crystal-like)
    const eyeM = flatMat(eye, eye, 1.8);
    for (const side of [-1,1]) {
      const e = new THREE.Mesh(new THREE.OctahedronGeometry(0.09*s, 0), eyeM);
      e.position.set(side*0.2*s, 2.0*s, 0.33*s);
      g.add(e);
    }
    // Stone chest rune glow (TorusGeometry lies in XY plane by default = ring visible from front)
    const rune = new THREE.Mesh(new THREE.TorusGeometry(0.22*s, 0.035*s, 5, 8),
      new THREE.MeshLambertMaterial({ color:eye, emissive:new THREE.Color(eye), emissiveIntensity:1.4 }));
    rune.position.set(0, 1.1*s, 0.39*s);
    g.add(rune);
    return g;
  }

  function buildBoss(def) {
    const g   = new THREE.Group();
    const s   = def.scale;
    const col = parseInt(def.color.replace("#",""), 16);
    const eye = parseInt(def.eyeColor.replace("#",""), 16);
    const bm  = flatMat(col, col, 0.25);

    // Oversized skeleton
    const base = buildSkeleton({ ...def, scale: s });
    g.add(base);
    // Crown
    const crownMat = flatMat(0xffd700, 0xffaa00, 0.8);
    for (let i = 0; i < 5; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.15*s, 0.5*s, 4), crownMat);
      const a = (i/5)*Math.PI*2;
      spike.position.set(Math.cos(a)*0.3*s, 2.0*s, Math.sin(a)*0.3*s);
      g.add(spike);
    }
    // Aura ring
    const aura = new THREE.Mesh(new THREE.TorusGeometry(0.8*s, 0.06*s, 4, 12), flatMat(col, col, 1.0));
    aura.rotation.x = Math.PI/2;
    aura.position.y = 0.15;
    g.add(aura);
    // Boss red light
    const bLight = new THREE.PointLight(0xff0000, 3, 16);
    bLight.position.y = 1.5*s;
    g.add(bLight);
    g.userData.bossLight = bLight;
    return g;
  }

  function buildDragon(def) {
    const g   = new THREE.Group();
    const s   = def.scale;
    const col = parseInt(def.color.replace("#",""), 16);
    const eye = parseInt(def.eyeColor.replace("#",""), 16);
    const bm  = flatMat(col, col, 0.20);
    const boneMat = flatMat(0xf5e6c8, 0xd4c8a0, 0.10);

    // Long body
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.5*s, 0.7*s, 0.6*s), bm);
    body.position.y = 0.85*s;
    g.add(body);
    // Neck (angled forward-up)
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.38*s, 0.72*s, 0.34*s), bm);
    neck.position.set(0.68*s, 1.18*s, 0);
    neck.rotation.z = -0.55;
    g.add(neck);
    // Head
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.52*s, 0.38*s, 0.46*s), bm);
    head.position.set(1.02*s, 1.60*s, 0);
    g.add(head);
    // Snout
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.38*s, 0.22*s, 0.30*s), bm);
    snout.position.set(1.38*s, 1.50*s, 0);
    g.add(snout);
    // Horns
    for (const side of [-1,1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.085*s, 0.42*s, 4), boneMat);
      horn.position.set(0.96*s, 1.90*s, side*0.20*s);
      horn.rotation.z = side*0.28;
      g.add(horn);
    }
    // Tail (two segments)
    const tail1 = new THREE.Mesh(new THREE.BoxGeometry(0.85*s, 0.28*s, 0.28*s), bm);
    tail1.position.set(-1.15*s, 0.78*s, 0);
    g.add(tail1);
    const tail2 = new THREE.Mesh(new THREE.BoxGeometry(0.55*s, 0.16*s, 0.16*s), bm);
    tail2.position.set(-1.70*s, 0.62*s, 0);
    tail2.rotation.z = -0.35;
    g.add(tail2);
    const tailTip = new THREE.Mesh(new THREE.ConeGeometry(0.10*s, 0.28*s, 4), boneMat);
    tailTip.position.set(-2.08*s, 0.52*s, 0);
    tailTip.rotation.z = -0.6;
    g.add(tailTip);
    // Wings (large triangular membranes)
    for (const side of [-1,1]) {
      const wpts = [
        new THREE.Vector3(0,            0,        0),
        new THREE.Vector3(side*1.9*s,  1.1*s,    0),
        new THREE.Vector3(side*1.4*s, -0.45*s,  0.12*s),
      ];
      const wgeo = new THREE.BufferGeometry().setFromPoints(side === -1 ? wpts : [wpts[0], wpts[2], wpts[1]]);
      wgeo.computeVertexNormals();
      const wing = new THREE.Mesh(wgeo, new THREE.MeshLambertMaterial({
        color: col, emissive: new THREE.Color(col), emissiveIntensity: 0.18,
        side: THREE.DoubleSide, transparent: true, opacity: 0.80,
      }));
      wing.position.set(side*0.1*s, 1.05*s, 0);
      g.add(wing);
      // Wing strut bone
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.06*s, 1.25*s, 0.06*s), boneMat);
      strut.position.set(side*0.92*s, 1.05*s, 0);
      strut.rotation.z = side*-0.58;
      g.add(strut);
    }
    // Four legs
    for (const [lx, lz_off] of [[0.52, 0.24],[0.52, -0.24],[-0.44, 0.24],[-0.44, -0.24]]) {
      const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.22*s, 0.40*s, 0.22*s), bm);
      thigh.position.set(lx*s, 0.52*s, lz_off*s);
      g.add(thigh);
      const shin = new THREE.Mesh(new THREE.BoxGeometry(0.16*s, 0.34*s, 0.16*s), bm);
      shin.position.set(lx*s, 0.18*s, lz_off*s + 0.10*s);
      g.add(shin);
    }
    // Glowing eye sockets
    const eyeM = flatMat(eye, eye, 1.8);
    for (const side of [-1,1]) {
      const e = new THREE.Mesh(new THREE.OctahedronGeometry(0.08*s, 0), eyeM);
      e.position.set(1.32*s, 1.64*s, side*0.15*s);
      g.add(e);
    }
    // Rib seam lines
    const ribMat = flatMat(0xd4c8a0, 0xb0a080, 0.06);
    for (let i = 0; i < 4; i++) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.04*s, 0.55*s, 0.66*s), ribMat);
      rib.position.set((-0.4 + i*0.28)*s, 0.85*s, 0);
      g.add(rib);
    }
    // Aura ring
    const aura = new THREE.Mesh(new THREE.TorusGeometry(1.1*s, 0.07*s, 4, 14), flatMat(col, col, 0.9));
    aura.rotation.x = Math.PI/2;
    aura.position.y = 0.10;
    g.add(aura);
    // Boss light
    const bLight = new THREE.PointLight(eye, 4.0, 20);
    bLight.position.y = 1.8*s;
    g.add(bLight);
    g.userData.bossLight = bLight;
    return g;
  }

  function buildMesh(typeKey) {
    const def = MONSTERS[typeKey];
    let group;
    if      (def.shape === "sphere")   group = buildSlime(def);
    else if (def.shape === "skeleton") group = buildSkeleton(def);
    else if (def.shape === "wolf")     group = buildWolf(def);
    else if (def.shape === "boss")     group = buildBoss(def);
    else if (def.shape === "imp")      group = buildImp(def);
    else if (def.shape === "golem")    group = buildGolem(def);
    else if (def.shape === "dragon")   group = buildDragon(def);
    else                               group = buildSkeleton(def);

    // Point light
    if (!group.userData.bossLight) {
      const col = parseInt(def.color.replace("#",""), 16);
      const ml  = new THREE.PointLight(col, 0.5, 6);
      ml.position.y = 1.5;
      group.add(ml);
    }
    return group;
  }

  // ---- Spawn ----
  function spawn(scene, typeKey, x, z) {
    const def   = MONSTERS[typeKey];
    const group = buildMesh(typeKey);
    group.position.set(x, 0, z);
    scene.add(group);

    // HP bar DOM
    const hpWrap = document.createElement("div");
    hpWrap.className = "monster-hp-bar";
    const hpFill = document.createElement("div");
    hpFill.className = "monster-hp-fill";
    hpFill.style.width = "100%";
    const hpName = document.createElement("div");
    hpName.className = "monster-hp-name";
    hpName.textContent = def.name;
    hpWrap.appendChild(hpFill);
    hpWrap.appendChild(hpName);
    document.body.appendChild(hpWrap);

    const inst = {
      typeKey, def,
      mesh: group,
      hp: def.hp, maxHp: def.hp,
      state: "wander",
      homeX: x, homeZ: z,          // biome spawn anchor — used for leash + respawn
      wanderTimer: Math.random() * 3,
      wanderDir: new THREE.Vector3(Math.random()-0.5, 0, Math.random()-0.5).normalize(),
      flashTimer: 0,
      attackTimer: 1.5,
      hpBar: hpWrap, hpFill,
      alive: true,
    };
    instances.push(inst);
    return inst;
  }

  // ---- Time-of-day visibility check ----
  function _isActiveTime(def) {
    const ta = def.timeActive;
    if (!ta || ta === "any") return true;
    if (typeof World === "undefined" || !World.getDayPhase) return true;
    const phase = World.getDayPhase(World.getDayNorm());
    if (ta === "day")   return phase === "dawn" || phase === "day";
    if (ta === "night") return phase === "dusk" || phase === "night";
    return true;
  }

  // ---- Update ----
  const CULL_DIST = 55;   // hide mesh + skip AI beyond this range
  const SLEEP_DIST = 35;  // skip AI (keep mesh) beyond this range

  function update(dt, playerPos, camera, renderer, scene) {
    for (let i = instances.length - 1; i >= 0; i--) {
      const m = instances[i];
      if (!m.alive) continue;

      // Time-of-day: hide/show monsters based on their active period
      const shouldBeActive = _isActiveTime(m.def);
      if (!shouldBeActive && !m._hidden) {
        m._hidden = true;
        m.mesh.visible = false;
        if (m.hpBar) m.hpBar.style.display = "none";
        continue;
      } else if (shouldBeActive && m._hidden) {
        m._hidden = false;
        m.mesh.visible = true;
        m.mesh.position.set(m.homeX + (Math.random()-0.5)*4, 0, m.homeZ + (Math.random()-0.5)*4);
        m.hp = m.maxHp;
        m.state = "wander";
        if (m.hpFill) m.hpFill.style.width = "100%";
      }
      if (m._hidden) continue;

      const dx   = playerPos.x - m.mesh.position.x;
      const dz   = playerPos.z - m.mesh.position.z;
      const dist = Math.sqrt(dx*dx + dz*dz);

      // Distance culling: hide mesh entirely when far away
      if (dist > CULL_DIST) {
        if (m.mesh.visible) { m.mesh.visible = false; m.hpBar.style.display = "none"; }
        continue;
      }
      if (!m.mesh.visible) m.mesh.visible = true;

      // Sleep AI for distant but visible monsters (still render, skip logic)
      if (dist > SLEEP_DIST && m.state !== "chase") {
        m.hpBar.style.display = "none";
        continue;
      }

      // AI + facing  (3 states: wander → chase → return → wander)
      if (m.state === "wander") {
        m.wanderTimer -= dt;
        if (m.wanderTimer <= 0) {
          m.wanderDir.set(Math.random()-0.5, 0, Math.random()-0.5).normalize();
          m.wanderTimer = 2 + Math.random() * 3;
        }
        // Redirect toward home if drifting outside roam radius
        const whdx = m.homeX - m.mesh.position.x;
        const whdz = m.homeZ - m.mesh.position.z;
        if (Math.sqrt(whdx*whdx + whdz*whdz) > m.def.roamRadius) {
          m.wanderDir.set(whdx, 0, whdz).normalize();
          m.wanderTimer = 1.8;
        }
        m.mesh.position.x += m.wanderDir.x * m.def.speed * 0.5 * dt;
        m.mesh.position.z += m.wanderDir.z * m.def.speed * 0.5 * dt;

        if (dist < m.def.aggroRange) {
          m.state = "chase";
          _smoothFace(m.mesh, _faceAngle(m.def, dx, dz), dt, 12); // snap to face player on aggro
        } else {
          _smoothFace(m.mesh, _faceAngle(m.def, m.wanderDir.x, m.wanderDir.z), dt, 3);
        }

      } else if (m.state === "chase") {
        const chdx = m.homeX - m.mesh.position.x;
        const chdz = m.homeZ - m.mesh.position.z;
        const chDistFromHome = Math.sqrt(chdx*chdx + chdz*chdz);
        // Disengage: player ran too far away OR monster chased too far from its territory
        if (dist > m.def.aggroRange * 1.5 || chDistFromHome > m.def.leashDist) {
          m.state = "return";
          UI.addLog("[System] " + m.def.name + " has lost sight of you.");
        } else {
          // Check if an ally is closer than the player — target them instead
          let targetX = playerPos.x, targetZ = playerPos.z, targetDist = dist;
          for (const a of Combat.getActiveAllies()) {
            if (!a.mesh) continue;
            const adx = a.mesh.position.x - m.mesh.position.x;
            const adz = a.mesh.position.z - m.mesh.position.z;
            const ad  = Math.sqrt(adx*adx + adz*adz);
            if (ad < targetDist * 0.85) { // prefer ally if meaningfully closer
              targetX = a.mesh.position.x; targetZ = a.mesh.position.z; targetDist = ad;
            }
          }
          const tdx = targetX - m.mesh.position.x;
          const tdz = targetZ - m.mesh.position.z;
          if (targetDist > 0.6) {
            m.mesh.position.x += (tdx/targetDist) * m.def.speed * dt;
            m.mesh.position.z += (tdz/targetDist) * m.def.speed * dt;
          }
          _smoothFace(m.mesh, _faceAngle(m.def, tdx, tdz), dt, 12);
          // Walk bob for non-sphere monsters
          if (m.def.shape !== "sphere") {
            m.mesh.position.y = Math.abs(Math.sin(performance.now() / 220 * m.def.speed + i)) * 0.08;
          }
        }

      } else if (m.state === "return") {
        // Regenerate HP while retreating (5% max per second)
        m.hp = Math.min(m.maxHp, m.hp + m.maxHp * 0.05 * dt);
        const rhdx = m.homeX - m.mesh.position.x;
        const rhdz = m.homeZ - m.mesh.position.z;
        const rhDist = Math.sqrt(rhdx*rhdx + rhdz*rhdz);
        if (rhDist < 1.5) {
          m.state = "wander"; // arrived home
        } else {
          m.mesh.position.x += (rhdx / rhDist) * m.def.speed * 1.3 * dt;
          m.mesh.position.z += (rhdz / rhDist) * m.def.speed * 1.3 * dt;
          _smoothFace(m.mesh, _faceAngle(m.def, rhdx, rhdz), dt, 5);
        }
        // Re-aggro only if player steps right on top of retreating monster
        if (dist < m.def.aggroRange * 0.45) m.state = "chase";
      }
      World.resolveCollision(m.mesh.position, 0.4 * m.def.scale);

      // Slime bounce
      if (m.def.shape === "sphere") {
        m.mesh.position.y = Math.abs(Math.sin(performance.now()/700 + m.mesh.position.x)) * 0.18;
      }

      // Flash on hit
      if (m.flashTimer > 0) {
        m.flashTimer -= dt;
        const bodyEl = m.mesh.children[0];
        if (bodyEl && bodyEl.material) {
          bodyEl.material.emissiveIntensity = m.flashTimer > 0 ? 1 : 0.2;
          bodyEl.material.emissive.setHex(m.flashTimer > 0 ? 0xffffff : parseInt(m.def.color.replace("#",""), 16));
        }
      }

      // HP bar
      _updateHPBar(m, camera, renderer);
    }
    // Corpse glow pulse
    for (const c of corpses) {
      if (c.light) c.light.intensity = 0.18 + 0.08 * Math.sin(performance.now()/900);
    }
  }

  // Scratch vector reused across all monsters so HP bar projection
  // doesn't allocate 20+ Vector3s per frame.
  const _hpScratch = new THREE.Vector3();
  function _updateHPBar(m, camera, renderer) {
    _hpScratch.copy(m.mesh.position);
    _hpScratch.y += m.def.scale * 2.2;
    _hpScratch.project(camera);
    const hw = renderer.domElement.clientWidth  / 2;
    const hh = renderer.domElement.clientHeight / 2;
    const sx = ( _hpScratch.x + 1) * hw;
    const sy = (-_hpScratch.y + 1) * hh;
    if (_hpScratch.z > 1 || sx < 0 || sx > hw*2 || sy < 0 || sy > hh*2) {
      if (m.hpBar.style.display !== "none") m.hpBar.style.display = "none";
    } else {
      if (m.hpBar.style.display === "none") m.hpBar.style.display = "block";
      // translate3d promotes the bar to its own compositor layer; avoids
      // the per-frame layout/paint that left/top triggers.
      m.hpBar.style.transform = "translate3d(" + (sx - 28) + "px," + sy + "px,0)";
      const pct = (m.hp / m.maxHp) * 100;
      if (m._lastHpPct !== pct) {
        m.hpFill.style.width = pct + "%";
        m._lastHpPct = pct;
      }
    }
  }

  // ---- Hit / Death ----
  function hit(inst, damage, scene, opts) {
    inst.hp -= damage;
    inst.flashTimer = 0.18;
    Effects.spawnDamageNumber(inst.mesh.position.clone(), damage, opts);
    if (typeof SFX !== "undefined") SFX.play("hit");
    if (inst.hp <= 0) die(inst, scene);
  }

  function die(inst, scene) {
    inst.alive = false;
    inst.hpBar.style.display = "none";
    if (typeof SFX !== "undefined") SFX.play("kill");
    if (typeof TutorialSystem !== "undefined") TutorialSystem.onKill();

    Effects.deathBurst(scene, inst.mesh.position.clone(), inst.def.color);
    Effects.screenFlash("#ffffff", 0.35, 0.08);

    if (inst.def.shape === "boss" || inst.def.shape === "dragon") {
      Effects.showEventText("[" + inst.def.name.toUpperCase() + " SLAIN]", "#ffd700");
      UI.addLog("[System] BOSS DEFEATED: " + inst.def.name, "gold");
    } else {
      UI.addLog("[System] Defeated " + inst.def.name + ".");
    }
    // Kill combo — consecutive kills within window scale XP/gold rewards
    const now = performance.now();
    if (!window._combo) window._combo = { count: 0, t: 0, best: 0 };
    const C = window._combo;
    C.count = (now - C.t < 5000) ? C.count + 1 : 1;
    C.t = now;
    if (C.count > C.best) C.best = C.count;
    const mult = C.count >= 10 ? 2.0 : C.count >= 6 ? 1.6 : C.count >= 3 ? 1.3 : 1.0;
    if (C.count >= 3) {
      const tier = C.count >= 10 ? "MASSACRE" : C.count >= 6 ? "RAMPAGE" : "COMBO";
      const color = C.count >= 10 ? "#ff2244" : C.count >= 6 ? "#ff8800" : "#ffd700";
      Effects.showEventText("x" + C.count + " " + tier + "!", color);
      if (Player.shakeCamera) Player.shakeCamera(0.04 + Math.min(0.08, C.count * 0.006), 0.2);
    }

    Player.gainXP(Math.round(inst.def.xp * mult));
    Player.getState().gold += Math.round(inst.def.gold * mult);
    if (typeof QuestManager !== "undefined") QuestManager.onKill(inst.typeKey);
    if (typeof Dungeon !== "undefined") Dungeon.onMonsterDeath(inst);

    scene.remove(inst.mesh);

    // Loot roll
    const loot = [];
    for (const drop of inst.def.drops) {
      if (Math.random() < drop.chance) loot.push(drop.item);
    }

    // Corpse mesh (flat low-poly)
    const corpseMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.4*inst.def.scale, 0.5*inst.def.scale, 0.12, 6),
      new THREE.MeshLambertMaterial({ color: 0x1a1a2a, flatShading: true })
    );
    corpseMesh.position.copy(inst.mesh.position);
    corpseMesh.position.y = 0.06;
    scene.add(corpseMesh);

    const cLight = new THREE.PointLight(parseInt(inst.def.color.replace("#",""), 16), 0.25, 5);
    cLight.position.copy(corpseMesh.position);
    cLight.position.y += 0.5;
    scene.add(cLight);

    const corpse = { mesh: corpseMesh, light: cLight, loot, typeKey: inst.typeKey, looted: false };
    corpses.push(corpse);
    if (loot.length > 0) UI.addLog("[System] Loot available -- approach and press F.");

    const idx = instances.indexOf(inst);
    if (idx !== -1) instances.splice(idx, 1);

    // Respawn near home (biome anchor), not death position
    // Dungeon monsters do not respawn
    if (!inst._dungeon) {
      const homeX = inst.homeX, homeZ = inst.homeZ;
      setTimeout(() => {
        spawn(scene, inst.typeKey, homeX + (Math.random()-0.5)*6, homeZ + (Math.random()-0.5)*6);
      }, inst.def.respawnTime * 1000);
    }
  }

  // ---- Ally mesh builder ----
  // Builds the real monster model but overrides all material colors so the
  // ally is visually distinct (light blue for summoner, dark purple for necro).
  function buildAllyMesh(typeKey, colorHex) {
    const group  = buildMesh(typeKey);
    const col    = new THREE.Color(colorHex);
    const emit   = col.clone().multiplyScalar(0.3);
    group.traverse(child => {
      if (child.isMesh && child.material) {
        child.material = child.material.clone();
        child.material.color.set(col);
        if (child.material.emissive) {
          child.material.emissive.set(emit);
          child.material.emissiveIntensity = Math.max(
            child.material.emissiveIntensity || 0, 0.45);
        }
      } else if (child.isLight) {
        child.color.set(col);
      }
    });
    return group;
  }

  function getInstances()   { return instances; }
  function getCorpses()     { return corpses; }
  function getCorpseMeshes(){ return corpses.filter(c=>!c.looted).map(c=>c.mesh); }

  return { spawn, update, hit, getInstances, getCorpses, getCorpseMeshes, buildAllyMesh };
})();
