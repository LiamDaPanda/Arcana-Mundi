// ============================================================
// world.js -- grassy terrain, castle, trees, NPCs
// ============================================================

const World = (() => {
  const wallBoxes   = [];   // AABB for collision
  const interactables = []; // { mesh, type, position, data? }
  const npcObjects    = []; // { mesh, npcId, position }
  const loreStones    = []; // { position, text, title }
  const restShrines   = []; // { position, mesh }
  const _torchLights  = []; // all flame lights for flicker animation
  const _cullableLights = []; // decorative PointLights distance-culled each frame
  let _lights = null;       // { ambient, sun, fill, bounce } — set by build()

  // ============================================================
  // DAY / NIGHT CYCLE
  // Full cycle = 300s (5 minutes). 0.0–1.0 normalized.
  // 0.0 = dawn, 0.25 = noon, 0.5 = dusk, 0.75 = midnight
  // ============================================================
  const CYCLE_DURATION = 300; // seconds for one full day
  let _cycleTime = 0.15 * CYCLE_DURATION; // start at early morning

  // Phase names mapped to time ranges
  function getDayPhase(norm) {
    if (norm < 0.05 || norm >= 0.95) return "dawn";
    if (norm < 0.45) return "day";
    if (norm < 0.55) return "dusk";
    return "night";
  }

  function getDayNorm() { return (_cycleTime % CYCLE_DURATION) / CYCLE_DURATION; }

  // Smooth lerp between color objects
  function _lerpColor(a, b, t) {
    return new THREE.Color(
      a.r + (b.r - a.r) * t,
      a.g + (b.g - a.g) * t,
      a.b + (b.b - a.b) * t,
    );
  }

  // Precomputed keyframes: [norm, skyColor, fogColor, ambientColor, ambientIntensity, sunColor, sunIntensity, fillIntensity, bounceIntensity]
  const _dayKeys = [
    // dawn (0.0)
    { t: 0.00, sky: 0x1a0820, fog: 0x1a0820, amb: 0x4444aa, ambI: 0.5,  sunCol: 0xff8844, sunI: 0.6,  fillI: 0.2, bounceI: 0.25 },
    // sunrise (0.08)
    { t: 0.08, sky: 0x3a1830, fog: 0x3a1830, amb: 0x8866aa, ambI: 0.65, sunCol: 0xffaa66, sunI: 1.0,  fillI: 0.3, bounceI: 0.35 },
    // morning (0.15)
    { t: 0.15, sky: 0x4488cc, fog: 0x4488cc, amb: 0x88aacc, ambI: 0.85, sunCol: 0xffeebb, sunI: 1.4,  fillI: 0.45, bounceI: 0.40 },
    // noon (0.25)
    { t: 0.25, sky: 0x6699dd, fog: 0x5588bb, amb: 0x99bbdd, ambI: 1.0,  sunCol: 0xffffff, sunI: 1.8,  fillI: 0.55, bounceI: 0.50 },
    // afternoon (0.38)
    { t: 0.38, sky: 0x5588cc, fog: 0x4477aa, amb: 0x88aacc, ambI: 0.9,  sunCol: 0xffe8b0, sunI: 1.6,  fillI: 0.5, bounceI: 0.45 },
    // dusk (0.50)
    { t: 0.50, sky: 0x2a1028, fog: 0x2a1028, amb: 0x6644aa, ambI: 0.55, sunCol: 0xff6644, sunI: 0.6,  fillI: 0.2, bounceI: 0.25 },
    // twilight (0.58)
    { t: 0.58, sky: 0x0c0818, fog: 0x0c0818, amb: 0x3322aa, ambI: 0.35, sunCol: 0x4444aa, sunI: 0.15, fillI: 0.1, bounceI: 0.15 },
    // midnight (0.75)
    { t: 0.75, sky: 0x06040e, fog: 0x06040e, amb: 0x2222aa, ambI: 0.25, sunCol: 0x222266, sunI: 0.05, fillI: 0.05, bounceI: 0.10 },
    // pre-dawn (0.92)
    { t: 0.92, sky: 0x0c0818, fog: 0x0c0818, amb: 0x3322aa, ambI: 0.35, sunCol: 0x4444aa, sunI: 0.15, fillI: 0.08, bounceI: 0.12 },
    // loops back to dawn at 1.0
  ];

  function _sampleDayCycle(norm) {
    // Find the two surrounding keyframes
    let a = _dayKeys[_dayKeys.length - 1], b = _dayKeys[0];
    for (let i = 0; i < _dayKeys.length - 1; i++) {
      if (norm >= _dayKeys[i].t && norm < _dayKeys[i+1].t) {
        a = _dayKeys[i]; b = _dayKeys[i+1]; break;
      }
    }
    if (norm >= _dayKeys[_dayKeys.length - 1].t) {
      a = _dayKeys[_dayKeys.length - 1];
      b = _dayKeys[0];
    }
    const range = (b.t > a.t) ? (b.t - a.t) : (1.0 - a.t + b.t);
    const local = (norm >= a.t) ? (norm - a.t) : (norm + 1.0 - a.t);
    const f = range > 0 ? Math.min(1, local / range) : 0;
    return {
      sky:     _lerpColor(new THREE.Color(a.sky), new THREE.Color(b.sky), f),
      fog:     _lerpColor(new THREE.Color(a.fog), new THREE.Color(b.fog), f),
      amb:     _lerpColor(new THREE.Color(a.amb), new THREE.Color(b.amb), f),
      ambI:    a.ambI    + (b.ambI    - a.ambI)    * f,
      sunCol:  _lerpColor(new THREE.Color(a.sunCol), new THREE.Color(b.sunCol), f),
      sunI:    a.sunI    + (b.sunI    - a.sunI)    * f,
      fillI:   a.fillI   + (b.fillI   - a.fillI)   * f,
      bounceI: a.bounceI + (b.bounceI - a.bounceI) * f,
    };
  }

  let _lastPhase = null;
  const _phaseMessages = {
    dawn:  { text: "Dawn breaks over Arcana Mundi...",  color: "#ffaa66" },
    day:   { text: "The sun rises. Day creatures emerge.", color: "#ffe088" },
    dusk:  { text: "Dusk falls. Shadows grow longer...", color: "#cc6644" },
    night: { text: "Night has come. Dark creatures stir.", color: "#6688cc" },
  };

  function updateDayCycle(dt, scene) {
    _cycleTime += dt;
    const norm = getDayNorm();
    const phase = getDayPhase(norm);
    const s = _sampleDayCycle(norm);

    // Phase transition notification
    if (_lastPhase && phase !== _lastPhase) {
      const msg = _phaseMessages[phase];
      if (msg && typeof UI !== "undefined") {
        UI.addLog("[World] " + msg.text, "gold");
        if (typeof Effects !== "undefined") Effects.showEventText(msg.text, msg.color);
      }
    }
    _lastPhase = phase;

    if (!_lights || !scene) return;

    // Sky & fog — density shifts with time of day (thicker at night, thinner at noon)
    scene.background.copy(s.sky);
    if (scene.fog) {
      scene.fog.color.copy(s.fog);
      if (scene.fog.density !== undefined) {
        const nightK = 1.0 - s.ambI; // higher ambient = clearer; lower = foggier
        scene.fog.density = 0.014 + nightK * 0.012;
      }
    }

    // Ambient
    _lights.ambient.color.copy(s.amb);
    _lights.ambient.intensity = s.ambI;

    // Sun direction orbits across the sky
    const sunAngle = norm * Math.PI * 2; // full orbit
    const sunY = Math.sin(sunAngle) * 60 + 10; // goes below horizon at night
    const sunX = Math.cos(sunAngle) * 50;
    // Shadow camera follows player so shadows stay near the action
    const pPos = (typeof Player !== "undefined") ? Player.getPosition() : null;
    const targetZ = pPos ? pPos.z : 20;
    _lights.sun.position.set(sunX, Math.max(sunY, -10), targetZ);
    _lights.sun.target.position.set(0, 0, targetZ);
    _lights.sun.target.updateMatrixWorld();
    _lights.sun.color.copy(s.sunCol);
    _lights.sun.intensity = s.sunI;

    // Fill / bounce
    _lights.fill.intensity = s.fillI;
    _lights.bounce.intensity = s.bounceI;
  }

  const STONE = 0x888090;
  const STONE2 = 0x707080;
  const GRASS  = 0x2d7a1a;
  const DIRT   = 0x7a5c30;
  const WOOD   = 0x6b4226;

  // ---- Materials ----
  function mat(col, emit, emitInt) {
    // PBR material — roughness gives a natural look; metalness 0 for organic surfaces
    const m = new THREE.MeshStandardMaterial({
      color: col, flatShading: true,
      roughness: 0.82, metalness: 0.0,
    });
    if (emit !== undefined) {
      m.emissive = new THREE.Color(emit);
      m.emissiveIntensity = emitInt || 0.15;
    }
    return m;
  }
  // Metallic variant for armor, gates, weapons in the world
  function matMetal(col, emit, emitInt) {
    const m = new THREE.MeshStandardMaterial({
      color: col, flatShading: true,
      roughness: 0.35, metalness: 0.7,
    });
    if (emit !== undefined) {
      m.emissive = new THREE.Color(emit);
      m.emissiveIntensity = emitInt || 0.15;
    }
    return m;
  }

  // ---- Grassy ground texture (high detail) ----
  function makeGrassTexture() {
    const size = 1024;
    const canvas = document.createElement("canvas");
    canvas.width = size; canvas.height = size;
    const ctx = canvas.getContext("2d");
    // Rich base gradient — warmer at bottom, cooler at top
    const baseGrad = ctx.createLinearGradient(0, 0, 0, size);
    baseGrad.addColorStop(0, "#2d7a1a");
    baseGrad.addColorStop(0.5, "#287018");
    baseGrad.addColorStop(1, "#1e5a12");
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, size, size);
    // Noise-like variation patches — multi-scale for organic look
    const shades = ["#3a8a22","#256414","#1d5010","#368a28","#2a6a18","#44992e"];
    for (let layer = 0; layer < 3; layer++) {
      const count = [120, 260, 600][layer];
      const rMin  = [18, 6, 2][layer];
      const rMax  = [48, 18, 6][layer];
      for (let i = 0; i < count; i++) {
        const px = Math.random() * size, py = Math.random() * size;
        const r  = rMin + Math.random() * (rMax - rMin);
        ctx.fillStyle = shades[Math.floor(Math.random() * shades.length)];
        ctx.globalAlpha = 0.4 + Math.random() * 0.5;
        ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.globalAlpha = 1.0;
    // Tiny grass blade strokes for close-up detail
    for (let i = 0; i < 2000; i++) {
      const x = Math.random() * size, y = Math.random() * size;
      const len = 3 + Math.random() * 8;
      const ang = -Math.PI/2 + (Math.random() - 0.5) * 0.6;
      ctx.strokeStyle = shades[Math.floor(Math.random() * shades.length)];
      ctx.globalAlpha = 0.3 + Math.random() * 0.4;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      ctx.stroke();
    }
    ctx.globalAlpha = 1.0;
    // Dirt path (vertical strip = path to castle gate)
    const pathX = size / 2;
    const grad = ctx.createLinearGradient(pathX - 40, 0, pathX + 40, 0);
    grad.addColorStop(0, "transparent");
    grad.addColorStop(0.2, "#6B5335aa");
    grad.addColorStop(0.4, "#8B7355");
    grad.addColorStop(0.5, "#7a6345");
    grad.addColorStop(0.6, "#8B7355");
    grad.addColorStop(0.8, "#6B5335aa");
    grad.addColorStop(1, "transparent");
    ctx.fillStyle = grad;
    ctx.fillRect(pathX - 50, 0, 100, size);
    // Dirt flecks on path
    for (let i = 0; i < 300; i++) {
      const dx = pathX - 30 + Math.random() * 60;
      const dy = Math.random() * size;
      ctx.fillStyle = Math.random() < 0.5 ? "#5a4830" : "#9a8060";
      ctx.globalAlpha = 0.25 + Math.random() * 0.35;
      ctx.fillRect(dx, dy, 1 + Math.random() * 3, 1 + Math.random() * 2);
    }
    ctx.globalAlpha = 1.0;

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(8, 8);
    tex.anisotropy = 4;
    if (THREE.sRGBEncoding !== undefined) tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  // ---- Box helper ----
  function addBox(scene, x, y, z, w, h, d, material, castShadow) {
    const geo  = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(x, y + h / 2, z);
    if (castShadow) { mesh.castShadow = true; mesh.receiveShadow = true; }
    scene.add(mesh);
    return mesh;
  }

  function addWall(scene, x, z, w, d, h, material) {
    addBox(scene, x, 0, z, w, h, d, material, true);
    wallBoxes.push({ minX: x - w/2, maxX: x + w/2, minZ: z - d/2, maxZ: z + d/2 });
  }

  // ---- Tree ----
  function addTree(scene, x, z) {
    const group = new THREE.Group();
    // Trunk
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.3, 2, 6),
      mat(WOOD)
    );
    trunk.position.y = 1;
    group.add(trunk);
    // Foliage layers (3 cones)
    const colors = [0x1b5e20, 0x2e7d32, 0x388e3c];
    for (let i = 0; i < 3; i++) {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(1.6 - i * 0.3, 1.6, 6),
        mat(colors[i])
      );
      cone.position.y = 2.2 + i * 0.9;
      group.add(cone);
    }
    group.position.set(x, 0, z);
    scene.add(group);
    // Tree collision
    wallBoxes.push({ minX: x - 0.5, maxX: x + 0.5, minZ: z - 0.5, maxZ: z + 0.5 });
    return group;
  }

  // ---- NPC model ----
  function addNPC(scene, npcId, x, z, colorHex) {
    const group = new THREE.Group();
    const col   = parseInt(colorHex.replace("#",""), 16);
    const npc   = NPCS[npcId];
    const skinMat  = mat(0xf0d090);
    const bodyMat  = mat(col);
    const darkMat  = mat(0x1a1a2a);

    // Boots / feet
    for (const side of [-1,1]) {
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.28), mat(0x2a1a0a));
      boot.position.set(side*0.14, 0.1, 0.04);
      group.add(boot);
    }
    // Legs
    for (const side of [-1,1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.52, 0.2), mat(0x2a2a3a));
      leg.position.set(side*0.14, 0.46, 0);
      group.add(leg);
    }
    // Torso (tunic colored by class)
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.62, 0.3), bodyMat);
    torso.position.y = 0.97;
    group.add(torso);
    // Belt
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.1, 0.32), mat(0x1a0a00));
    belt.position.y = 0.69;
    group.add(belt);
    // Arms
    for (const side of [-1,1]) {
      const upper = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.36, 0.18), bodyMat);
      upper.position.set(side*0.38, 1.02, 0);
      group.add(upper);
      const lower = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.32, 0.15), skinMat);
      lower.position.set(side*0.38, 0.72, 0);
      group.add(lower);
    }
    // Neck
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.18), skinMat);
    neck.position.y = 1.34;
    group.add(neck);
    // Head
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.38), skinMat);
    head.position.y = 1.62;
    group.add(head);
    // Eyes
    for (const side of [-1,1]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.04), mat(0x1a1a2a));
      eye.position.set(side*0.1, 1.65, 0.19);
      group.add(eye);
    }

    // Role-based accessories
    if (npc) {
      if (npc.role === "merchant") {
        // Blacksmith: apron + flat cap
        const apron = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.55, 0.06), mat(0x5a3010));
        apron.position.set(0, 0.9, 0.17);
        group.add(apron);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.14, 6), mat(0x222222));
        cap.position.y = 1.88;
        group.add(cap);
        const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.05, 8), mat(0x181818));
        brim.position.y = 1.80;
        group.add(brim);
        // Hammer prop
        const hammer = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.55, 0.1), mat(0x5a5a6a));
        hammer.position.set(0.55, 0.75, 0);
        group.add(hammer);
        const hammerHead = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.18), mat(0x7a7a8a));
        hammerHead.position.set(0.55, 1.0, 0);
        group.add(hammerHead);
      } else if (npc.role === "trainer_alchemist") {
        // Mira: tall witch hat + potion
        const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.06, 8), mat(0x1a4a1a));
        hatBrim.position.y = 1.84;
        group.add(hatBrim);
        const hatTop = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.62, 6), mat(0x1a4a1a));
        hatTop.position.y = 2.19;
        group.add(hatTop);
        const potion = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.28, 6),
          new THREE.MeshLambertMaterial({ color:0x44ff88, emissive:new THREE.Color(0x00cc44), emissiveIntensity:0.7 }));
        potion.position.set(0.52, 0.78, 0.05);
        group.add(potion);
      } else if (npc.role === "trainer_enchanter") {
        // Enkara: pointed hood + staff
        const hood = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.7, 5), mat(0x4a0080));
        hood.position.y = 2.05;
        group.add(hood);
        const robe = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.3, 0.34), mat(0x3a0060));
        robe.position.y = 0.56;
        group.add(robe);
        // Staff
        const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.6, 5), mat(0x5a3a8a));
        staff.position.set(0.56, 0.85, 0);
        group.add(staff);
        const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0),
          new THREE.MeshLambertMaterial({ color:0xcc66ff, emissive:new THREE.Color(0x9900cc), emissiveIntensity:1.2 }));
        orb.position.set(0.56, 1.67, 0);
        group.add(orb);
      } else if (npc.role === "trainer_knight") {
        // Garrison: full helm + sword
        const helm = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.38, 0.42), mat(0x8090a0));
        helm.position.y = 1.84;
        group.add(helm);
        const visor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.08), mat(0x5060708));
        visor.position.set(0, 1.65, 0.22);
        group.add(visor);
        const chest = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.65, 0.18), mat(0x8090a0));
        chest.position.set(0, 0.97, 0.09);
        group.add(chest);
        const sword = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.85, 0.07), mat(0xccccdd));
        sword.position.set(0.62, 0.76, 0);
        group.add(sword);
      } else if (npc.role === "trainer_summoner") {
        // Ryuk: hood + spirit orb
        const hood = new THREE.Mesh(new THREE.SphereGeometry(0.28, 6, 5), mat(0x2a0050));
        hood.position.y = 1.8;
        group.add(hood);
        const cloak = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.52, 0.72, 6), mat(0x1a0040));
        cloak.position.y = 0.6;
        group.add(cloak);
        const orbFloat = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0),
          new THREE.MeshLambertMaterial({ color:0x7c4dff, emissive:new THREE.Color(0x5500ff), emissiveIntensity:1.5 }));
        orbFloat.position.set(0.55, 1.1, 0);
        group.add(orbFloat);
      } else if (npc.role === "lore_master") {
        // Velius: academic robe + open tome + spectacles
        const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 0.7, 6), mat(0x1a3a6a));
        robe.position.y = 0.55;
        group.add(robe);
        const collar = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.12, 0.32), mat(0xf5f0e0));
        collar.position.y = 1.28;
        group.add(collar);
        // Spectacles (two small torus rings)
        for (const side of [-1,1]) {
          const lens = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.014, 5, 10), mat(0xc0a040));
          lens.position.set(side*0.1, 1.66, 0.20);
          group.add(lens);
        }
        // Open tome (flat box held in left hand)
        const book = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.26), mat(0x4a2a0a));
        book.position.set(-0.52, 0.9, 0.08);
        book.rotation.z = 0.25;
        group.add(book);
        // Glowing page rune
        const page = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.20),
          new THREE.MeshLambertMaterial({ color:0x88ccff, emissive:new THREE.Color(0x3366ff), emissiveIntensity:0.9, side:THREE.DoubleSide }));
        page.position.set(-0.52, 0.93, 0.09);
        page.rotation.set(-0.1, 0.25, 0.25);
        group.add(page);
      } else if (npc.role === "rare_merchant") {
        // Kael: wide-brim traveler hat + backpack + crossbow on back
        const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.06, 8), mat(0x3e2210));
        hatBrim.position.y = 1.82;
        group.add(hatBrim);
        const hatCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.36, 7), mat(0x3e2210));
        hatCrown.position.y = 2.07;
        group.add(hatCrown);
        // Hat band
        const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.06, 7), mat(0xd4a017));
        hatBand.position.y = 1.90;
        group.add(hatBand);
        // Backpack
        const pack = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.46, 0.22), mat(0x5c3a1a));
        pack.position.set(0, 0.98, -0.24);
        group.add(pack);
        // Pack strap
        const strap = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.58, 0.06), mat(0x3a2010));
        strap.position.set(0, 0.96, -0.12);
        group.add(strap);
        // Crossbow on back (horizontal)
        const cbody = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.1, 0.1), mat(0x5a4030));
        cbody.position.set(0, 1.4, -0.22);
        group.add(cbody);
        const cstock = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.28), mat(0x5a4030));
        cstock.position.set(0.20, 1.4, -0.22);
        group.add(cstock);
      } else if (npc.role === "guide") {
        // Road guides: hooded cloak + lantern
        const cloak = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.46, 0.65, 6), mat(col));
        cloak.position.y = 0.58;
        group.add(cloak);
        const hood = new THREE.Mesh(new THREE.SphereGeometry(0.26, 6, 5), mat(col));
        hood.position.y = 1.82;
        group.add(hood);
        // Lantern (glowing)
        const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.14),
          new THREE.MeshLambertMaterial({ color: 0xffcc00, emissive: new THREE.Color(0xff8800), emissiveIntensity: 1.5 }));
        lantern.position.set(0.52, 0.85, 0.05);
        group.add(lantern);
        const lanternHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.32, 4), mat(0x3a3a3a));
        lanternHandle.position.set(0.52, 1.0, 0.05);
        group.add(lanternHandle);
      }
    }

    // Floating quest/interaction diamond above head
    const indicator = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.11, 0),
      new THREE.MeshLambertMaterial({ color:0xffd700, emissive:new THREE.Color(0xffa000), emissiveIntensity:1.2 })
    );
    indicator.position.y = 2.55;
    indicator.userData.isIndicator = true;
    group.add(indicator);

    // Warm NPC glow
    const light = new THREE.PointLight(col, 0.7, 5);
    light.position.y = 1.8;
    group.add(light);

    group.position.set(x, 0, z);
    scene.add(group);
    npcObjects.push({ mesh: group, npcId, position: new THREE.Vector3(x, 0, z) });
    return group;
  }

  // ---- Castle ----
  function buildCastle(scene) {
    const wallMat  = mat(0x8a8898, 0x303050, 0.06);
    const wall2Mat = mat(0x6a6a7a, 0x202040, 0.05);
    const roofMat  = mat(0x3a2a5a, 0x300060, 0.18);
    const stoneMat = mat(0x707080, 0x202030, 0.04);

    const CX = 0, CZ = -16; // castle center

    // ---- Outer walls (30 x 26 footprint) ----
    const W = 15, Wd = 13; // half-width, half-depth
    const wallH = 6, wallT = 1.4;
    const GATE_HALF = 3.5; // gate half-width (7 unit opening)

    // North wall (solid)
    addWall(scene, CX, CZ - Wd, W*2, wallT, wallH, wallMat);
    // East / West walls
    addWall(scene, CX - W, CZ, wallT, Wd*2, wallH, wallMat);
    addWall(scene, CX + W, CZ, wallT, Wd*2, wallH, wallMat);

    // South wall: TWO sections with a gap in the middle (the gate)
    // Left section: from x = -W(-15) to x = -GATE_HALF(-3.5), width = 11.5, center at -9.25
    const gateSecW = W - GATE_HALF; // 11.5
    addWall(scene, CX - (GATE_HALF + gateSecW/2), CZ + Wd, gateSecW, wallT, wallH, wallMat);
    addWall(scene, CX + (GATE_HALF + gateSecW/2), CZ + Wd, gateSecW, wallT, wallH, wallMat);

    // Gate arch above gap
    addBox(scene, CX, wallH, CZ + Wd, GATE_HALF*2, 2, wallT + 0.4, wallMat, false);
    // Gate side pillars
    addBox(scene, CX - GATE_HALF, 0, CZ + Wd, 1.0, wallH + 1.5, wallT + 0.4, wall2Mat, false);
    addBox(scene, CX + GATE_HALF, 0, CZ + Wd, 1.0, wallH + 1.5, wallT + 0.4, wall2Mat, false);

    // Battlements on top of north wall
    for (let bx = -13; bx <= 13; bx += 2.5) {
      addBox(scene, CX + bx, wallH, CZ - Wd, 1.2, 1.2, 1.2, wall2Mat, false);
    }
    // Battlements on south wall sections (skip gate gap)
    for (let bx = -13; bx <= -5; bx += 2.5) {
      addBox(scene, CX + bx, wallH, CZ + Wd, 1.2, 1.2, 1.2, wall2Mat, false);
    }
    for (let bx = 5; bx <= 13; bx += 2.5) {
      addBox(scene, CX + bx, wallH, CZ + Wd, 1.2, 1.2, 1.2, wall2Mat, false);
    }
    for (let bz = -11; bz <= 11; bz += 2.5) {
      addBox(scene, CX - W, wallH, CZ + bz, 1.2, 1.2, 1.2, wall2Mat, false);
      addBox(scene, CX + W, wallH, CZ + bz, 1.2, 1.2, 1.2, wall2Mat, false);
    }

    // ---- Courtyard stone floor ----
    const courtGeo = new THREE.PlaneGeometry(W*2 - 2, Wd*2 - 2);
    const courtMat = new THREE.MeshLambertMaterial({ color: 0x5a5868, flatShading: true });
    const court = new THREE.Mesh(courtGeo, courtMat);
    court.rotation.x = -Math.PI / 2;
    court.position.set(CX, 0.02, CZ);
    court.receiveShadow = true;
    scene.add(court);

    // ---- Courtyard stone pillars (4 columns, both rows inside courtyard) ----
    // CZ+5 = near keep entrance; CZ+9 = midway toward gate. CZ-1 was inside the keep — moved.
    for (const [px, pz] of [[CX-7, CZ+5],[CX+7, CZ+5],[CX-7, CZ+9],[CX+7, CZ+9]]) {
      addBox(scene, px, 0, pz, 0.85, wallH * 0.7, 0.85, stoneMat, true);
      addBox(scene, px, wallH * 0.7, pz, 1.25, 0.32, 1.25, wall2Mat, false); // capital
      wallBoxes.push({ minX: px - 0.5, maxX: px + 0.5, minZ: pz - 0.5, maxZ: pz + 0.5 });
    }

    // ---- Courtyard centerpiece well (between the two pillar rows) ----
    buildWell(scene, CX, CZ + 7); // z=-9: framed by pillars at z=-7 (front) and z=-11 (back)

    // ---- Corner towers ----
    const towers = [[-W, CZ-Wd], [W, CZ-Wd], [-W, CZ+Wd], [W, CZ+Wd]];
    for (const [tx, tz] of towers) {
      const tH = wallH + 4;
      addBox(scene, tx, 0, tz, 4, tH, 4, wallMat, true);
      wallBoxes.push({ minX: tx-2, maxX: tx+2, minZ: tz-2, maxZ: tz+2 });
      // Cone roof
      const roof = new THREE.Mesh(new THREE.ConeGeometry(3.2, 3, 4), roofMat);
      roof.position.set(tx, tH + 1.5, tz);
      roof.rotation.y = Math.PI / 4;
      scene.add(roof);
    }

    // ---- Keep (main hall, back of castle) ----
    // Built from individual walls so the south door is accessible
    const keepX = CX, keepZ = CZ - 5;
    const KW = 8, KD = 5;
    const keepDoor   = 2.5;           // door half-width → 5-unit opening
    const keepSideW  = KW - keepDoor; // 5.5-unit wall sections flanking door

    // North wall (solid)
    addWall(scene, keepX,                             keepZ - KD,  KW * 2,    1.2, 7, wall2Mat);
    // East / West walls (full depth + corner overlap)
    addWall(scene, keepX + KW,                        keepZ,       1.2, KD*2 + 1.2, 7, wall2Mat);
    addWall(scene, keepX - KW,                        keepZ,       1.2, KD*2 + 1.2, 7, wall2Mat);
    // South wall: two flanks with door gap in center
    addWall(scene, keepX - (keepDoor + keepSideW/2),  keepZ + KD,  keepSideW, 1.2, 7, wall2Mat);
    addWall(scene, keepX + (keepDoor + keepSideW/2),  keepZ + KD,  keepSideW, 1.2, 7, wall2Mat);
    // Door arch lintel
    addBox(scene, keepX, 7, keepZ + KD, keepDoor * 2, 1.6, 1.4, wall2Mat, false);
    // Door side pillars
    addBox(scene, keepX - keepDoor, 0, keepZ + KD, 0.9, 7 + 1.4, 1.5, stoneMat, false);
    addBox(scene, keepX + keepDoor, 0, keepZ + KD, 0.9, 7 + 1.4, 1.5, stoneMat, false);

    // Roof
    addBox(scene, keepX, 7, keepZ, KW * 2, 1.5, KD * 2, roofMat, true);
    // Keep stone floor
    const kfloor = new THREE.Mesh(new THREE.PlaneGeometry(KW*2 - 1.4, KD*2 - 1.4), mat(0x484656));
    kfloor.rotation.x = -Math.PI / 2;
    kfloor.position.set(keepX, 0.03, keepZ);
    kfloor.receiveShadow = true;
    scene.add(kfloor);

    // ---- Throne (back of keep) ----
    const throneZ = keepZ - KD + 1.2; // near north wall
    addBox(scene, keepX, 0, throneZ,           1.8, 0.55, 1.2, wall2Mat, false); // seat
    addBox(scene, keepX, 0.55, throneZ - 0.5,  1.8, 2.4,  0.22, stoneMat, false); // backrest
    addBox(scene, keepX - 0.85, 0, throneZ,    0.2, 0.95, 1.1, stoneMat, false); // L arm
    addBox(scene, keepX + 0.85, 0, throneZ,    0.2, 0.95, 1.1, stoneMat, false); // R arm
    // Throne crown spires
    for (const ox of [-0.6, 0, 0.6]) {
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.7, 4), roofMat);
      spire.position.set(keepX + ox, 3.2, throneZ - 0.5);
      spire.rotation.y = Math.PI / 4;
      scene.add(spire);
    }
    // Throne ambient glow
    const throneLight = new THREE.PointLight(0x3344cc, 1.4, 9);
    throneLight.position.set(keepX, 3.0, throneZ);
    scene.add(throneLight);

    // ---- Interior wall banners ----
    const bannerR = mat(0x780018, 0x500010, 0.14);
    const bannerB = mat(0x00346a, 0x002050, 0.14);
    const bannerGold = mat(0x9a7a00, 0x7a5a00, 0.10);
    for (const [bx, bmat] of [[-KW + 0.7, bannerR], [KW - 0.7, bannerB]]) {
      // Hanging banner
      const banner = new THREE.Mesh(new THREE.BoxGeometry(0.1, 3.8, 1.2), bmat);
      banner.position.set(keepX + bx, 3.2, keepZ);
      scene.add(banner);
      // Gold top trim
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, 1.35), bannerGold);
      trim.position.set(keepX + bx, 5.2, keepZ);
      scene.add(trim);
    }
    // North wall banner (center, above throne)
    const bigBanner = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.1, 3.6), bannerR);
    bigBanner.position.set(keepX, 4.5, keepZ - KD + 0.65);
    scene.add(bigBanner);

    // ---- Interior lighting (wall-mounted torches) ----
    // Courtyard inner-wall torches: on inside face of east/west outer walls, plus south facing north
    // Keep interior torches: on east/west keep walls
    // Note: CZ-10 = -26 was exactly the keep north wall — moved to safer positions.
    const torchDefs = [
      // [x, z] positions — all at y=3.2 on wall surfaces
      [CX - 12, CZ - 3 ],  // west courtyard inner wall
      [CX + 12, CZ - 3 ],  // east courtyard inner wall
      [CX - 12, CZ + 7 ],  // west courtyard, south section
      [CX + 12, CZ + 7 ],  // east courtyard, south section
      [keepX - 6.5, keepZ + 3 ],  // keep west wall, south
      [keepX + 6.5, keepZ + 3 ],  // keep east wall, south
      [keepX - 6.5, keepZ - 2 ],  // keep west wall, north
      [keepX + 6.5, keepZ - 2 ],  // keep east wall, north
    ];
    for (const [tx, tz] of torchDefs) {
      // Wall bracket
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.10, 0.22), mat(0x3a2510));
      bracket.position.set(tx, 3.10, tz);
      scene.add(bracket);
      // Torch handle
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.48, 5), mat(WOOD));
      handle.position.set(tx, 3.32, tz);
      scene.add(handle);
      // Outer flame cone
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.26, 5), mat(0xff6600, 0xff3300, 1.4));
      flame.position.set(tx, 3.60, tz);
      scene.add(flame);
      // Inner brighter core
      const core = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.15, 4), mat(0xffdd00, 0xffbb00, 1.8));
      core.position.set(tx, 3.62, tz);
      scene.add(core);
      // Light
      const tLight = new THREE.PointLight(0xff9944, 1.0, 9);
      tLight.position.set(tx, 3.65, tz);
      scene.add(tLight);
      _torchLights.push(tLight);
    }

    // ---- Interactables inside keep ----
    // Alchemy table (left room)
    buildAlchemyTable(scene, keepX - 5, keepZ);
    // Enchantment altar (right room)
    buildEnchantAltar(scene, keepX + 5, keepZ);

    // ---- NPCs ----
    addNPC(scene, "aldric",     CX,      CZ + 8,  NPCS.aldric.color);
    addNPC(scene, "mira",       keepX - 5, keepZ + 1, NPCS.mira.color);       // by alchemy table
    addNPC(scene, "enkara",     keepX + 5, keepZ + 1, NPCS.enkara.color);     // by enchantment altar
    addNPC(scene, "garrison",   keepX - 2, keepZ + 3, NPCS.garrison.color);   // south-center area
    addNPC(scene, "beast_tamer",keepX + 2, keepZ - 2, NPCS.beast_tamer.color);// north-east area
    addNPC(scene, "arcane_scholar", keepX + 4, keepZ - 2, NPCS.arcane_scholar.color); // north-east, by throne
  }

  function buildAlchemyTable(scene, x, z) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);

    // Stone slab top
    const top = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.14, 1.5), mat(0x5a5068));
    top.position.y = 0.97;
    group.add(top);
    // Wood frame under slab
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.72, 1.3), mat(WOOD));
    frame.position.y = 0.58;
    group.add(frame);
    // Legs
    for (const [lx, lz] of [[-1.0,-0.6],[1.0,-0.6],[-1.0,0.6],[1.0,0.6]]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.5, 0.16), mat(0x3a2010));
      leg.position.set(lx, 0.25, lz);
      group.add(leg);
    }
    // Shelf under table
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.08, 1.1), mat(WOOD));
    shelf.position.y = 0.26;
    group.add(shelf);

    // Potion bottles on table
    const potColors = [0xff2244, 0x2266ff, 0x22ee66];
    for (let i = 0; i < 3; i++) {
      const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.09, 0.32, 7),
        new THREE.MeshLambertMaterial({ color: potColors[i], emissive: new THREE.Color(potColors[i]), emissiveIntensity:0.5, transparent:true, opacity:0.88 }));
      bottle.position.set(-0.55 + i*0.5, 1.21, -0.38);
      group.add(bottle);
      const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.07, 5), mat(0x6b3a10));
      cork.position.set(-0.55 + i*0.5, 1.39, -0.38);
      group.add(cork);
    }
    // Mortar & pestle
    const mortar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.15, 8), mat(0x888090));
    mortar.position.set(0.68, 1.07, 0.12);
    group.add(mortar);
    const pestle = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.07, 0.32, 6), mat(0x9a9090));
    pestle.position.set(0.72, 1.24, 0.18);
    pestle.rotation.z = 0.4;
    group.add(pestle);
    // Open book
    for (const side of [-1,1]) {
      const page = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.38), mat(0xeee8d0));
      page.position.set(side*0.14, 1.02, 0.4);
      page.rotation.z = side * -0.12;
      group.add(page);
    }

    // Floating crystal
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0),
      new THREE.MeshLambertMaterial({ color:0x00ffaa, emissive:new THREE.Color(0x00cc66), emissiveIntensity:1.0, transparent:true, opacity:0.92 }));
    crystal.position.y = 1.62;
    group.add(crystal);

    const cLight = new THREE.PointLight(0x00cc66, 2.8, 8);
    cLight.position.y = 1.7;
    group.add(cLight);
    group.userData.light = cLight;
    group.userData.crystal = crystal;
    scene.add(group);
    interactables.push({ mesh: group, type: "alchemy", position: new THREE.Vector3(x, 0, z) });
  }

  function buildEnchantAltar(scene, x, z) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);

    // Three stepped platform tiers
    const tier1 = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.3, 0.22, 10), mat(0x1a0a2a));
    tier1.position.y = 0.11;
    group.add(tier1);
    const tier2 = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.8, 0.22, 10), mat(0x150825));
    tier2.position.y = 0.33;
    group.add(tier2);
    const tier3 = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.4, 0.22, 10), mat(0x0d0420));
    tier3.position.y = 0.55;
    group.add(tier3);

    // Rune ring (DoubleSide so it's visible)
    const runeRingMat = new THREE.MeshLambertMaterial({
      color: 0xcc44ff, emissive: new THREE.Color(0xaa00ee), emissiveIntensity: 1.2,
      side: THREE.DoubleSide, transparent: true, opacity: 0.88,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.05, 18), runeRingMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.67;
    group.add(ring);

    // Four outer stone pillars
    for (let i = 0; i < 4; i++) {
      const a = (i/4)*Math.PI*2 + Math.PI/4;
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 1.1, 6), mat(0x2a1040));
      pillar.position.set(Math.cos(a)*1.35, 0.55, Math.sin(a)*1.35);
      group.add(pillar);
      // Gem cap on each pillar
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0),
        new THREE.MeshLambertMaterial({ color:0xee88ff, emissive:new THREE.Color(0xcc00ff), emissiveIntensity:0.9 }));
      gem.position.set(Math.cos(a)*1.35, 1.17, Math.sin(a)*1.35);
      group.add(gem);
    }

    // Central column
    const column = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.9, 8), mat(0x2a1040));
    column.position.y = 0.75;
    group.add(column);

    // Center crystal (large, glowing)
    const centerGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0),
      new THREE.MeshLambertMaterial({ color:0xee44ff, emissive:new THREE.Color(0xcc00cc), emissiveIntensity:1.5, transparent:true, opacity:0.95 }));
    centerGem.position.y = 1.32;
    group.add(centerGem);

    // Three orbiting crystals (larger, brighter)
    for (let i = 0; i < 3; i++) {
      const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0),
        new THREE.MeshLambertMaterial({ color:0xff99ff, emissive:new THREE.Color(0xdd00ff), emissiveIntensity:1.8, transparent:true, opacity:0.92 }));
      c.userData.orbitAngle  = (i/3)*Math.PI*2;
      c.userData.orbitRadius = 0.72;
      c.userData.isOrbitCrystal = true;
      group.add(c);
    }

    // Main light
    const aLight = new THREE.PointLight(0xcc44ff, 3.5, 12);
    aLight.position.y = 1.8;
    group.add(aLight);
    group.userData.light = aLight;

    scene.add(group);
    interactables.push({ mesh: group, type: "enchant", position: new THREE.Vector3(x, 0, z) });
  }

  // ---- Courtyard well ----
  function buildWell(scene, x, z) {
    const stone = mat(0x686878, 0x181828, 0.06);
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x1a5f8f, emissive: new THREE.Color(0x0a2f5f), emissiveIntensity: 0.55,
      transparent: true, opacity: 0.84,
      roughness: 0.1, metalness: 0.3,
    });

    const group = new THREE.Group();
    group.position.set(x, 0, z);

    // Outer stone basin ring
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.50, 0.38, 12), stone);
    basin.position.y = 0.19;
    group.add(basin);
    // Inner wall (slightly smaller)
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.98, 0.52, 12), stone);
    inner.position.y = 0.50;
    group.add(inner);
    // Water surface
    const water = new THREE.Mesh(new THREE.CircleGeometry(0.82, 14), waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.y = 0.70;
    group.add(water);
    // Wooden arch posts
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.085, 1.45, 6), mat(WOOD));
      post.position.set(side * 0.72, 0.98, 0);
      group.add(post);
    }
    // Cross-bar
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.10, 0.10), mat(WOOD));
    bar.position.y = 1.74;
    group.add(bar);
    // Hanging rope + bucket
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.62, 4), mat(0x9a7a40));
    rope.position.set(0, 1.43, 0);
    group.add(rope);
    const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.095, 0.22, 7), mat(0x5a3a1a));
    bucket.position.set(0, 1.09, 0);
    group.add(bucket);

    // Glow from water surface
    const wLight = new THREE.PointLight(0x2299dd, 1.0, 7);
    wLight.position.y = 0.8;
    group.add(wLight);

    scene.add(group);
    // Small collision box (player can walk around it)
    wallBoxes.push({ minX: x - 1.2, maxX: x + 1.2, minZ: z - 1.2, maxZ: z + 1.2 });
  }

  // ---- Campfire builder ----
  function buildCampfire(scene, x, z) {
    const cfAsh = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.55, 0.06, 8), mat(0x2a2020));
    cfAsh.position.set(x, 0.03, z); scene.add(cfAsh);
    for (let i = 0; i < 5; i++) {
      const a = (i/5)*Math.PI*2;
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.095, 0.95, 5), mat(0x4a2510));
      log.position.set(x+Math.cos(a)*0.46, 0.10, z+Math.sin(a)*0.46);
      log.rotation.set(1.35, a, 0); scene.add(log);
    }
    const outerFlame = new THREE.Mesh(new THREE.ConeGeometry(0.24,0.72,5), mat(0xff6600,0xff3300,1.6));
    outerFlame.position.set(x, 0.42, z); scene.add(outerFlame);
    const innerFlame = new THREE.Mesh(new THREE.ConeGeometry(0.13,0.44,4), mat(0xffcc00,0xff8800,2.2));
    innerFlame.position.set(x, 0.52, z); scene.add(innerFlame);
    for (const [sx,sz] of [[x-1.3,z+0.6],[x+0.9,z+1.1],[x+1.2,z-0.7],[x-0.5,z-1.2]])
      addBox(scene,sx,0,sz,0.55,0.32,0.5,mat(0x5a5a6a),false);
    const fl = new THREE.PointLight(0xff7733, 2.4, 14);
    fl.position.set(x, 0.9, z); scene.add(fl); _torchLights.push(fl);
  }

  // ---- Road-side torch post ----
  function buildRoadTorch(scene, x, z) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06,0.08,2.6,5), mat(WOOD));
    post.position.set(x,1.3,z); scene.add(post);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.10,0.26,5), mat(0xff6600,0xff3300,1.4));
    flame.position.set(x,2.7,z); scene.add(flame);
    const core = new THREE.Mesh(new THREE.ConeGeometry(0.055,0.15,4), mat(0xffdd00,0xffbb00,1.8));
    core.position.set(x,2.72,z); scene.add(core);
    const tl = new THREE.PointLight(0xff9944, 1.0, 12);
    tl.position.set(x,2.8,z); scene.add(tl); _torchLights.push(tl);
  }

  // ---- Lore stone builder ----
  function buildLoreStone(scene, x, z, title, text, color) {
    const col = color || 0x5566aa;
    const g = new THREE.Group();
    // Stone slab
    const slab = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.4, 0.2), mat(0x444466, col, 0.08));
    slab.position.y = 0.7; g.add(slab);
    // Rune glow strip
    const rune = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.06, 0.22), mat(col, col, 0.8));
    rune.position.y = 1.0; g.add(rune);
    // Small base
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.15, 0.4), mat(0x333344));
    base.position.y = 0.075; g.add(base);
    g.position.set(x, 0, z);
    scene.add(g);
    loreStones.push({ position: new THREE.Vector3(x, 0, z), text, title, mesh: g });
    wallBoxes.push({ minX: x - 0.4, maxX: x + 0.4, minZ: z - 0.25, maxZ: z + 0.25 });
  }

  // ---- Rest shrine builder ----
  function buildRestShrine(scene, x, z) {
    const g = new THREE.Group();
    // Stone platform
    const plat = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.4, 0.2, 8), mat(0x667788));
    plat.position.y = 0.1; g.add(plat);
    // Central crystal
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), mat(0x44ddff, 0x00aaff, 1.0));
    crystal.position.y = 1.0; g.add(crystal);
    // Crystal pillar
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.10, 0.8, 5), mat(0x556688));
    pillar.position.y = 0.5; g.add(pillar);
    // Glow light
    const light = new THREE.PointLight(0x44ccff, 0.8, 8);
    light.position.y = 1.2; g.add(light);
    _torchLights.push(light);
    g.position.set(x, 0, z);
    scene.add(g);
    restShrines.push({ position: new THREE.Vector3(x, 0, z), mesh: g });
    wallBoxes.push({ minX: x - 1.2, maxX: x + 1.2, minZ: z - 1.2, maxZ: z + 1.2 });
  }

  // ---- Training Grounds (tutorial area west of spawn) ----
  // A fenced yard at (-22, 0, 10) where players can read instructional
  // lore stones, practice on wooden dummies, and fight two weak slimes
  // in a safe space. Entrance faces the main road.
  function buildTutorialArea(scene) {
    const CX = -22, CZ = 10;        // yard center
    const HW = 8, HD = 11;           // half-width, half-depth
    const woodMat  = mat(WOOD);
    const dirtMat  = new THREE.MeshLambertMaterial({ color: 0x8a6a44 });
    const strawMat = mat(0xc8a04a, 0x6a5020, 0.15);

    // Dirt/sand training floor, layered slightly above grass
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2, HD * 2), dirtMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(CX, 0.02, CZ);
    floor.receiveShadow = true;
    scene.add(floor);

    // ---- Fence perimeter (posts + top rail) with a 3-unit gap on the east side ----
    function fencePost(x, z) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.1, 0.18), woodMat);
      p.position.set(x, 0.55, z); p.castShadow = true; scene.add(p);
      wallBoxes.push({ minX: x - 0.15, maxX: x + 0.15, minZ: z - 0.15, maxZ: z + 0.15 });
    }
    function fenceRail(x, z, len, axis /* "x" | "z" */) {
      const w = axis === "x" ? len : 0.1;
      const d = axis === "x" ? 0.1 : len;
      const r = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, d), woodMat);
      r.position.set(x, 0.88, z); scene.add(r);
    }

    // North wall (z = CZ + HD): solid
    for (let x = CX - HW; x <= CX + HW; x += 2) fencePost(x, CZ + HD);
    fenceRail(CX, CZ + HD, HW * 2, "x");
    // South wall (z = CZ - HD): solid
    for (let x = CX - HW; x <= CX + HW; x += 2) fencePost(x, CZ - HD);
    fenceRail(CX, CZ - HD, HW * 2, "x");
    // West wall (x = CX - HW): solid
    for (let z = CZ - HD; z <= CZ + HD; z += 2) fencePost(CX - HW, z);
    fenceRail(CX - HW, CZ, HD * 2, "z");
    // East wall (x = CX + HW): gap in middle (from CZ-1.5 to CZ+1.5)
    for (let z = CZ - HD; z <= CZ + HD; z += 2) {
      if (z > CZ - 2 && z < CZ + 2) continue; // leave gap for entrance
      fencePost(CX + HW, z);
    }
    fenceRail(CX + HW, CZ - (HD + 2) / 2 - 0.5, HD - 2, "z"); // south half rail
    fenceRail(CX + HW, CZ + (HD + 2) / 2 + 0.5, HD - 2, "z"); // north half rail

    // ---- Entrance arch over the gap ----
    const archL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.6, 0.22), woodMat);
    archL.position.set(CX + HW, 1.3, CZ - 1.8); scene.add(archL);
    const archR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.6, 0.22), woodMat);
    archR.position.set(CX + HW, 1.3, CZ + 1.8); scene.add(archR);
    const archTop = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.25, 4.2), woodMat);
    archTop.position.set(CX + HW, 2.7, CZ); scene.add(archTop);
    const archSign = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.5, 2.4), strawMat);
    archSign.position.set(CX + HW + 0.05, 2.25, CZ); scene.add(archSign);

    // Torch by the entrance so it lights at night
    buildRoadTorch(scene, CX + HW - 1.5, CZ - 2.5);

    // ---- Welcome lore stone just inside the entrance ----
    buildLoreStone(
      scene, CX + HW - 2.5, CZ - 0.5,
      "Training Grounds",
      "Welcome, Candidate. Use this yard to practice before the road north.\n" +
      "Read the signs, strike the dummies, and test your blade on the slimes.",
      0x4fc3f7,
    );

    // ---- Station 1: Movement (back-left corner) ----
    buildLoreStone(
      scene, CX - HW + 2, CZ + HD - 3,
      "Sign: Footwork",
      "WASD to walk. Hold Shift + forward to sprint.\n" +
      "Tap Shift while still to dodge-roll; you have brief i-frames.",
      0x88ddff,
    );

    // ---- Station 2: Combat (mid-left) ----
    buildLoreStone(
      scene, CX - HW + 2, CZ,
      "Sign: Striking",
      "Left-click or Space to attack with your equipped weapon.\n" +
      "Chain hits quickly to build a combo and boost damage.",
      0xffcc44,
    );

    // ---- Station 3: Skills & Survival (back-right) ----
    buildLoreStone(
      scene, CX + HW - 2.5, CZ + HD - 3,
      "Sign: The System",
      "Press 1-4 for skills (they use MP). Tab = inventory, C = status.\n" +
      "F5 quick-saves, F9 quick-loads. Esc opens the pause menu.",
      0xaa88ff,
    );

    // ---- Practice dummies (wooden posts with straw heads) ----
    function buildDummy(x, z) {
      const g = new THREE.Group();
      // Stake in ground
      const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.10, 0.3, 5), woodMat);
      stake.position.y = 0.15; g.add(stake);
      // Body post
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 1.4, 6), woodMat);
      body.position.y = 1.0; g.add(body);
      // Cross-arms
      const arms = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.12, 0.12), woodMat);
      arms.position.y = 1.35; g.add(arms);
      // Straw head
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 6), strawMat);
      head.position.y = 1.8; g.add(head);
      // Target band (red ring on chest)
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.12, 8), mat(0xaa2222, 0x551111, 0.2));
      band.position.y = 1.15; g.add(band);
      g.position.set(x, 0, z);
      g.traverse(o => { if (o.isMesh) o.castShadow = true; });
      scene.add(g);
      wallBoxes.push({ minX: x - 0.22, maxX: x + 0.22, minZ: z - 0.22, maxZ: z + 0.22 });
    }
    buildDummy(CX + 2, CZ - 4);
    buildDummy(CX + 4, CZ - 2);
    buildDummy(CX + 2.5, CZ + 2);
  }

  // ---- World build ----
  function build(scene) {
    // ============================================================
    // STARFIELD + MOON (enhanced)
    // ============================================================
    const starPos = new Float32Array(3 * 800);
    const starCols = new Float32Array(3 * 800);
    for (let i = 0; i < 800; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi   = Math.acos(Math.random() * 0.88);
      const r     = 185;
      starPos[i*3]   = r * Math.sin(phi) * Math.cos(theta);
      starPos[i*3+1] = r * Math.cos(phi);
      starPos[i*3+2] = r * Math.sin(phi) * Math.sin(theta);
      const warm = Math.random();
      starCols[i*3]   = 0.8 + warm*0.2;
      starCols[i*3+1] = 0.85 + (1-warm)*0.15;
      starCols[i*3+2] = 0.9 + Math.random()*0.1;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute("color", new THREE.BufferAttribute(starCols, 3));
    scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({
      size: 1.0, sizeAttenuation: true, vertexColors: true, transparent: true, opacity: 0.92
    })));

    const moon = new THREE.Mesh(new THREE.SphereGeometry(5.5, 18, 14), new THREE.MeshBasicMaterial({ color: 0xd8e4f5 }));
    moon.position.set(-65, 92, -140); scene.add(moon);
    const moonHalo = new THREE.Mesh(new THREE.SphereGeometry(8, 14, 10),
      new THREE.MeshBasicMaterial({ color: 0x8899cc, transparent: true, opacity: 0.12, side: THREE.BackSide }));
    moonHalo.position.copy(moon.position); scene.add(moonHalo);
    const moonLight = new THREE.PointLight(0x5566aa, 0.8, 400);
    moonLight.position.copy(moon.position); scene.add(moonLight);

    // ============================================================
    // LINEAR WORLD: Castle → Starter → Long Road with Biomes
    // Road goes positive Z direction. Castle at z=-16, road from z=0 to z=300
    // ============================================================
    // Biome zones along Z:
    //   z=0-40:    Verdant Fields (starter)
    //   z=40-90:   Ancient Ruins
    //   z=90-140:  Wolfwood (dark forest)
    //   z=140-190: Shadow Marsh
    //   z=190-240: Frost Tundra
    //   z=240-280: Volcanic Badlands
    //   z=280-310: Boss Arena (The Warden)

    // ---- GROUND ----
    // Main grass ground
    const groundGeo = new THREE.PlaneGeometry(80, 360);
    const groundMat = new THREE.MeshStandardMaterial({ map: makeGrassTexture(), roughness: 0.92, metalness: 0.0 });
    const ground    = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, 0, 140);
    ground.receiveShadow = true;
    scene.add(ground);

    // World boundary (linear corridor, -35 to 35 wide, -30 to 315 long)
    const BW = 36, BN = -30, BS = 315;
    wallBoxes.push({ minX:-BW, maxX:BW, minZ:BN-1, maxZ:BN });   // north
    wallBoxes.push({ minX:-BW, maxX:BW, minZ:BS, maxZ:BS+1 });    // south
    wallBoxes.push({ minX:-BW-1, maxX:-BW, minZ:BN, maxZ:BS });   // west
    wallBoxes.push({ minX:BW, maxX:BW+1, minZ:BN, maxZ:BS });     // east

    // ---- CASTLE ----
    buildCastle(scene);

    // ============================================================
    // ONE LONG ROAD (z=0 → z=305)
    // ============================================================
    const roadMat = new THREE.MeshLambertMaterial({ color: 0x8B7355, flatShading: true });
    function addRoadSegment(x, z, w, d) {
      const road = new THREE.Mesh(new THREE.PlaneGeometry(w, d), roadMat);
      road.rotation.x = -Math.PI / 2;
      road.position.set(x, 0.015, z);
      road.receiveShadow = true;
      scene.add(road);
    }
    // Main road strip
    for (let z = -2; z <= 305; z += 4) addRoadSegment(0, z, 3.8, 4.5);

    // Road-side torches every ~35 units (alternating sides)
    for (let z = 10; z <= 300; z += 35) {
      buildRoadTorch(scene, (z % 70 < 35) ? -4 : 4, z);
    }

    // ============================================================
    // BIOME 1: VERDANT FIELDS (z=0 to z=40) — Starter
    // ============================================================
    // Training grounds (fenced tutorial yard, west of road)
    buildTutorialArea(scene);

    // Flanking trees — trees that would sit inside the training-ground
    // footprint (x <= -14, z=-2..20) are omitted so the yard stays clear
    for (const [tx,tz] of [[-8,5],[8,5],[-10,12],[10,12],[-7,20],[7,20],[-9,28],[9,28],[-8,36],[8,36],
                           [14,8],[16,18],[-14,30],[14,30],[18,24]]) addTree(scene, tx, tz);
    // Flower patches
    const flowerColors = [0xff3366, 0xffcc00, 0xbb44ff, 0x44ffcc, 0xff8833, 0xffffff, 0xff88aa];
    for (let i = 0; i < 12; i++) {
      const fx = (Math.random()-0.5)*28, fz = 2 + Math.random()*36;
      if (Math.abs(fx) < 3) continue;
      const col = flowerColors[i % flowerColors.length];
      const fMat = new THREE.MeshLambertMaterial({ color:col, emissive:new THREE.Color(col), emissiveIntensity:0.25, side:THREE.DoubleSide });
      for (let j = 0; j < 3; j++) {
        const petal = new THREE.Mesh(new THREE.CircleGeometry(0.18, 4), fMat);
        petal.rotation.x = -Math.PI/2;
        petal.position.set(fx + (j-1)*0.5, 0.035, fz);
        scene.add(petal);
      }
    }
    // Pond
    const pondMat = new THREE.MeshLambertMaterial({ color:0x1a5080, emissive:new THREE.Color(0x0a2540), emissiveIntensity:0.38, transparent:true, opacity:0.86 });
    const pond = new THREE.Mesh(new THREE.CircleGeometry(4.5, 16), pondMat);
    pond.rotation.x = -Math.PI/2; pond.position.set(-18, 0.04, 22); scene.add(pond);
    { const pl = new THREE.PointLight(0x2255aa, 0.7, 10); pl.position.set(-18,0.6,22); scene.add(pl); }
    // Boulders
    for (const [rx,rz,rh] of [[-12,6,0.9],[12,6,1.1],[-10,34,0.8],[10,34,1.2]]) {
      addBox(scene,rx,0,rz,1.5+Math.random()*0.6,rh,1.5+Math.random()*0.6,mat(0x5a5a6a),true);
      wallBoxes.push({ minX:rx-1, maxX:rx+1, minZ:rz-1, maxZ:rz+1 });
    }
    // Signpost
    const signPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08,0.10,2.8,5), mat(WOOD));
    signPost.position.set(3, 1.4, 2); scene.add(signPost);
    const signBoard = new THREE.Mesh(new THREE.BoxGeometry(1.6,0.3,0.08), mat(WOOD));
    signBoard.position.set(3.5, 2.4, 2); scene.add(signBoard);
    { const cone = new THREE.Mesh(new THREE.ConeGeometry(0.14,0.3,4), mat(WOOD)); cone.position.set(3,2.95,2); scene.add(cone); }

    // ============================================================
    // BIOME 2: ANCIENT RUINS (z=40 to z=90)
    // ============================================================
    const ruinMat = mat(0x686878, 0x181828, 0.04);
    // Broken walls flanking the road
    for (const [rx,rz,rw,rd,rh] of [
      [-8,48,6,1.2,3.5], [10,52,1.2,5,4.2], [-12,58,5,1.2,2.0], [8,62,4,1.2,2.8],
      [-10,70,1.2,6,3.0], [14,72,6,1.2,1.6], [-14,80,8,1.2,3.8], [10,84,1.2,4,2.2],
    ]) {
      addBox(scene,rx,0,rz,rw,rh,rd,ruinMat,true);
      wallBoxes.push({ minX:rx-rw/2, maxX:rx+rw/2, minZ:rz-rd/2, maxZ:rz+rd/2 });
    }
    // Fallen columns
    for (const [cx,cz,ca] of [[-6,55,0.3],[8,68,-0.2],[12,78,0.4]]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.35,0.42,5,7), ruinMat);
      col.rotation.z = Math.PI/2; col.rotation.y = ca;
      col.position.set(cx, 0.38, cz); scene.add(col);
    }
    // Rubble
    for (const [rx,rz] of [[-6,46],[8,50],[-10,60],[6,65],[-8,75],[12,82]]) {
      addBox(scene,rx,0,rz,0.9+Math.random()*0.6,0.5+Math.random()*0.4,0.9+Math.random()*0.6,ruinMat,true);
    }
    // Campfire at ruins midpoint
    buildCampfire(scene, 6, 60);
    // Ancient standing stones
    const ancientMat = mat(0x3c3c50, 0x0c0c1c, 0.06);
    for (const [sx,sz,sh] of [[-8,85,3.6],[8,87,3.2],[-4,88,4.0],[4,89,2.8]]) {
      addBox(scene,sx,0,sz,0.5,sh,0.52,ancientMat,true);
      wallBoxes.push({ minX:sx-0.4, maxX:sx+0.4, minZ:sz-0.4, maxZ:sz+0.4 });
    }
    Effects.persistentMagicCircle(scene, new THREE.Vector3(0, 0, 87), 2.2, "#4488ff");

    // ============================================================
    // BIOME 3: WOLFWOOD (z=90 to z=140) — Dark forest
    // ============================================================
    // Dense dark trees
    for (const [tx,tz] of [
      [-8,94],[8,94],[-14,98],[14,98],[-6,104],[6,104],[-12,108],[12,108],
      [-16,114],[16,114],[-8,118],[8,118],[-14,124],[14,124],[-6,130],[6,130],
      [-18,100],[18,100],[-20,112],[20,112],[-18,126],[18,126],[-10,136],[10,136],
      [-22,106],[22,106],[-24,120],[24,120],[-20,134],[20,134],
    ]) {
      const g = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.20,0.30,3.0,5), mat(0x1a0a0a));
      trunk.position.y = 1.5; g.add(trunk);
      for (let i = 0; i < 3; i++) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(1.6-i*0.3,1.6,5), mat(0x0a2a0a, 0x041404, 0.08));
        cone.position.y = 3.0+i*0.9; g.add(cone);
      }
      g.position.set(tx,0,tz); scene.add(g);
      wallBoxes.push({ minX:tx-0.5, maxX:tx+0.5, minZ:tz-0.5, maxZ:tz+0.5 });
    }
    // Forest floor overlay
    const forestFloor = new THREE.Mesh(new THREE.PlaneGeometry(60, 50),
      new THREE.MeshLambertMaterial({ color:0x0a1a08, transparent:true, opacity:0.6 }));
    forestFloor.rotation.x = -Math.PI/2; forestFloor.position.set(0, 0.012, 115); scene.add(forestFloor);
    // Fog-like ambient (reduced)
    for (const [lx,lz] of [[0,108],[0,128]]) {
      { const pl = new THREE.PointLight(0x224422, 0.7, 20); pl.position.set(lx,1.5,lz); scene.add(pl); }
    }

    // ============================================================
    // BIOME 4: SHADOW MARSH (z=140 to z=190)
    // ============================================================
    const marshMat = new THREE.MeshStandardMaterial({ color:0x0c0818, emissive:new THREE.Color(0x220033), emissiveIntensity:0.15, transparent:true, opacity:0.88, roughness:0.95, metalness:0.0 });
    const marsh = new THREE.Mesh(new THREE.PlaneGeometry(60, 50), marshMat);
    marsh.rotation.x = -Math.PI/2; marsh.position.set(0, 0.018, 165); scene.add(marsh);
    // Murky pools — low roughness for a wet, slightly reflective surface
    const murkyMat = new THREE.MeshStandardMaterial({ color:0x1a0a2a, emissive:new THREE.Color(0x440066), emissiveIntensity:0.25, transparent:true, opacity:0.80, roughness:0.2, metalness:0.15 });
    for (const [mx,mz,mr,hasLight] of [[-14,148,3,true],[-18,158,2.5,false],[16,152,2,true],[12,164,2.8,false],[-10,172,2.2,true],[18,178,3.2,false],[-16,184,2,false]]) {
      const pool = new THREE.Mesh(new THREE.CircleGeometry(mr, 9), murkyMat);
      pool.rotation.x = -Math.PI/2; pool.position.set(mx, 0.04, mz); scene.add(pool);
      if (hasLight) { const pl = new THREE.PointLight(0x6600aa, 0.7, 10); pl.position.set(mx,0.8,mz); scene.add(pl); }
    }
    // Dead twisted trees
    for (const [tx,tz] of [[-10,146],[10,150],[-14,158],[14,160],[-8,168],[8,170],[-12,180],[12,182],[-6,186],[6,188]]) {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.10,0.18,3.5,4), mat(0x1a0a0a));
      trunk.rotation.z = (Math.random()-0.5)*0.3;
      trunk.position.set(tx, 1.75, tz); scene.add(trunk);
      for (let b = 0; b < 4; b++) {
        const ba = (b/4)*Math.PI*2+Math.random()*0.5;
        const blen = 0.8+Math.random()*0.5;
        const br = new THREE.Mesh(new THREE.CylinderGeometry(0.03,0.07,blen,3), mat(0x1a0a0a));
        br.position.set(tx+Math.cos(ba)*0.5, 2.8+b*0.12, tz+Math.sin(ba)*0.5);
        br.rotation.set(Math.PI/2.5, ba, Math.random()*0.4); scene.add(br);
      }
    }
    // Will-o'-wisps (reduced lights — only every other wisp gets one)
    const wispPositions = [[-8,150],[8,155],[-12,165],[12,170],[-6,180],[6,185]];
    for (let wi = 0; wi < wispPositions.length; wi++) {
      const [wx,wz] = wispPositions[wi];
      const wisp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 5, 4),
        new THREE.MeshLambertMaterial({ color:0xaa44ff, emissive:new THREE.Color(0x8800cc), emissiveIntensity:1.8 }));
      wisp.position.set(wx, 1.4+Math.random()*0.6, wz); scene.add(wisp);
      if (wi % 2 === 0) { const pl = new THREE.PointLight(0x8800cc, 1.2, 9); pl.position.copy(wisp.position); scene.add(pl); }
    }

    // ============================================================
    // BIOME 5: FROST TUNDRA (z=190 to z=240)
    // ============================================================
    const frostMat = new THREE.MeshLambertMaterial({ color:0xc8e0f8, emissive:new THREE.Color(0x6699cc), emissiveIntensity:0.08, transparent:true, opacity:0.82 });
    const frost = new THREE.Mesh(new THREE.PlaneGeometry(60, 50), frostMat);
    frost.rotation.x = -Math.PI/2; frost.position.set(0, 0.018, 215); scene.add(frost);
    // Ice spires
    const iceSpireMat = new THREE.MeshLambertMaterial({ color:0xaaddff, emissive:new THREE.Color(0x5599cc), emissiveIntensity:0.35, transparent:true, opacity:0.85 });
    const iceSpires = [[-14,196,3.2],[10,200,4.5],[-8,208,2.8],[16,204,3.8],[-12,218,2.2],[6,224,2.5],[18,214,3.0],[-20,228,2.6],[12,234,3.4]];
    for (let si = 0; si < iceSpires.length; si++) {
      const [sx,sz,sh] = iceSpires[si];
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.35+Math.random()*0.2, sh, 5), iceSpireMat);
      spire.position.set(sx, sh/2, sz); scene.add(spire);
      if (si % 3 === 0) { const pl = new THREE.PointLight(0x88ccff, 0.6, 8); pl.position.set(sx,1,sz); scene.add(pl); }
    }
    // Frost trees
    for (const [tx,tz] of [[-16,198],[10,200],[-8,210],[18,212],[-14,222],[6,226],[20,218],[-22,230]]) {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12,0.16,2.2,5), mat(0x9aabb8));
      trunk.position.set(tx,1.1,tz); scene.add(trunk);
      for (let b = 0; b < 4; b++) {
        const bAngle = (b/4)*Math.PI*2;
        const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.04,0.08,1.0,4), mat(0x8899aa));
        branch.position.set(tx+Math.cos(bAngle)*0.55, 2.2+b*0.1, tz+Math.sin(bAngle)*0.55);
        branch.rotation.z = Math.PI/4*(b%2===0?1:-1); branch.rotation.y = bAngle; scene.add(branch);
      }
      const snowCap = new THREE.Mesh(new THREE.ConeGeometry(0.6,0.8,6), mat(0xeef4ff));
      snowCap.position.set(tx,2.6,tz); scene.add(snowCap);
    }
    // Snow patches
    for (const [px,pz] of [[-10,195],[6,202],[-16,210],[12,216],[0,224],[-8,232],[14,228]]) {
      const snow = new THREE.Mesh(new THREE.CircleGeometry(1.8+Math.random()*1, 8), mat(0xddeeff));
      snow.rotation.x = -Math.PI/2; snow.position.set(px,0.025,pz); scene.add(snow);
    }

    // ============================================================
    // BIOME 6: VOLCANIC BADLANDS (z=240 to z=280)
    // ============================================================
    const lavaMat = new THREE.MeshLambertMaterial({ color:0x3a1400, emissive:new THREE.Color(0x991100), emissiveIntensity:0.18, transparent:true, opacity:0.90 });
    const lavaFloor = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), lavaMat);
    lavaFloor.rotation.x = -Math.PI/2; lavaFloor.position.set(0, 0.018, 260); scene.add(lavaFloor);
    // Lava cracks
    const crackMat = new THREE.MeshLambertMaterial({ color:0xff4400, emissive:new THREE.Color(0xff2200), emissiveIntensity:1.2, transparent:true, opacity:0.7 });
    for (const [cx,cz,cw,cd] of [[-8,248,0.18,4.5],[10,252,4.2,0.16],[-12,260,0.16,3.8],[8,264,3.5,0.15],[-6,272,2.8,0.14],[14,268,0.18,3.2]]) {
      const crack = new THREE.Mesh(new THREE.PlaneGeometry(cw,cd), crackMat);
      crack.rotation.x = -Math.PI/2; crack.position.set(cx,0.03,cz); scene.add(crack);
    }
    // Volcanic rocks
    const volcMat = mat(0x2a1a10, 0x441100, 0.12);
    for (const [vx,vz,vs] of [[-14,246,1.8],[12,250,2.2],[-10,258,1.5],[16,262,2.0],[-18,270,1.6],[10,274,2.6],[20,256,1.4],[-20,266,1.8]]) {
      const vrock = new THREE.Mesh(new THREE.IcosahedronGeometry(vs*0.5, 0), volcMat);
      vrock.position.set(vx, vs*0.25, vz);
      vrock.rotation.set(Math.random(), Math.random()*Math.PI, Math.random()); scene.add(vrock);
      wallBoxes.push({ minX:vx-vs*0.45, maxX:vx+vs*0.45, minZ:vz-vs*0.45, maxZ:vz+vs*0.45 });
    }
    // Lava glow (reduced)
    for (const [lx,lz] of [[-8,250],[10,258],[0,268]]) {
      { const pl = new THREE.PointLight(0xff4400, 1.8, 16); pl.position.set(lx,0.8,lz); scene.add(pl); }
    }

    // ============================================================
    // BOSS ARENA (z=280 to z=310) — The Warden's domain
    // ============================================================
    const arenaFloor = new THREE.Mesh(new THREE.PlaneGeometry(40, 30),
      new THREE.MeshLambertMaterial({ color:0x1a0a20, emissive:new THREE.Color(0x220033), emissiveIntensity:0.12 }));
    arenaFloor.rotation.x = -Math.PI/2; arenaFloor.position.set(0, 0.019, 295); scene.add(arenaFloor);
    // Arena pillars
    const arenaPillarMat = mat(0x3a2040, 0x180828, 0.15);
    for (const [px,pz] of [[-12,285],[12,285],[-12,305],[12,305],[-8,290],[8,290],[-8,300],[8,300]]) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.5,0.6,6,6), arenaPillarMat);
      pillar.position.set(px,3,pz); scene.add(pillar);
      wallBoxes.push({ minX:px-0.6, maxX:px+0.6, minZ:pz-0.6, maxZ:pz+0.6 });
    }
    // Boss magic circle
    Effects.persistentMagicCircle(scene, new THREE.Vector3(0, 0, 295), 4.0, "#ff2244");
    // Throne at far end
    const throneBoss = mat(0x4a2040, 0x3a0030, 0.2);
    addBox(scene, 0, 0, 308, 2.5, 4, 0.5, throneBoss, false);
    addBox(scene, 0, 0, 307.5, 2.5, 0.4, 1.2, throneBoss, false);
    // Boss arena back wall
    addWall(scene, 0, 312, 40, 1.0, 5, mat(0x2a1030, 0x100018, 0.1));
    // Arena torches
    for (const [tx,tz] of [[-14,285],[14,285],[-14,295],[14,295],[-14,305],[14,305]]) {
      buildRoadTorch(scene, tx, tz);
    }
    // Boss arena glow
    { const pl = new THREE.PointLight(0x880044, 2.5, 22); pl.position.set(0,3,295); scene.add(pl); }
    // Arena entrance arch
    const dungMat2 = mat(0x4a4058, 0x180828, 0.08);
    addBox(scene, -4, 0, 282, 0.8, 5, 0.8, dungMat2, true);
    addBox(scene, 4, 0, 282, 0.8, 5, 0.8, dungMat2, true);
    addBox(scene, 0, 5, 282, 8.6, 0.65, 0.9, dungMat2, false);
    Effects.persistentMagicCircle(scene, new THREE.Vector3(0, 0, 283), 2.0, "#aa44ff");

    // ============================================================
    // BIOME 7: SHADOW CAVERNS (z=310 to z=350) — Endgame Dungeon
    // ============================================================
    const caveMat = mat(0x1a1a2a, 0x0a0a15, 0.06);
    const caveFloor = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), caveMat);
    caveFloor.rotation.x = -Math.PI/2; caveFloor.position.set(0, 0.017, 330); scene.add(caveFloor);
    // Cave ceiling illusion (dark fog)
    for (const [cx,cz,cs] of [[-14,315,3.2],[12,318,2.8],[-10,328,3.5],[18,332,2.9],[-16,340,3.0],[14,345,2.6]]) {
      const caveStalactite = new THREE.Mesh(new THREE.ConeGeometry(cs*0.4, cs, 6), mat(0x0a0a1a, 0x0a0a1a, 0.01));
      caveStalactite.position.set(cx, 4.5, cz);
      scene.add(caveStalactite);
    }
    // Glowing crystals in cave
    for (const [krx,krz,krc] of [[-8,320,0x8844ff],[10,325,0x00ffff],[-12,335,0xffaa44],[8,340,0xff44ff],[14,348,0x44ffff]]) {
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.6), mat(krc, krc, 0.8));
      crystal.position.set(krx, 0.8, krz);
      scene.add(crystal);
      { const pl = new THREE.PointLight(krc, 2.0, 12); pl.position.set(krx, 1.5, krz); scene.add(pl); }
    }
    // Cavern obstacles (darker rock formations)
    for (const [ox,oz,ow,oh,od] of [[-8,312,2.0,1.8,1.2],[10,318,1.2,2.2,1.8],[-14,328,2.4,1.6,1.0],[12,338,1.8,2.0,1.4],[-10,345,2.2,1.9,1.1]]) {
      addBox(scene, ox, 0, oz, ow, oh, od, mat(0x1a1010, 0x0a0a05, 0.04), true);
      wallBoxes.push({ minX:ox-ow/2, maxX:ox+ow/2, minZ:oz-od/2, maxZ:oz+od/2 });
    }

    // ============================================================
    // BIOME 8: VOID RIFTS (z=350 to z=390) — Dimensional Breach
    // ============================================================
    const voidFloor = new THREE.Mesh(new THREE.PlaneGeometry(60, 40),
      new THREE.MeshLambertMaterial({ color:0x0a0020, emissive:new THREE.Color(0x2200aa), emissiveIntensity:0.35, transparent:true, opacity:0.85 }));
    voidFloor.rotation.x = -Math.PI/2; voidFloor.position.set(0, 0.016, 370); scene.add(voidFloor);
    // Floating void fragments
    for (const [fx,fz,fs] of [[-14,352,1.2],[16,358,1.5],[-10,365,1.0],[20,372,1.3],[-18,378,1.6],[12,385,1.1]]) {
      const fragment = new THREE.Mesh(new THREE.DodecahedronGeometry(fs), mat(0x220088, 0x440099, 0.5));
      fragment.position.set(fx, 1.5 + Math.sin((_cycleTime + fx) * 0.5) * 0.8, fz);
      scene.add(fragment);
      { const pl = new THREE.PointLight(0x5500ff, 1.5, 14); pl.position.set(fx, 2.0, fz); scene.add(pl); }
    }
    // Void cracks (glowing rifts)
    const voidRiftMat = new THREE.MeshLambertMaterial({ color:0x3300ff, emissive:new THREE.Color(0x5500ff), emissiveIntensity:1.5, transparent:true, opacity:0.7 });
    for (const [vx,vz,vw,vd] of [[-8,355,0.15,3.5],[12,360,3.2,0.16],[-14,370,0.18,2.8],[10,378,2.6,0.14],[-12,385,0.16,3.0]]) {
      const rift = new THREE.Mesh(new THREE.PlaneGeometry(vw,vd), voidRiftMat);
      rift.rotation.x = -Math.PI/2; rift.position.set(vx, 0.02, vz); scene.add(rift);
    }
    // Void obstacles
    for (const [vox,voz,wow,voh,vod] of [[-12,357,1.5,1.8,1.2],[14,363,1.2,2.0,1.5],[-10,372,1.8,1.6,1.0],[16,380,1.4,1.9,1.3],[-14,387,2.0,1.7,1.1]]) {
      addBox(scene, vox, 0, voz, wow, voh, vod, mat(0x110055, 0x220077, 0.3), true);
      wallBoxes.push({ minX:vox-wow/2, maxX:vox+wow/2, minZ:voz-vod/2, maxZ:voz+vod/2 });
    }

    // ============================================================
    // BIOME 9: ETHEREAL REALM (z=390 to z=430) — Final Endgame
    // ============================================================
    const etherealFloor = new THREE.Mesh(new THREE.PlaneGeometry(60, 40),
      new THREE.MeshLambertMaterial({ color:0x1a3a4a, emissive:new THREE.Color(0x00aaff), emissiveIntensity:0.25, transparent:true, opacity:0.80 }));
    etherealFloor.rotation.x = -Math.PI/2; etherealFloor.position.set(0, 0.018, 410); scene.add(etherealFloor);
    // Ethereal pillars/structures
    for (const [epx,epz,epr] of [[-12,395,1.0],[14,400,1.2],[-16,408,1.1],[18,415,1.3],[-10,422,0.9],[12,428,1.4]]) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(epr,epr*1.1,3.5,8),
        mat(0x1a5a7a, 0x0a3a5a, 0.6));
      pillar.position.set(epx, 1.75, epz);
      scene.add(pillar);
      { const pl = new THREE.PointLight(0x00ffff, 2.2, 18); pl.position.set(epx, 2.5, epz); scene.add(pl); }
      wallBoxes.push({ minX:epx-epr, maxX:epx+epr, minZ:epz-epr*1.2, maxZ:epz+epr*1.2 });
    }
    // Ethereal orbs (floating mage spheres)
    for (const [orx,orz,orc] of [[-8,398,0x00ffff],[10,405,0xffff00],[-14,412,0xff00ff],[16,420,0x00ffff],[-6,426,0xffff00]]) {
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 16),
        new THREE.MeshLambertMaterial({ color:orc, emissive:new THREE.Color(orc), emissiveIntensity:0.8 }));
      orb.position.set(orx, 1.2 + Math.sin((_cycleTime + orx) * 0.3) * 0.6, orz);
      scene.add(orb);
    }
    // Ethereal hazards/walls
    for (const [ehx,ehz,ehw,ehh,ehd] of [[-10,393,1.8,1.5,1.0],[12,403,1.2,1.8,1.5],[-16,410,2.0,1.6,1.1],[14,418,1.5,1.9,1.3],[-12,425,1.9,1.7,1.2]]) {
      addBox(scene, ehx, 0, ehz, ehw, ehh, ehd, mat(0x003a5a, 0x0a1a3a, 0.5), true);
      wallBoxes.push({ minX:ehx-ehw/2, maxX:ehx+ehw/2, minZ:ehz-ehd/2, maxZ:ehz+ehd/2 });
    }

    // ============================================================
    // NPCs along the road
    // ============================================================
    // Gate Warden — castle gate
    addNPC(scene, "gate_warden", 4, -1, NPCS.gate_warden.color);
    // South scout — verdant fields
    addNPC(scene, "south_scout", 3, 20, NPCS.south_scout.color);
    // East guide — at ruins entrance (repurposed as ruins guide)
    addNPC(scene, "east_guide", 3, 45, NPCS.east_guide.color);
    // West guide — at wolfwood entrance
    addNPC(scene, "west_guide", 3, 92, NPCS.west_guide.color);
    // North scout — at frost tundra entrance
    addNPC(scene, "north_scout", 3, 192, NPCS.north_scout.color);
    // Wandering merchant — midway through ruins
    addNPC(scene, "wandering_merchant", 4, 65, NPCS.wandering_merchant.color);
    // Campfire rest stop before frost
    buildCampfire(scene, 4, 188);

    // ============================================================
    // LORE STONES — readable monuments scattered along the road
    // ============================================================
    buildLoreStone(scene, -5, 10, "The Candidate's Oath",
      "I swear upon the Veil and the System that chose me: I will walk the road to its end. I will not turn back. I will face what waits in the dark. And if I fall, my name will join the stone. — Oath of the First Candidate", 0x4488ff);
    buildLoreStone(scene, 6, 42, "Fall of the Academy",
      "The Academy of the Veil stood for two centuries. When the Bone Dragon first stirred, the scholars refused to evacuate. They believed knowledge was the only weapon worth wielding. They were wrong. Their bones still guard the shelves.", 0x888899);
    buildLoreStone(scene, -6, 92, "The Binding of Fenris",
      "Hero Fenris attempted soul fusion with the alpha wolf of these woods. The ritual worked — but split his mind across the entire pack. For three hundred years, every shadow wolf has carried a fragment of a man who screamed: 'I am still here.'", 0x2a6a2a);
    buildLoreStone(scene, 5, 142, "The Nameless Marsh",
      "Fourteen Candidates entered the Shadow Marsh. None returned. Search parties found no bodies — only footprints leading in circles, growing smaller and smaller, until they stopped. The wraiths do not remember their names. Neither will you.", 0x8800cc);
    buildLoreStone(scene, -5, 192, "Irina's Sacrifice",
      "Hero Irina pressed her hands against the rift fragment and froze. Not metaphorically. The ice grew from her bones outward. The seal held. She still stands somewhere beneath this glacier — a statue of ice and devotion, still warm inside.", 0x66aadd);
    buildLoreStone(scene, 5, 242, "The Wound in the World",
      "The Veil was not always torn. Before the mana flood, this was farmland. The first crack opened here — the lava rose not from beneath the earth, but from the gap between worlds. The elementals do not attack. They cauterize.", 0xff6622);
    buildLoreStone(scene, -4, 278, "The Last Hero",
      "His name was Aldren. He was the youngest of the seven heroes. When the others fell to the Bone Dragon, he remained. He built this arena with his own hands, set himself as guardian, and waited. Three centuries is a long time to wait alone.", 0xaa2244);
    buildLoreStone(scene, 4, 320, "The Descent",
      "Past this point, the System's voice grows distant. The deeper you go, the more the world breaks down into fragments. Some say there are truths down here that the System wants buried. Others simply hear the screaming.", 0x8844cc);
    buildLoreStone(scene, -6, 360, "The Tear",
      "When the Veil first broke, reality hemorrhaged through the gap. These are not alternate worlds—they are the spaces between. Nothing here is fully present. Everything here is desperately hungry.", 0x6644ff);
    buildLoreStone(scene, 5, 405, "Ascension's Price",
      "You have walked far. The Veil draws thinner still. What you seek lies ahead—power beyond the System's design. But the further you climb toward transcendence, the more you will forget what you were climbing FOR. Choose carefully.", 0x00ffff);

    // ============================================================
    // REST SHRINES — heal points at biome transitions
    // ============================================================
    buildRestShrine(scene, -5, 38);   // Before ruins
    buildRestShrine(scene, 5, 88);    // Before wolfwood
    buildRestShrine(scene, -5, 138);  // Before marsh
    buildRestShrine(scene, 5, 238);   // Before badlands
    buildRestShrine(scene, -5, 308);  // Before shadow caverns
    buildRestShrine(scene, 5, 348);   // Before void rifts
    buildRestShrine(scene, -5, 388);  // Before ethereal realm

    // ============================================================
    // HERO GRAVEYARD (z=274-280) — before the boss arena
    // ============================================================
    const graveMat = mat(0x444455, 0x111122, 0.05);
    const graveNames = ["FENRIS","IRINA","ALDRIC THE BOUND","MAREN","THEOS","LIORA","???"];
    for (let i = 0; i < graveNames.length; i++) {
      const gx = -8 + (i % 4) * 5;
      const gz = 274 + Math.floor(i / 4) * 3;
      // Tombstone
      const stone = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.0, 0.15), graveMat);
      stone.position.set(gx, 0.5, gz); scene.add(stone);
      // Top curve
      const top = new THREE.Mesh(new THREE.SphereGeometry(0.25, 6, 4, 0, Math.PI*2, 0, Math.PI/2), graveMat);
      top.position.set(gx, 1.0, gz); scene.add(top);
    }
    // "They did not vanish. They are here." plaque
    buildLoreStone(scene, 0, 276, "The Seven Who Fell",
      "Seven heroes answered the System's call. Seven sealed the Veil. Seven were devoured by what they sealed. Their graves are empty. Their bones walk the Badlands. Their names are carved here so someone — anyone — remembers what they gave. Fenris. Irina. Aldric. Maren. Theos. Liora. And one whose name was erased by the System itself.", 0xffd700);

    // ============================================================
    // ENHANCED LIGHTING (stored for day/night cycle)
    // ============================================================
    const ambient = new THREE.AmbientLight(0x5566aa, 0.9);
    scene.add(ambient);
    const sun = new THREE.DirectionalLight(0xffe8b0, 1.6);
    sun.position.set(40, 60, 150);
    sun.castShadow = true;
    sun.shadow.camera.far = 160;
    sun.shadow.camera.near = 0.5;
    sun.shadow.camera.left = -60; sun.shadow.camera.right = 60;
    sun.shadow.camera.top  =  60; sun.shadow.camera.bottom = -60;
    sun.shadow.mapSize.width  = 1024;
    sun.shadow.mapSize.height = 1024;
    sun.shadow.bias       = -0.0003;
    sun.shadow.normalBias = 0.02;
    scene.add(sun);
    const fill = new THREE.DirectionalLight(0x8899cc, 0.5);
    fill.position.set(-20, 30, 100);
    scene.add(fill);
    const bounce = new THREE.HemisphereLight(0x88aaff, 0x224411, 0.45);
    scene.add(bounce);

    _lights = { ambient, sun, fill, bounce };

    // Harvest every decorative PointLight (pond, altars, wisps, bosses, etc.)
    // that wasn't already tracked via _torchLights. These get distance-culled
    // each frame to keep the shader light count down.
    const tracked = new Set(_torchLights);
    _cullableLights.length = 0;
    scene.traverse(o => {
      if (!o.isPointLight) return;
      if (tracked.has(o)) return;
      if (o.distance > 120) return; // skip moon + other "sky" lights
      _cullableLights.push(o);
    });

    return { wallBoxes, interactables, npcObjects };
  }

  // ---- Filter NPCs by class: keep shops and lore NPCs, hide other-class trainers ----
  // Map class -> trainer NPC id that should remain.
  const CLASS_TRAINER = {
    sword_saint:     "garrison",
    alchemist:       "mira",
    enchanter:       "enkara",
    summoner:        "beast_tamer",
    mage:            "arcane_scholar",
    necromancer:     "arcane_scholar",
    magic_engineer:  "arcane_scholar",
  };
  // NPCs that should always remain (shops, wandering merchant, road guides).
  const ALWAYS_KEEP = new Set(["aldric", "wandering_merchant", "gate_warden", "south_scout", "east_guide", "west_guide", "north_scout"]);

  function filterNPCsByClass(classId, scene) {
    const keepTrainer = CLASS_TRAINER[classId];
    for (let i = npcObjects.length - 1; i >= 0; i--) {
      const npc  = npcObjects[i];
      const def  = typeof NPCS !== "undefined" ? NPCS[npc.npcId] : null;
      const role = def ? def.role : "";
      const isTrainer = role && role.indexOf("trainer") === 0;
      const isLore    = role === "lore_master";
      if (ALWAYS_KEEP.has(npc.npcId)) continue;
      // Lore master stays only if it's THIS class's chosen mentor
      if (isLore && npc.npcId === keepTrainer) continue;
      // Trainers: keep only the class's mentor
      if (isTrainer && npc.npcId === keepTrainer) continue;
      // Otherwise remove the NPC from the world
      if (scene) scene.remove(npc.mesh);
      npcObjects.splice(i, 1);
    }
  }

  // ---- Collision ----
  function resolveCollision(pos, radius) {
    for (const box of wallBoxes) {
      const nearX = Math.max(box.minX, Math.min(pos.x, box.maxX));
      const nearZ = Math.max(box.minZ, Math.min(pos.z, box.maxZ));
      const dx = pos.x - nearX, dz = pos.z - nearZ;
      const dist = Math.sqrt(dx*dx + dz*dz);
      if (dist < radius && dist > 0.001) {
        const pen = radius - dist;
        pos.x += (dx / dist) * pen;
        pos.z += (dz / dist) * pen;
      }
    }
    // Skip boundary clamp inside dungeon
    if (typeof Dungeon !== "undefined" && Dungeon.isActive()) return;
    // Linear world bounds
    pos.x = Math.max(-35, Math.min(35, pos.x));
    pos.z = Math.max(-29, Math.min(314, pos.z));
  }

  // ---- Animate NPCs (bob indicator, gentle sway) ----
  function updateNPCs(t) {
    const pPos = Player.getPosition();
    for (const npc of npcObjects) {
      const dx = npc.position.x - pPos.x, dz = npc.position.z - pPos.z;
      if (dx*dx + dz*dz > 1600) continue; // >40 units — skip animation
      npc.mesh.children.forEach(c => {
        if (c.userData.isIndicator) {
          c.position.y = 2.55 + Math.sin(t * 2.2 + npc.position.x) * 0.12;
          c.rotation.y += 0.04;
        }
      });
    }
  }

  // ---- Animate altar ----
  function updateAltarCrystals(t, fast) {
    for (const obj of interactables) {
      if (obj.type !== "enchant") continue;
      const speed = fast ? 5 : 1.2;
      obj.mesh.children.forEach(c => {
        if (!c.userData.isOrbitCrystal) return;
        c.userData.orbitAngle += 0.025 * speed;
        const a = c.userData.orbitAngle;
        const r = c.userData.orbitRadius;
        c.position.set(Math.cos(a)*r, 0.7 + Math.sin(t*2)*0.12, Math.sin(a)*r);
        c.rotation.y += 0.06 * speed;
      });
      // Alchemy crystal bob
    }
    for (const obj of interactables) {
      if (obj.type !== "alchemy") continue;
      if (obj.mesh.userData.crystal) {
        obj.mesh.userData.crystal.position.y = 1.62 + Math.sin(t*2.5)*0.14;
        obj.mesh.userData.crystal.rotation.y += 0.03;
      }
    }
  }

  // ---- Animate torch flicker (distance-culled, multi-frequency) ----
  function updateTorches(t) {
    const pPos = Player.getPosition();
    // Distance-cull decorative point lights (pond, altar, wisp, boss, etc.)
    // beyond 45 units. Keeps the per-fragment light count low.
    const CULL2 = 45 * 45;
    for (let i = 0; i < _cullableLights.length; i++) {
      const cl = _cullableLights[i];
      const cx = cl.position.x - pPos.x, cz = cl.position.z - pPos.z;
      const visible = (cx * cx + cz * cz) <= CULL2;
      if (cl.visible !== visible) cl.visible = visible;
    }
    for (let i = 0; i < _torchLights.length; i++) {
      const tl = _torchLights[i];
      const dx = tl.position.x - pPos.x, dz = tl.position.z - pPos.z;
      const d2 = dx*dx + dz*dz;
      if (d2 > 2500) {
        if (tl.visible) tl.visible = false;
        continue;
      }
      if (!tl.visible) tl.visible = true;
      // Multi-frequency flicker: slow wave + fast crackle + random jitter
      const seed = i * 1.57;
      const slow  = 0.30 * Math.sin(t * 3.2 + seed);
      const fast  = 0.15 * Math.sin(t * 8.7 + seed * 0.6);
      const crack = 0.08 * Math.sin(t * 17.3 + seed * 2.1);
      tl.intensity = 0.95 + slow + fast + crack;
      // Subtle color temperature shift (warm/cool)
      const warmth = 0.5 + 0.5 * Math.sin(t * 2.1 + seed);
      tl.color.setRGB(1.0, 0.6 + warmth * 0.15, 0.25 + warmth * 0.1);
    }
  }

  function getCycleTime()  { return _cycleTime; }
  function setCycleTime(t) { _cycleTime = t || 0; }

  return {
    build, resolveCollision, wallBoxes, interactables, npcObjects, loreStones, restShrines,
    filterNPCsByClass, updateAltarCrystals, updateNPCs, updateTorches,
    updateDayCycle, getDayPhase, getDayNorm, getCycleTime, setCycleTime,
    CYCLE_DURATION,
  };
})();
