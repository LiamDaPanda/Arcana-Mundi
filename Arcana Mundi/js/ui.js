// ============================================================
// ui.js -- all HTML overlay panels, HUD, NPC dialog, shop
// ============================================================

const UI = (() => {
  const RARITY_COLOR = {
    common: "#9e9e9e", uncommon: "#4ade80", rare: "#3b82f6",
    epic: "#a855f7", legendary: "#ffd700", mythic: "#ef4444",
  };

  // ---- System Log ----
  const MAX_LOG = 8;
  const LOG_LIFE_MS = 7000;   // time before entry starts fading
  const LOG_FADE_MS = 600;    // fade transition length
  const logEl = document.getElementById("system-log");

  function addLog(msg, type) {
    const div = document.createElement("div");
    div.className = "log-entry" + (type ? " log-" + type : "");
    div.textContent = msg;
    logEl.appendChild(div);
    if (logEl.children.length > MAX_LOG) logEl.removeChild(logEl.firstChild);
    setTimeout(() => {
      if (!div.parentNode) return;
      div.classList.add("fading");
      setTimeout(() => { if (div.parentNode) div.parentNode.removeChild(div); }, LOG_FADE_MS);
    }, LOG_LIFE_MS);
  }

  // ---- HUD ----
  // Time-of-day display config
  const _timePhaseDisplay = {
    dawn:  { icon: "\u2600", label: "DAWN",     color: "#ffaa66" },
    day:   { icon: "\u2600", label: "DAY",      color: "#ffe088" },
    dusk:  { icon: "\u263D", label: "DUSK",     color: "#cc6644" },
    night: { icon: "\u263D", label: "NIGHT",    color: "#6688cc" },
  };

  // Smoothed bar values so HP/MP/XP ease toward target instead of snapping
  let _hpVis = null, _mpVis = null, _xpVis = null, _lastBarTime = 0;
  function updateHUD() {
    const s = Player.getState();
    const hpPct = (s.hp / s.maxHp) * 100;
    const mpPct = (s.mp / s.maxMp) * 100;
    const xpNeeded = XP_TABLE[s.level] || 1;
    const xpPct    = Math.min(100, (s.xp / xpNeeded) * 100);

    // Ease visible bars toward true values (frame-rate independent lerp)
    const now = performance.now();
    const dt = _lastBarTime ? Math.min(0.1, (now - _lastBarTime) / 1000) : 0;
    _lastBarTime = now;
    if (_hpVis === null) { _hpVis = hpPct; _mpVis = mpPct; _xpVis = xpPct; }
    const k = 1 - Math.exp(-8 * dt);
    _hpVis += (hpPct - _hpVis) * k;
    _mpVis += (mpPct - _mpVis) * k;
    _xpVis += (xpPct - _xpVis) * k;

    document.getElementById("hp-bar").style.width = _hpVis.toFixed(2) + "%";
    document.getElementById("mp-bar").style.width = _mpVis.toFixed(2) + "%";
    document.getElementById("xp-bar").style.width = _xpVis.toFixed(2) + "%";
    document.getElementById("hp-text").textContent = Math.ceil(s.hp) + " / " + s.maxHp;
    document.getElementById("mp-text").textContent = Math.ceil(s.mp) + " / " + s.maxMp;
    document.getElementById("level-val").textContent = s.level;
    const nameEl  = document.getElementById("hud-name");
    const classEl = document.getElementById("hud-class");
    if (nameEl)  nameEl.textContent  = s.name || "Wanderer";
    if (classEl) classEl.textContent = s.classId ? "[" + (MAGIC_CLASSES[s.classId].name || "").toUpperCase() + "]" : "";

    // Time-of-day indicator
    if (typeof World !== "undefined" && World.getDayPhase) {
      const phase = World.getDayPhase(World.getDayNorm());
      const pd = _timePhaseDisplay[phase] || _timePhaseDisplay.day;
      const timeIcon  = document.getElementById("time-icon");
      const timeLabel = document.getElementById("time-label");
      const timeDisp  = document.getElementById("time-display");
      if (timeIcon)  timeIcon.textContent  = pd.icon;
      if (timeLabel) timeLabel.textContent = pd.label;
      if (timeDisp)  timeDisp.style.color  = pd.color;
    }
  }

  // ---- Inventory ----
  function refreshInventory() {
    const grid = document.getElementById("inventory-grid");
    grid.innerHTML = "";
    const slots    = Inventory.getSlots();
    const maxSlots = Inventory.getMaxSlots();

    for (let i = 0; i < maxSlots; i++) {
      const slot = slots[i];
      const div  = document.createElement("div");
      div.className = "inv-slot";

      if (slot) {
        const def = ITEMS[slot.itemId];
        if (def) {
          div.className += " rarity-" + def.rarity;
          div.textContent = def.icon;
          if (slot.quantity > 1) {
            const qty = document.createElement("span");
            qty.className = "inv-qty";
            qty.textContent = slot.quantity;
            div.appendChild(qty);
          }
          div.addEventListener("mouseover", e => showTooltip(e, def));
          div.addEventListener("mouseout", hideTooltip);
          div.addEventListener("click", e => {
            // Shift+click sells the item
            if (e.shiftKey) {
              const price = Math.floor((def.sellPrice || 0) * 0.7);
              Inventory.removeItem(slot.itemId, 1);
              Player.getState().gold += price;
              addLog("[System] Sold " + def.name + " for " + price + "g", "gold");
              refreshInventory();
              return;
            }
            if (def.type === "weapon") {
              Player.equipWeapon(slot.itemId);
              refreshInventory();
            } else if (def.type === "equipment") {
              _equipGear(slot.itemId, def);
              refreshInventory();
            } else if (def.type === "consumable") {
              if (def.hpRestore) {
                Player.heal(def.hpRestore);
                Inventory.removeItem(slot.itemId, 1);
                addLog("[System] Used " + def.name + " (+" + def.hpRestore + " HP)", "green");
              } else if (def.mpRestore) {
                Player.restoreMP(def.mpRestore);
                Inventory.removeItem(slot.itemId, 1);
                addLog("[System] Used " + def.name + " (+" + def.mpRestore + " MP)", "green");
              } else if (def.special === "auto_block") {
                const st = Player.getState();
                st.buffs["auto_block"] = { duration: def.buffDuration || 10 };
                Inventory.removeItem(slot.itemId, 1);
                addLog("[System] Shield active for " + (def.buffDuration || 10) + "s! Next hit blocked.", "gold");
                Effects.screenFlash("#00aaff", 0.25, 0.12);
              } else if (def.special === "atk_boost") {
                const st = Player.getState();
                const dur = def.buffDuration || 12;
                st.buffs["atk_up"] = { duration: dur, mult: 1.5 };
                st.atk = Math.floor(st.atk * 1.5);
                Inventory.removeItem(slot.itemId, 1);
                addLog("[System] Power Elixir! +50% ATK for " + dur + "s!", "gold");
                Effects.screenFlash("#ff8800", 0.25, 0.12);
                setTimeout(() => { st.atk = Math.floor(st.atk / 1.5); delete st.buffs["atk_up"]; }, dur * 1000);
              }
            }
          });
        }
      }
      grid.appendChild(div);
    }

    // Equipped highlights
    const st = Player.getState();
    const allSlots = grid.querySelectorAll(".inv-slot");
    for (let i = 0; i < maxSlots; i++) {
      const slot = slots[i];
      if (slot && ITEMS[slot.itemId]) {
        const def = ITEMS[slot.itemId];
        if (slot.itemId === st.equippedWeapon || st.equippedGear[slot.itemId]) {
          allSlots[i].style.outline = "2px solid #ffd700";
          allSlots[i].style.outlineOffset = "-2px";
        }
      }
    }

    document.getElementById("gold-val").textContent = st.gold;
  }

  // ---- Gear equip/unequip ----
  function _equipGear(itemId, def) {
    const st = Player.getState();
    if (st.equippedGear[itemId]) {
      // Unequip
      if (def.atk) st.atk -= def.atk;
      if (def.def) st.def -= def.def;
      delete st.equippedGear[itemId];
      addLog("[System] Unequipped: " + def.name);
    } else {
      // Equip
      if (def.atk) st.atk += def.atk;
      if (def.def) st.def += def.def;
      st.equippedGear[itemId] = true;
      addLog("[System] Equipped: " + def.name);
    }
  }

  // ---- Tooltip ----
  const tooltip = document.getElementById("item-tooltip");

  function showTooltip(e, def) {
    tooltip.innerHTML = "";

    const name = document.createElement("div");
    name.className = "tip-name";
    name.style.color = RARITY_COLOR[def.rarity] || "#e0e0e0";
    name.textContent = def.name;
    tooltip.appendChild(name);

    const type = document.createElement("div");
    type.className = "tip-type";
    type.textContent = cap(def.rarity) + " " + cap(def.type);
    tooltip.appendChild(type);

    const desc = document.createElement("div");
    desc.className = "tip-desc";
    desc.textContent = def.description;
    tooltip.appendChild(desc);

    if (def.atk) {
      const s = document.createElement("div");
      s.style.color = "#e0e0e0";
      s.textContent = "ATK: +" + def.atk;
      tooltip.appendChild(s);
    }
    if (def.def) {
      const s = document.createElement("div");
      s.style.color = "#e0e0e0";
      s.textContent = "DEF: +" + def.def;
      tooltip.appendChild(s);
    }
    if (def.hpRestore) {
      const s = document.createElement("div");
      s.style.color = "#4ade80";
      s.textContent = "Restores " + def.hpRestore + " HP";
      tooltip.appendChild(s);
    }
    if (def.mpRestore) {
      const s = document.createElement("div");
      s.style.color = "#3b82f6";
      s.textContent = "Restores " + def.mpRestore + " MP";
      tooltip.appendChild(s);
    }

    if (def.type === "weapon" || def.type === "equipment") {
      const s = document.createElement("div");
      s.style.color = "#aaaaaa";
      s.textContent = "[Click to equip / unequip]";
      tooltip.appendChild(s);
    }

    if (def.sellPrice) {
      const sellHint = document.createElement("div");
      sellHint.style.color = "#aaaaaa";
      sellHint.textContent = "[Shift+Click to sell for " + Math.floor(def.sellPrice * 0.7) + "g]";
      tooltip.appendChild(sellHint);
    }

    const sell = document.createElement("div");
    sell.className = "tip-sell";
    sell.textContent = "Value: " + (def.sellPrice || 0) + " Gold";
    tooltip.appendChild(sell);

    tooltip.classList.remove("hidden");
    moveTooltip(e);
  }

  function moveTooltip(e) {
    const x = Math.min(e.clientX + 12, window.innerWidth  - 220);
    const y = Math.min(e.clientY + 12, window.innerHeight - 200);
    tooltip.style.left = x + "px";
    tooltip.style.top  = y + "px";
  }

  function hideTooltip() { tooltip.classList.add("hidden"); }

  // ---- Panel close event delegation ----
  document.addEventListener("click", e => {
    const closeBtn = e.target.closest("[data-close]");
    if (closeBtn) {
      const targetId = closeBtn.dataset.close;
      const el = document.getElementById(targetId);
      if (el) el.classList.add("hidden");
      hideTooltip();
      // Re-lock pointer if no panels remain open
      const anyOpen = document.querySelectorAll(".panel:not(.hidden)").length > 0;
      if (!anyOpen && typeof Input !== "undefined") Input.requestLock();
    }
  });

  function togglePanel(id) {
    const el = document.getElementById(id);
    el.classList.toggle("hidden");
    if (!el.classList.contains("hidden")) {
      if (id === "inventory-panel") refreshInventory();
      if (id === "char-panel")     refreshCharPanel();
      if (typeof Input !== "undefined") Input.releaseLock();
    }
  }

  // ---- Character Panel ----
  function refreshCharPanel() {
    const s    = Player.getState();
    const cls  = s.classId ? MAGIC_CLASSES[s.classId] : null;
    const a    = s.appearance || {};
    const _lookup = (arr, id) => (arr || []).find(x => x.id === id);
    const skinLbl = typeof APPEARANCE !== "undefined" ? (_lookup(APPEARANCE.skinTones,  a.skin)     || {}).label : "";
    const hairLbl = typeof APPEARANCE !== "undefined" ? (_lookup(APPEARANCE.hairStyles, a.hair)     || {}).label : "";
    const hairCol = typeof APPEARANCE !== "undefined" ? (_lookup(APPEARANCE.hairColors, a.hairColor)|| {}).label : "";
    const eyeLbl  = typeof APPEARANCE !== "undefined" ? (_lookup(APPEARANCE.eyeColors,  a.eyeColor) || {}).label : "";
    const rows = [
      ["Name",  s.name],
      ["Class", cls ? cls.name : "---"],
      ["Level", s.level],
      ["HP",    Math.ceil(s.hp) + " / " + s.maxHp],
      ["MP",    Math.ceil(s.mp) + " / " + s.maxMp],
      ["ATK",   s.atk],
      ["DEF",   s.def],
      ["STR",   s.str],
      ["INT",   s.int],
      ["DEX",   s.dex],
      ["Gold",  s.gold],
      ["Look",  [hairCol, hairLbl, "hair"].filter(Boolean).join(" ")],
      ["Skin",  skinLbl || "—"],
      ["Eyes",  eyeLbl || "—"],
    ];
    const cont = document.getElementById("char-stats");
    cont.innerHTML = "";
    for (const [label, val] of rows) {
      const row = document.createElement("div");
      row.className = "stat-row";
      row.innerHTML = "<span class='stat-label'>" + label + "</span><span class='stat-val'>" + val + "</span>";
      cont.appendChild(row);
    }

    // Stat allocation section
    const pts = s.statPoints || 0;
    const allocDiv = document.createElement("div");
    allocDiv.style.cssText = "margin-top:10px;border-top:1px solid #1a2a4a;padding-top:8px;";
    if (pts > 0) {
      allocDiv.innerHTML = "<div style='color:#ffd700;font-size:0.68rem;margin-bottom:6px;'>★ " + pts + " STAT POINT" + (pts !== 1 ? "S" : "") + " AVAILABLE</div>";
      const allocStats = [
        { id:"str", label:"STR +1  (ATK +2)" },
        { id:"int", label:"INT +1  (MP +8)" },
        { id:"dex", label:"DEX +1  (Speed +0.1)" },
        { id:"vit", label:"VIT +1  (HP +15, DEF +1)" },
      ];
      for (const as of allocStats) {
        const btn = document.createElement("button");
        btn.className = "panel-btn";
        btn.style.cssText = "display:block;width:100%;margin-bottom:3px;font-size:0.62rem;padding:3px 6px;";
        btn.textContent = "+ " + as.label;
        btn.addEventListener("click", () => { Player.allocateStat(as.id); });
        allocDiv.appendChild(btn);
      }
    } else {
      allocDiv.innerHTML = "<div style='color:#3a5080;font-size:0.62rem;'>No stat points — earn by leveling up.</div>";
    }
    cont.appendChild(allocDiv);

    // Skill unlock status
    if (cls) {
      const unlockEl = document.getElementById("skill-unlock-status");
      unlockEl.innerHTML = "";
      cls.skills.forEach((sk, i) => {
        const lv = cls.unlockLevels[i];
        const unlocked = s.level >= lv;
        const p = document.createElement("div");
        p.style.color = unlocked ? "#1e90ff" : "#3a5080";
        p.textContent = sk.name + " — " + (unlocked ? "UNLOCKED" : "LV " + lv + " required");
        unlockEl.appendChild(p);
      });
    }
  }

  // ---- Loot Panel ----
  function showLootPanel(corpse) {
    const panel = document.getElementById("loot-panel");
    const items = document.getElementById("loot-items");
    items.innerHTML = "";

    const loot = corpse.loot.filter(Boolean);
    loot.forEach((itemId, i) => {
      const def = ITEMS[itemId];
      if (!def) return;
      const div = document.createElement("div");
      div.className = "loot-item";
      div.style.animationDelay = (i * 0.08) + "s";
      div.style.borderColor = RARITY_COLOR[def.rarity] || "#333";
      div.innerHTML = "<span class='loot-icon'>" + def.icon + "</span>"
        + "<span class='loot-name' style='color:" + (RARITY_COLOR[def.rarity] || "#e0e0e0") + "'>" + def.name + "</span>";
      div.addEventListener("click", () => {
        Inventory.addItem(itemId, 1);
        addLog("[System] Item acquired: " + def.name + " (" + cap(def.rarity) + ")");
        if (typeof Effects !== "undefined" && Effects.showEventText) {
          Effects.showEventText("+ " + def.name, RARITY_COLOR[def.rarity] || "#e0e0e0");
        }
        if (typeof SFX !== "undefined") SFX.play("levelup");
        const idx = corpse.loot.indexOf(itemId);
        if (idx !== -1) corpse.loot.splice(idx, 1);
        div.remove();
        if (corpse.loot.length === 0) {
          corpse.looted = true;
          panel.classList.add("hidden");
        }
      });
      items.appendChild(div);
    });

    document.getElementById("loot-take-all").onclick = () => {
      for (const id of [...corpse.loot]) {
        const def = ITEMS[id];
        if (def) {
          Inventory.addItem(id, 1);
          addLog("[System] Item acquired: " + def.name + " (" + cap(def.rarity) + ")");
        }
      }
      corpse.loot.length = 0;
      corpse.looted = true;
      panel.classList.add("hidden");
    };

    if (typeof Input !== "undefined") Input.releaseLock();
    panel.classList.remove("hidden");
  }

  // ---- NPC Dialog Panel ----
  let _npcTypeTimer = null;
  function showNPCDialog(npcId) {
    const npc = NPCS[npcId];
    if (!npc) return;

    document.getElementById("npc-panel-title").textContent = "[" + npc.name.toUpperCase() + "]";

    const portrait = document.getElementById("npc-portrait");
    portrait.textContent = npc.portrait || "[?]";
    portrait.style.color = npc.color || "#e0e0e0";

    const dialogEl = document.getElementById("npc-dialog-text");
    if (_npcTypeTimer) { clearInterval(_npcTypeTimer); _npcTypeTimer = null; }
    dialogEl.textContent = "";
    const fullText = npc.dialog || "";
    let ti = 0;
    _npcTypeTimer = setInterval(() => {
      if (ti < fullText.length) dialogEl.textContent += fullText[ti++];
      else { clearInterval(_npcTypeTimer); _npcTypeTimer = null; }
    }, 18);
    dialogEl.onclick = () => {
      if (_npcTypeTimer) {
        clearInterval(_npcTypeTimer); _npcTypeTimer = null;
        dialogEl.textContent = fullText;
      }
    };
    dialogEl.style.cursor = "pointer";
    dialogEl.title = "Click to skip";

    const opts = document.getElementById("npc-options");
    opts.innerHTML = "";

    // Hint text
    if (npc.hint) {
      const hint = document.createElement("div");
      hint.style.cssText = "font-size:0.62rem;color:#3a8a22;margin-bottom:8px;font-style:italic;";
      hint.textContent = npc.hint;
      opts.appendChild(hint);
    }

    // Quest buttons
    if (typeof QuestManager !== "undefined") {
      const npcQuests = QuestManager.getQuestsForNPC(npcId);
      for (const q of npcQuests) {
        const isActive    = QuestManager.activeSet.has(q.id);
        const isCompleted = QuestManager.completedSet.has(q.id);
        const canAccept   = QuestManager.canAccept(q);

        const qRow = document.createElement("div");
        qRow.style.cssText = "margin:5px 0;padding:6px 8px;border:1px solid " +
          (isCompleted ? "#4ade8044" : isActive ? "#1e90ff44" : "#1e306044") + ";";

        const qTitle = document.createElement("div");
        qTitle.style.cssText = "font-size:0.7rem;color:" +
          (isCompleted ? "#4ade80" : isActive ? "#1e90ff" : "#8090c0") + ";margin-bottom:3px;";
        qTitle.textContent = (isCompleted ? "✓ " : isActive ? "► " : "○ ") + q.title;
        qRow.appendChild(qTitle);

        const qDesc = document.createElement("div");
        qDesc.style.cssText = "font-size:0.6rem;color:#3a5080;margin-bottom:4px;";
        qDesc.textContent = q.desc;
        qRow.appendChild(qDesc);

        if (!isActive && !isCompleted && canAccept) {
          const acceptBtn = document.createElement("button");
          acceptBtn.className = "panel-btn gold-btn";
          acceptBtn.style.cssText = "padding:3px 12px;font-size:0.6rem;";
          acceptBtn.textContent = "Accept Quest";
          acceptBtn.addEventListener("click", () => {
            QuestManager.accept(q.id);
            showNPCDialog(npcId); // refresh
          });
          qRow.appendChild(acceptBtn);
        } else if (!canAccept && !isActive && !isCompleted) {
          const lockEl = document.createElement("div");
          lockEl.style.cssText = "font-size:0.58rem;color:#3a4050;";
          lockEl.textContent = q.prereq && !QuestManager.completedSet.has(q.prereq) ?
            "[ Complete another quest first ]" :
            q.minLevel ? "[ Requires LV " + q.minLevel + " ]" : "[ Not available yet ]";
          qRow.appendChild(lockEl);
        } else if (isActive) {
          // Show progress
          for (const obj of q.objectives) {
            const prog = document.createElement("div");
            prog.style.cssText = "font-size:0.6rem;color:#1e90ff;";
            prog.textContent = obj.label + ": " + obj.current + "/" + obj.needed;
            qRow.appendChild(prog);
          }
        }

        opts.appendChild(qRow);
      }
    }

    // Shop button
    if (SHOP_ITEMS[npcId]) {
      const shopBtn = document.createElement("button");
      shopBtn.className = "panel-btn gold-btn";
      shopBtn.textContent = "Open Shop";
      shopBtn.style.cssText = "margin-top:8px;padding:5px 16px;";
      shopBtn.addEventListener("click", () => {
        document.getElementById("npc-panel").classList.add("hidden");
        showShop(npcId);
      });
      opts.appendChild(shopBtn);
    }

    if (typeof Input !== "undefined") Input.releaseLock();
    document.getElementById("npc-panel").classList.remove("hidden");
  }

  // ---- Shop Panel ----
  function showShop(npcId) {
    const shopData = SHOP_ITEMS[npcId];
    if (!shopData) return;

    document.getElementById("shop-gold-val").textContent = Player.getState().gold;
    const grid = document.getElementById("shop-items");
    grid.innerHTML = "";

    for (const entry of shopData) {
      const def = ITEMS[entry.id];
      if (!def) continue;

      const row = document.createElement("div");
      row.style.cssText = "display:flex;align-items:center;gap:8px;padding:5px 0;border-bottom:1px solid #0d1f30;";

      const icon = document.createElement("span");
      icon.style.cssText = "width:30px;text-align:center;font-size:0.8rem;";
      icon.textContent = def.icon;

      const name = document.createElement("span");
      name.style.cssText = "flex:1;color:" + (RARITY_COLOR[def.rarity] || "#e0e0e0") + ";font-size:0.63rem;";
      name.textContent = def.name;

      const price = document.createElement("span");
      price.style.cssText = "color:#ffd700;font-size:0.63rem;min-width:36px;text-align:right;";
      price.textContent = entry.price + "G";

      const buyBtn = document.createElement("button");
      buyBtn.className = "panel-btn";
      buyBtn.style.cssText = "padding:2px 10px;font-size:0.58rem;margin-left:4px;";
      buyBtn.textContent = "Buy";
      buyBtn.addEventListener("click", () => {
        const pState = Player.getState();
        if (pState.gold < entry.price) {
          addLog("[System] Not enough gold.", "error");
          return;
        }
        pState.gold -= entry.price;
        Inventory.addItem(entry.id, 1);
        addLog("[System] Purchased: " + def.name + " for " + entry.price + "G");
        document.getElementById("shop-gold-val").textContent = pState.gold;
        document.getElementById("gold-val").textContent = pState.gold;
      });

      row.append(icon, name, price, buyBtn);
      grid.appendChild(row);
    }

    if (typeof Input !== "undefined") Input.releaseLock();
    document.getElementById("shop-panel").classList.remove("hidden");
  }

  // ---- Skill Bar ----
  function setupSkillBar(classId) {
    const cls   = MAGIC_CLASSES[classId];
    if (!cls) return;
    const level = Player.getState().level;

    for (let i = 0; i < 4; i++) {
      const slot  = document.getElementById("skill-slot-" + i);
      const skill = cls.skills[i];
      if (!skill || !slot) continue;

      slot.querySelector(".skill-icon").textContent = skill.name.slice(0, 3).toUpperCase();
      const unlockLv = cls.unlockLevels[i];
      slot.title = skill.name + "\nMP: " + skill.mp + "  CD: " + skill.cd + "s\n" + skill.desc
        + "\n" + (level >= unlockLv ? "UNLOCKED" : "Unlocks at LV " + unlockLv);

      if (level >= unlockLv) {
        slot.classList.remove("locked");
      } else {
        slot.classList.add("locked");
      }
    }
  }

  function updateSkillCooldowns() {
    const cds = Player.getState().skillCooldowns;
    const cls  = Player.getState().classId ? MAGIC_CLASSES[Player.getState().classId] : null;
    for (let i = 0; i < 4; i++) {
      const slot = document.getElementById("skill-slot-" + i);
      if (!slot) continue;
      const cd = cds[i] || 0;
      if (cd > 0) {
        slot.classList.add("on-cooldown");
        slot.setAttribute("data-cd", Math.ceil(cd));
      } else {
        slot.classList.remove("on-cooldown");
        slot.removeAttribute("data-cd");
      }
    }
  }

  // ---- Alchemy Panel ----
  function refreshAlchemy() {
    for (let i = 0; i < 3; i++) {
      const slotBox = document.querySelector("#craft-slot-" + i + " .slot-box");
      const itemId  = Crafting.alchemyInputs[i];
      slotBox.innerHTML = "";

      if (itemId) {
        const def = ITEMS[itemId];
        slotBox.textContent = def.icon;
        slotBox.classList.add("filled");
        slotBox.style.borderColor = RARITY_COLOR[def.rarity] || "#00e5ff";
      } else {
        slotBox.classList.remove("filled");
        slotBox.style.borderColor = "";
      }

      slotBox.onclick = () => {
        if (itemId) {
          Crafting.clearAlchemySlot(i);
        } else {
          openItemSelect(picked => Crafting.setAlchemyInput(i, picked));
        }
      };
    }

    const out    = document.getElementById("craft-output");
    const result = Crafting.checkRecipe(...Crafting.alchemyInputs);
    const btn    = document.getElementById("craft-btn");

    if (result && Crafting.alchemyInputs.filter(Boolean).length === 3) {
      const def = ITEMS[result];
      out.textContent = def.icon;
      out.className   = "slot-box valid";
      out.style.borderColor = RARITY_COLOR[def.rarity] || "#ffd700";
      btn.disabled = false;
      btn.className = "panel-btn gold-btn";
    } else if (Crafting.alchemyInputs.filter(Boolean).length === 3) {
      out.textContent = "???";
      out.className   = "slot-box invalid";
      btn.disabled = true;
    } else {
      out.textContent = "";
      out.className   = "slot-box";
      btn.disabled = true;
    }
  }

  document.getElementById("craft-btn").addEventListener("click", () => {
    Crafting.craft(window._gameScene);
  });

  // ---- Enchant Panel ----
  function refreshEnchant() {
    const slotKeys = ["base", "ench", "cat"];
    const slotEls  = ["enchant-slot-base", "enchant-slot-ench", "enchant-slot-cat"];

    slotKeys.forEach((key, i) => {
      const container = document.getElementById(slotEls[i]);
      const slotBox   = container.querySelector(".slot-box");
      const itemId    = Crafting.enchInputs[key];
      slotBox.innerHTML = "";

      if (itemId) {
        const def = ITEMS[itemId];
        slotBox.textContent = def.icon;
        slotBox.classList.add("filled");
        slotBox.style.borderColor = RARITY_COLOR[def.rarity] || "#00e5ff";
      } else {
        slotBox.classList.remove("filled");
        slotBox.style.borderColor = "";
      }

      slotBox.onclick = () => {
        if (itemId) {
          Crafting.clearEnchSlot(key);
        } else {
          openItemSelect(picked => Crafting.setEnchInput(key, picked));
        }
      };
    });

    const match   = Crafting.checkEnchantment();
    const allFull = Crafting.canEnchant();
    const outEl   = document.getElementById("enchant-output");
    const rateEl  = document.getElementById("enchant-rate-val");
    const btn     = document.getElementById("enchant-btn");

    if (match) {
      // Known named enchantment
      const e   = match.data;
      const def = ITEMS[e.result];
      outEl.textContent = def.icon;
      outEl.className   = "slot-box valid";
      outEl.style.borderColor = RARITY_COLOR[def.rarity] || "#ffd700";
      rateEl.textContent = Math.round(e.successRate * 100) + "%";
      btn.disabled  = false;
      btn.className = "panel-btn gold-btn";
    } else if (allFull) {
      // Unknown combo — fallback (result hidden, ~60% rate)
      outEl.textContent = "???";
      outEl.className   = "slot-box";
      outEl.style.borderColor = "#1e90ff";
      rateEl.textContent = "~60%";
      btn.disabled  = false;
      btn.className = "panel-btn";
    } else {
      outEl.textContent = "???";
      outEl.className   = "slot-box";
      outEl.style.borderColor = "";
      rateEl.textContent = "--";
      btn.disabled  = true;
      btn.className = "panel-btn";
    }

    // Show discoverable hints
    const hintsEl = document.getElementById("enchant-hints");
    hintsEl.innerHTML = "";
    for (const key of Object.keys(ENCHANTMENTS)) {
      const e = ENCHANTMENTS[key];
      if (!e.hint) continue;
      const p = document.createElement("p");
      p.textContent = e.hint;
      hintsEl.appendChild(p);
    }
  }

  document.getElementById("enchant-btn").addEventListener("click", () => {
    Crafting.enchant(window._gameScene);
  });

  // ---- Item Select Modal ----
  let _itemSelectCallback = null;

  function openItemSelect(callback) {
    _itemSelectCallback = callback;
    const modal = document.getElementById("item-select-modal");
    const grid  = document.getElementById("item-select-grid");
    grid.innerHTML = "";

    const slots = Inventory.getSlots();
    for (const slot of slots) {
      if (!slot) continue;
      const def = ITEMS[slot.itemId];
      if (!def) continue;

      const div = document.createElement("div");
      div.className = "inv-slot rarity-" + def.rarity;
      div.textContent = def.icon;
      if (slot.quantity > 1) {
        const qty = document.createElement("span");
        qty.className = "inv-qty";
        qty.textContent = slot.quantity;
        div.appendChild(qty);
      }
      div.title = def.name;
      div.addEventListener("mouseover", e => showTooltip(e, def));
      div.addEventListener("mouseout", hideTooltip);
      div.addEventListener("click", () => {
        modal.classList.add("hidden");
        if (_itemSelectCallback) _itemSelectCallback(slot.itemId);
        _itemSelectCallback = null;
      });
      grid.appendChild(div);
    }

    modal.classList.remove("hidden");
  }

  // ---- Interact prompt ----
  function showInteractPrompt(text) {
    const el = document.getElementById("interact-prompt");
    el.textContent = text;
    el.classList.add("visible");
  }

  function hideInteractPrompt() {
    document.getElementById("interact-prompt").classList.remove("visible");
  }

  // ---- Tab switching helper ----
  function _activateCreateTab(tabId) {
    document.querySelectorAll(".create-tab").forEach(b => {
      b.classList.toggle("active", b.dataset.tab === tabId);
    });
    document.querySelectorAll(".create-panel").forEach(p => {
      p.style.display = (p.id === "panel-" + tabId) ? "" : "none";
    });
  }

  // ---- Appearance State (shared across buildClassSelect and avatar) ----
  const _appearanceChoice = (typeof DEFAULT_APPEARANCE !== "undefined")
    ? Object.assign({}, DEFAULT_APPEARANCE)
    : null;

  function _drawAvatarPreview() {
    const canvas = document.getElementById("avatar-canvas");
    if (!canvas || typeof APPEARANCE === "undefined") return;
    const ctx = canvas.getContext("2d");
    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    const a = _appearanceChoice;
    const skin = (APPEARANCE.skinTones.find(s => s.id === a.skin) || APPEARANCE.skinTones[1]).color;
    const hairCol = (APPEARANCE.hairColors.find(s => s.id === a.hairColor) || APPEARANCE.hairColors[0]).color;
    const eyeCol  = (APPEARANCE.eyeColors.find(s => s.id === a.eyeColor) || APPEARANCE.eyeColors[0]).color;
    const body = APPEARANCE.bodyTypes.find(b => b.id === a.body) || APPEARANCE.bodyTypes[1];

    // Layout
    const cx = W / 2;
    const headR = 44;
    const headY = 82 + body.heightMod * 40;
    const bodyTop = headY + headR + 2;
    const torsoW = a.body === "stocky" ? 110 : a.body === "slim" ? 78 : 92;
    const torsoH = 118 + body.heightMod * 40;

    // ---- Body/torso (class color tint if chosen) ----
    let torsoColor = "#334066";
    if (_selectedClassId && typeof MAGIC_CLASSES !== "undefined" && MAGIC_CLASSES[_selectedClassId]) {
      torsoColor = MAGIC_CLASSES[_selectedClassId].color;
    }
    ctx.fillStyle = "#1a223a";
    ctx.fillRect(cx - torsoW/2 - 2, bodyTop, torsoW + 4, torsoH + 4);
    ctx.fillStyle = torsoColor;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(cx - torsoW/2, bodyTop, torsoW, torsoH);
    ctx.globalAlpha = 1;
    // Belt
    ctx.fillStyle = "#0a0f22";
    ctx.fillRect(cx - torsoW/2, bodyTop + torsoH - 14, torsoW, 6);
    // Neck
    ctx.fillStyle = skin;
    ctx.fillRect(cx - 10, headY + headR - 6, 20, 10);

    // Arms (skin)
    const armW = 14;
    ctx.fillStyle = skin;
    ctx.fillRect(cx - torsoW/2 - armW - 2, bodyTop + 10, armW, torsoH - 30);
    ctx.fillRect(cx + torsoW/2 + 2,        bodyTop + 10, armW, torsoH - 30);

    // ---- Head ----
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.ellipse(cx, headY, headR, headR + 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,0.25)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Face mark BEFORE facial features so they sit on top
    if (a.mark === "freckles") {
      ctx.fillStyle = "rgba(90,50,30,0.55)";
      for (let i = 0; i < 12; i++) {
        const fx = cx + ((i * 37) % 50) - 25;
        const fy = headY + 6 + ((i * 23) % 18);
        ctx.beginPath(); ctx.arc(fx, fy, 1.2, 0, Math.PI * 2); ctx.fill();
      }
    } else if (a.mark === "scar") {
      ctx.strokeStyle = "rgba(200,80,80,0.85)";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx + 8, headY - 18); ctx.lineTo(cx + 18, headY + 14); ctx.stroke();
    } else if (a.mark === "mole") {
      ctx.fillStyle = "#3a2518";
      ctx.beginPath(); ctx.arc(cx - 16, headY + 12, 2.2, 0, Math.PI * 2); ctx.fill();
    } else if (a.mark === "tattoo") {
      ctx.strokeStyle = "rgba(30,30,60,0.8)";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx - 18, headY - 2, 8, 0, Math.PI * 1.6); ctx.stroke();
    } else if (a.mark === "warpaint") {
      ctx.fillStyle = "rgba(180,30,30,0.75)";
      ctx.fillRect(cx - headR + 4, headY - 4, headR * 2 - 8, 6);
    } else if (a.mark === "rune") {
      ctx.strokeStyle = "rgba(120,220,255,0.9)";
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(cx + 14, headY - 14); ctx.lineTo(cx + 20, headY - 8); ctx.lineTo(cx + 14, headY - 4); ctx.stroke();
    } else if (a.mark === "mask") {
      ctx.fillStyle = "rgba(20,20,32,0.9)";
      ctx.fillRect(cx - headR, headY - 14, headR, 22);
    }

    // ---- Eyes ----
    const eyeY = headY + 4;
    const eyeDX = 14;
    for (const side of [-1, 1]) {
      const ex = cx + side * eyeDX;
      // White
      ctx.fillStyle = "#f2f4f7";
      ctx.beginPath();
      let ew = 7, eh = 5;
      if (a.eye === "sharp")      { ew = 9; eh = 3.5; }
      else if (a.eye === "narrow"){ ew = 8; eh = 2.8; }
      else if (a.eye === "hooded"){ ew = 7; eh = 4; }
      else if (a.eye === "downturn") { ew = 8; eh = 4; }
      ctx.ellipse(ex, eyeY, ew, eh, 0, 0, Math.PI * 2);
      ctx.fill();
      // Iris
      ctx.fillStyle = eyeCol;
      ctx.beginPath(); ctx.arc(ex, eyeY, Math.min(3.2, eh - 0.5), 0, Math.PI * 2); ctx.fill();
      // Pupil
      ctx.fillStyle = "#000";
      ctx.beginPath(); ctx.arc(ex, eyeY, 1.3, 0, Math.PI * 2); ctx.fill();
      // Hooded lid
      if (a.eye === "hooded") {
        ctx.fillStyle = skin;
        ctx.fillRect(ex - ew, eyeY - eh - 1, ew * 2, 2);
      }
      // Downturn: tilt eye lower on outer side
      if (a.eye === "downturn") {
        ctx.strokeStyle = "rgba(0,0,0,0.45)";
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(ex - ew * side, eyeY - eh); ctx.lineTo(ex + ew * side, eyeY + eh + 1); ctx.stroke();
      }
    }

    // ---- Brows ----
    ctx.strokeStyle = hairCol;
    ctx.lineWidth = a.brow === "thick" ? 4 : a.brow === "thin" ? 1.4 : 2.4;
    ctx.lineCap = "round";
    for (const side of [-1, 1]) {
      const ex = cx + side * eyeDX;
      const y = eyeY - 10;
      ctx.beginPath();
      if (a.brow === "arched") {
        ctx.moveTo(ex - 8, y + 2);
        ctx.quadraticCurveTo(ex, y - 4, ex + 8, y + 2);
      } else if (a.brow === "split") {
        ctx.moveTo(ex - 9, y);
        ctx.lineTo(ex - 2, y);
        ctx.moveTo(ex + 1, y);
        ctx.lineTo(ex + 9, y);
      } else {
        ctx.moveTo(ex - 9, y);
        ctx.lineTo(ex + 9, y);
      }
      ctx.stroke();
    }

    // ---- Mouth ----
    ctx.strokeStyle = "rgba(60,20,20,0.85)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    const my = headY + 22;
    if (a.mouth === "smile") {
      ctx.moveTo(cx - 9, my - 1);
      ctx.quadraticCurveTo(cx, my + 6, cx + 9, my - 1);
    } else if (a.mouth === "smirk") {
      ctx.moveTo(cx - 9, my);
      ctx.quadraticCurveTo(cx + 2, my + 4, cx + 10, my - 2);
    } else if (a.mouth === "frown") {
      ctx.moveTo(cx - 9, my + 3);
      ctx.quadraticCurveTo(cx, my - 3, cx + 9, my + 3);
    } else if (a.mouth === "grin") {
      ctx.moveTo(cx - 11, my); ctx.lineTo(cx + 11, my);
      ctx.fillStyle = "#e4e8f0"; ctx.fillRect(cx - 9, my + 1, 18, 3);
    } else {
      ctx.moveTo(cx - 8, my); ctx.lineTo(cx + 8, my);
    }
    ctx.stroke();

    // ---- Hair ----
    ctx.fillStyle = hairCol;
    const hr = headR + 2;
    if (a.hair === "bald") {
      // nothing
    } else if (a.hair === "short") {
      ctx.beginPath();
      ctx.ellipse(cx, headY - 10, hr, headR - 6, 0, Math.PI, 0);
      ctx.fill();
    } else if (a.hair === "spiky") {
      ctx.beginPath();
      ctx.ellipse(cx, headY - 8, hr, headR - 8, 0, Math.PI, 0);
      ctx.fill();
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath();
        ctx.moveTo(cx + i * 10, headY - headR + 2);
        ctx.lineTo(cx + i * 10 - 5, headY - headR - 14);
        ctx.lineTo(cx + i * 10 + 3, headY - headR - 2);
        ctx.fill();
      }
    } else if (a.hair === "bowl") {
      ctx.beginPath();
      ctx.ellipse(cx, headY - 4, hr + 3, headR - 2, 0, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(cx - hr - 3, headY - 4, (hr + 3) * 2, 8);
    } else if (a.hair === "swept") {
      ctx.beginPath();
      ctx.moveTo(cx - hr, headY);
      ctx.quadraticCurveTo(cx - hr - 12, headY - headR - 6, cx + hr + 20, headY - 10);
      ctx.quadraticCurveTo(cx + hr, headY - headR + 2, cx - hr, headY);
      ctx.fill();
    } else if (a.hair === "ponytail") {
      ctx.beginPath();
      ctx.ellipse(cx, headY - 8, hr, headR - 4, 0, Math.PI, 0);
      ctx.fill();
      // Tail behind head
      ctx.beginPath();
      ctx.moveTo(cx + hr - 6, headY - 4);
      ctx.quadraticCurveTo(cx + hr + 22, headY + 20, cx + hr + 4, headY + 50);
      ctx.lineTo(cx + hr - 12, headY + 36);
      ctx.fill();
    } else if (a.hair === "long") {
      ctx.beginPath();
      ctx.ellipse(cx, headY - 6, hr + 4, headR - 2, 0, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(cx - hr - 4, headY - 6, 10, headR * 2 + 20);
      ctx.fillRect(cx + hr - 6, headY - 6, 10, headR * 2 + 20);
    } else if (a.hair === "braided") {
      ctx.beginPath();
      ctx.ellipse(cx, headY - 4, hr + 2, headR - 3, 0, Math.PI, 0);
      ctx.fill();
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.arc(cx + hr - 6, headY + 10 + i * 14, 8, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (a.hair === "mohawk") {
      ctx.fillRect(cx - 12, headY - headR - 16, 24, headR + 18);
    } else if (a.hair === "topknot") {
      ctx.beginPath();
      ctx.arc(cx, headY - headR - 8, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(cx - 3, headY - headR - 2, 6, 6);
    }

    // ---- Voice label update ----
    const voiceEl = document.getElementById("avatar-voice-val");
    if (voiceEl) {
      const v = APPEARANCE.voices.find(x => x.id === a.voice) || APPEARANCE.voices[1];
      voiceEl.textContent = v.label;
    }
  }

  let _selectedClassId = null;

  function _buildAppearanceEditor() {
    const root = document.getElementById("appearance-editor");
    if (!root || typeof APPEARANCE === "undefined") return;
    root.innerHTML = "";

    const groups = [
      { key:"gender",    title:"GENDER",     source:APPEARANCE.genders,    style:"text" },
      { key:"body",      title:"BODY TYPE",  source:APPEARANCE.bodyTypes,  style:"text" },
      { key:"skin",      title:"SKIN TONE",  source:APPEARANCE.skinTones,  style:"color" },
      { key:"hair",      title:"HAIR STYLE", source:APPEARANCE.hairStyles, style:"text" },
      { key:"hairColor", title:"HAIR COLOR", source:APPEARANCE.hairColors, style:"color" },
      { key:"eye",       title:"EYE SHAPE",  source:APPEARANCE.eyeShapes,  style:"text" },
      { key:"eyeColor",  title:"EYE COLOR",  source:APPEARANCE.eyeColors,  style:"color" },
      { key:"brow",      title:"BROWS",      source:APPEARANCE.brows,      style:"text" },
      { key:"mouth",     title:"MOUTH",      source:APPEARANCE.mouths,     style:"text" },
      { key:"mark",      title:"FACE MARK",  source:APPEARANCE.faceMarks,  style:"text" },
      { key:"voice",     title:"VOICE",      source:APPEARANCE.voices,     style:"text" },
    ];

    for (const g of groups) {
      const box = document.createElement("div");
      box.className = "appr-group";
      const title = document.createElement("div");
      title.className = "appr-group-title";
      title.textContent = g.title;
      box.appendChild(title);
      const row = document.createElement("div");
      row.className = "appr-swatch-row";
      for (const opt of g.source) {
        const sw = document.createElement("div");
        sw.className = "appr-swatch" + (g.style === "color" ? " color-dot" : "");
        if (g.style === "color") {
          sw.style.setProperty("--sw-color", opt.color);
          sw.title = opt.label;
        } else {
          sw.textContent = opt.label;
        }
        if (_appearanceChoice[g.key] === opt.id) sw.classList.add("selected");
        sw.addEventListener("click", () => {
          _appearanceChoice[g.key] = opt.id;
          row.querySelectorAll(".appr-swatch").forEach(s => s.classList.remove("selected"));
          sw.classList.add("selected");
          _drawAvatarPreview();
        });
        row.appendChild(sw);
      }
      box.appendChild(row);
      root.appendChild(box);
    }
  }

  function _randomizeAppearance() {
    if (typeof APPEARANCE === "undefined") return;
    const rand = arr => arr[Math.floor(Math.random() * arr.length)].id;
    _appearanceChoice.gender    = rand(APPEARANCE.genders);
    _appearanceChoice.body      = rand(APPEARANCE.bodyTypes);
    _appearanceChoice.skin      = rand(APPEARANCE.skinTones);
    _appearanceChoice.hair      = rand(APPEARANCE.hairStyles);
    _appearanceChoice.hairColor = rand(APPEARANCE.hairColors);
    _appearanceChoice.eye       = rand(APPEARANCE.eyeShapes);
    _appearanceChoice.eyeColor  = rand(APPEARANCE.eyeColors);
    _appearanceChoice.brow      = rand(APPEARANCE.brows);
    _appearanceChoice.mouth     = rand(APPEARANCE.mouths);
    _appearanceChoice.mark      = rand(APPEARANCE.faceMarks);
    _appearanceChoice.voice     = rand(APPEARANCE.voices);
    _buildAppearanceEditor();
    _drawAvatarPreview();
  }

  // ---- Class Select ----
  function buildClassSelect(onConfirm, onContinue) {
    const overlay = document.getElementById("class-select-overlay");
    if (overlay) overlay.style.display = "flex";

    // Tab wiring
    document.querySelectorAll(".create-tab").forEach(btn => {
      btn.onclick = () => _activateCreateTab(btn.dataset.tab);
    });
    _activateCreateTab("appearance");

    // Appearance editor + preview
    _buildAppearanceEditor();
    _drawAvatarPreview();
    const rndBtn = document.getElementById("btn-randomize-appearance");
    if (rndBtn) rndBtn.onclick = _randomizeAppearance;

    const container = document.getElementById("class-cards-container");
    if (!container) {
      console.error("class-cards-container not found in DOM");
      return;
    }
    container.innerHTML = "";
    let selected = null;
    _selectedClassId = null;

    // Difficulty selection
    const diffBtns = document.querySelectorAll(".difficulty-btn");
    diffBtns.forEach(btn => {
      btn.onclick = () => {
        diffBtns.forEach(b => b.style.opacity = "0.6");
        btn.style.opacity = "1.0";
        const mode = btn.dataset.diff;
        if (typeof Player !== "undefined") Player.setDifficulty(mode);
        UI.addLog("[System] Difficulty set to: " + mode.toUpperCase(), "info");
      };
    });

    // Reset confirm button state on each build
    const confirmBtnEl = document.getElementById("confirm-class-btn");
    if (confirmBtnEl) confirmBtnEl.disabled = true;

    // ---- Continue from save ----
    if (typeof SaveSystem !== "undefined" && SaveSystem.hasSave() && onContinue) {
      const titleEl = document.getElementById("class-select-title");
      // Only inject the Continue button once
      if (titleEl && !document.getElementById("continue-save-btn")) {
        const btn = document.createElement("button");
        btn.id = "continue-save-btn";
        btn.textContent = "CONTINUE SAVED GAME";
        btn.style.cssText =
          "display:block;margin:0 auto 14px;background:#0a2040;border:1px solid #ffd700;color:#ffd700;" +
          "font-family:'Share Tech Mono',monospace;font-size:0.72rem;letter-spacing:0.12em;padding:8px 22px;cursor:pointer;";
        btn.addEventListener("click", () => {
          document.getElementById("class-select-overlay").style.display = "none";
          onContinue();
        });
        titleEl.parentNode.insertBefore(btn, titleEl.nextSibling);
      }
    }

    // ---- Starting stat allocation state ----
    const STARTING_POINTS = 6;
    const starting = { str: 0, int: 0, dex: 0, vit: 0 };
    let pointsLeft = STARTING_POINTS;

    const statsGrid = document.getElementById("starting-stats-grid");
    if (!statsGrid) {
      console.error("starting-stats-grid not found in DOM");
      return;
    }
    statsGrid.innerHTML = "";
    const ptsRemainingEl = document.getElementById("starting-pts-remaining");
    if (ptsRemainingEl) ptsRemainingEl.textContent = STARTING_POINTS;
    const statDefs = [
      { id: "str", label: "STR", hint: "ATK" },
      { id: "int", label: "INT", hint: "MP" },
      { id: "dex", label: "DEX", hint: "SPD" },
      { id: "vit", label: "VIT", hint: "HP/DEF" },
    ];
    const valEls = {};
    for (const sd of statDefs) {
      const box = document.createElement("div");
      box.style.cssText = "background:rgba(26,42,74,0.4);border:1px solid #1a2a4a;padding:6px;text-align:center;";
      box.innerHTML =
        "<div style='font-size:0.65rem;color:#1e90ff;letter-spacing:1px;'>" + sd.label + "</div>" +
        "<div style='font-size:0.52rem;color:#3a5080;margin-bottom:4px;'>+" + sd.hint + "</div>" +
        "<div style='display:flex;align-items:center;justify-content:center;gap:6px;'>" +
          "<button class='stat-minus' style='background:#1a2a4a;border:1px solid #3a5080;color:#e0e8ff;font-family:inherit;width:22px;height:20px;cursor:pointer;'>-</button>" +
          "<span class='stat-val' style='font-size:0.78rem;color:#ffd700;min-width:18px;display:inline-block;'>0</span>" +
          "<button class='stat-plus' style='background:#1a2a4a;border:1px solid #3a5080;color:#e0e8ff;font-family:inherit;width:22px;height:20px;cursor:pointer;'>+</button>" +
        "</div>";
      statsGrid.appendChild(box);
      valEls[sd.id] = box.querySelector(".stat-val");
      box.querySelector(".stat-plus").addEventListener("click", () => {
        if (pointsLeft > 0) {
          starting[sd.id]++;
          pointsLeft--;
          valEls[sd.id].textContent = starting[sd.id];
          document.getElementById("starting-pts-remaining").textContent = pointsLeft;
        }
      });
      box.querySelector(".stat-minus").addEventListener("click", () => {
        if (starting[sd.id] > 0) {
          starting[sd.id]--;
          pointsLeft++;
          valEls[sd.id].textContent = starting[sd.id];
          document.getElementById("starting-pts-remaining").textContent = pointsLeft;
        }
      });
    }

    if (typeof MAGIC_CLASSES === "undefined") {
      container.innerHTML = "<div style='color:#ff4060;font-size:0.8rem;padding:20px;'>ERROR: MAGIC_CLASSES not loaded. Check data.js.</div>";
      return;
    }

    for (const [id, cls] of Object.entries(MAGIC_CLASSES)) {
      const card = document.createElement("div");
      card.className = "class-card";
      card.style.setProperty("--class-color", cls.color);

      const nameEl = document.createElement("div");
      nameEl.className = "class-card-name";
      nameEl.textContent = cls.name;
      card.appendChild(nameEl);

      const descEl = document.createElement("div");
      descEl.className = "class-card-desc";
      descEl.textContent = cls.desc;
      card.appendChild(descEl);

      const routeEl = document.createElement("div");
      routeEl.className = "class-card-desc";
      routeEl.style.color = "#3a6a8a";
      routeEl.style.marginTop = "4px";
      routeEl.textContent = cls.route;
      card.appendChild(routeEl);

      const skillList = document.createElement("ul");
      skillList.className = "class-skill-list";
      cls.skills.forEach((sk, i) => {
        const li = document.createElement("li");
        li.textContent = sk.name + " (LV " + cls.unlockLevels[i] + ")";
        skillList.appendChild(li);
      });
      card.appendChild(skillList);

      // Weapon tag
      if (cls.startWeapon && typeof ITEMS !== "undefined" && ITEMS[cls.startWeapon]) {
        const wtag = document.createElement("div");
        wtag.className = "class-weapon-tag";
        wtag.textContent = "⚔ " + ITEMS[cls.startWeapon].name;
        card.appendChild(wtag);
      }

      card.addEventListener("click", () => {
        container.querySelectorAll(".class-card").forEach(c => {
          c.classList.remove("selected");
          c.style.borderColor = "";
          c.style.boxShadow   = "";
        });
        card.classList.add("selected");
        card.style.borderColor = cls.color;
        card.style.boxShadow   = "0 0 18px " + cls.color;
        selected = id;
        _selectedClassId = id;
        _drawAvatarPreview();
        const cb = document.getElementById("confirm-class-btn");
        if (cb) cb.disabled = false;
      });

      container.appendChild(card);
    }

    document.getElementById("confirm-class-btn").onclick = () => {
      if (!selected) return;
      // Apply name, appearance, and starting stats
      const nameInput = document.getElementById("char-name-input");
      const enteredName = (nameInput && nameInput.value.trim()) || "Wanderer";
      const s = Player.getState();
      s.name = enteredName;
      // Commit appearance choice before the arm is built with skin tone
      if (typeof Player.setAppearance === "function") {
        Player.setAppearance(_appearanceChoice);
      }
      s.str += starting.str;
      s.int += starting.int;
      s.dex += starting.dex;
      s.atk += starting.str * 2;
      s.maxMp += starting.int * 8; s.mp = s.maxMp;
      s.speed = Math.min(9.5, s.speed + starting.dex * 0.1);
      s.maxHp += starting.vit * 15; s.hp = s.maxHp;
      s.def += starting.vit;

      document.getElementById("class-select-overlay").style.display = "none";
      onConfirm(selected);
    };
  }

  // ---- Skills Panel (K key) ----
  function refreshSkillsPanel() {
    const s   = Player.getState();
    const cls = s.classId ? MAGIC_CLASSES[s.classId] : null;
    const treeEl   = document.getElementById("skill-tree-container");
    const detailEl = document.getElementById("skill-details-list");

    if (!cls) {
      treeEl.innerHTML   = "<div style='color:#3a5080;font-size:0.65rem;text-align:center;padding:20px;'>Select a class first to view skills.</div>";
      detailEl.innerHTML = "";
      return;
    }

    // ── Skill Tree ──
    treeEl.innerHTML = "";
    const treeTitle = document.createElement("div");
    treeTitle.style.cssText = "font-size:0.65rem;color:#1e90ff;margin-bottom:10px;letter-spacing:2px;";
    treeTitle.textContent   = cls.name.toUpperCase() + "  —  SKILL PROGRESSION";
    treeEl.appendChild(treeTitle);

    const treeRow = document.createElement("div");
    treeRow.style.cssText = "display:flex;align-items:center;gap:3px;margin-bottom:8px;";

    cls.skills.forEach((sk, i) => {
      const unlocked = s.level >= cls.unlockLevels[i];
      const col      = unlocked ? "#1e90ff" : "#1e3060";
      const bgCol    = unlocked ? "#0a1f3a" : "#050e1a";

      const node = document.createElement("div");
      node.style.cssText = `flex:1;padding:8px 4px;text-align:center;border:1px solid ${col};background:${bgCol};`;
      node.innerHTML = `
        <div style="font-size:0.62rem;color:${unlocked ? "#a0cfff" : "#3a5080"};margin-bottom:2px;">[${i+1}] ${sk.name}</div>
        <div style="font-size:0.52rem;color:${unlocked ? "#4ade80" : "#1e3050"};">LV ${cls.unlockLevels[i]}</div>
        ${unlocked ? '<div style="font-size:0.48rem;color:#4ade80;margin-top:1px;">UNLOCKED</div>' : '<div style="font-size:0.48rem;color:#1e3050;margin-top:1px;">LOCKED</div>'}
      `;
      treeRow.appendChild(node);

      if (i < 3) {
        const arr = document.createElement("div");
        arr.style.cssText = `font-size:0.8rem;color:${s.level >= cls.unlockLevels[i + 1] ? "#1e90ff" : "#1e3060"};flex-shrink:0;`;
        arr.textContent = "→";
        treeRow.appendChild(arr);
      }
    });
    treeEl.appendChild(treeRow);

    if (cls.route) {
      const routeEl = document.createElement("div");
      routeEl.style.cssText = "font-size:0.58rem;color:#2a6a40;font-style:italic;margin-top:4px;margin-bottom:2px;";
      routeEl.textContent = "Route: " + cls.route;
      treeEl.appendChild(routeEl);
    }

    // ── Skill Details ──
    detailEl.innerHTML = "";
    const detailTitle = document.createElement("div");
    detailTitle.style.cssText = "font-size:0.63rem;color:#1e90ff;margin-bottom:8px;letter-spacing:1px;";
    detailTitle.textContent = "SKILL REFERENCE";
    detailEl.appendChild(detailTitle);

    const EFFECT_LABELS = {
      melee_arc:"Instant — Melee Arc", self_buff:"Instant — Self Buff",
      dash_line:"Ground Target — Dash", aoe_circle:"Ground Target — AoE",
      projectile:"Ground Target — Projectile", barrier:"Ground Target — Barrier",
      chain:"Ground Target — Chain", aoe_big:"Ground Target — Large AoE",
      summon:"Ground Target — Summon", aoe_heal:"Instant — Area Heal",
      utility:"Instant — Utility", turret:"Ground Target — Deploy",
      trap:"Ground Target — Trap", lifesteal:"Ground Target — Lifesteal",
      debuff:"Ground Target — Debuff",
    };

    cls.skills.forEach((sk, i) => {
      const unlocked = s.level >= cls.unlockLevels[i];
      const card = document.createElement("div");
      card.style.cssText = `padding:10px;margin-bottom:8px;border:1px solid ${unlocked ? "#1a3060" : "#0e1828"};background:${unlocked ? "#060f1e" : "#040810"};opacity:${unlocked ? 1 : 0.55};`;

      const dmgText = sk.dmgMult > 0  ? (sk.dmgMult * 100).toFixed(0) + "% ATK damage"
                    : sk.dmgMult < 0  ? "Heals " + (-sk.dmgMult * 100).toFixed(0) + "% ATK"
                    : "No damage";
      const needsTarget = NEEDS_TARGETING.has(sk.effect);
      const howToUse = needsTarget
        ? "Press [" + (i+1) + "] → move ring to target → LMB to confirm"
        : "Press [" + (i+1) + "] to activate instantly";

      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:4px;">
          <span style="color:${unlocked ? "#1e90ff" : "#3a5080"};font-size:0.68rem;">[${i+1}] ${sk.name}</span>
          <span style="font-size:0.54rem;color:${unlocked ? "#4ade80" : "#1e3030"};">${unlocked ? "UNLOCKED" : "Unlocks LV " + cls.unlockLevels[i]}</span>
        </div>
        <div style="font-size:0.6rem;color:#8090c0;margin-bottom:5px;">${sk.desc}</div>
        <div style="display:flex;flex-wrap:wrap;gap:10px;font-size:0.56rem;margin-bottom:4px;">
          <span style="color:#ff8888;">DMG: ${dmgText}</span>
          <span style="color:#4a9aff;">MP: ${sk.mp}</span>
          <span style="color:#ffd700;">CD: ${sk.cd}s</span>
          <span style="color:#aaaaaa;">Range: ${sk.range > 0 ? sk.range + "u" : "Self"}</span>
          <span style="color:#cc88ff;">${EFFECT_LABELS[sk.effect] || sk.effect}</span>
        </div>
        <div style="font-size:0.53rem;color:#2a5060;">${howToUse}</div>
      `;
      detailEl.appendChild(card);
    });
  }

  function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : ""; }

  // ---- Pause Menu ----
  function showPauseMenu() {
    const panel = document.getElementById("pause-panel");
    if (!panel) return;
    // Playtime header
    const pt = document.getElementById("pause-playtime");
    if (pt && typeof SaveSystem !== "undefined") {
      pt.textContent = "Playtime: " + SaveSystem.formatPlaytime(SaveSystem.getPlaytimeMs());
    }
    panel.classList.remove("hidden");
    if (typeof Input !== "undefined") Input.releaseLock();
    // Wire buttons (idempotent)
    const resume = document.getElementById("pause-resume");
    const saveBt = document.getElementById("pause-save");
    const loadBt = document.getElementById("pause-load");
    const prestigeBt = document.getElementById("pause-prestige");
    const titleBt = document.getElementById("pause-title");
    if (resume) resume.onclick = () => { panel.classList.add("hidden"); if (typeof Input !== "undefined") Input.requestLock(); };
    if (saveBt) saveBt.onclick = () => showSavePanel("save");
    if (loadBt) loadBt.onclick = () => showSavePanel("load");
    if (prestigeBt) {
      const s = Player.getState();
      prestigeBt.style.display = (s.level >= 100) ? "block" : "none";
      prestigeBt.onclick = () => showPrestigePanel();
    }
    if (titleBt) titleBt.onclick = () => {
      if (confirm("Return to title? Unsaved progress will be lost.")) location.reload();
    };
  }
  function hidePauseMenu() {
    const panel = document.getElementById("pause-panel");
    if (panel) panel.classList.add("hidden");
  }
  function isPauseOpen() {
    const panel = document.getElementById("pause-panel");
    return panel && !panel.classList.contains("hidden");
  }

  // ---- Save/Load Slot Picker ----
  function showSavePanel(mode) {
    const panel = document.getElementById("save-panel");
    const list  = document.getElementById("save-slot-list");
    const title = document.getElementById("save-panel-title");
    if (!panel || !list || typeof SaveSystem === "undefined") return;
    title.textContent = mode === "save" ? "[ SAVE GAME ]" : "[ LOAD GAME ]";
    list.innerHTML = "";
    const slots = SaveSystem.listSlots();
    for (const s of slots) {
      const row = document.createElement("div");
      row.style.cssText = "border:1px solid #1e3060;padding:8px 10px;display:flex;align-items:center;justify-content:space-between;gap:10px;background:rgba(10,18,40,0.6);";
      const label = s.slot === "auto" ? "⚙ Auto" : ("▸ Slot " + (s.slot + 1));
      const info  = document.createElement("div");
      info.style.cssText = "flex:1;font-size:0.66rem;line-height:1.5;";
      if (s.meta) {
        const cls = s.meta.classId && typeof MAGIC_CLASSES !== "undefined" && MAGIC_CLASSES[s.meta.classId]
          ? MAGIC_CLASSES[s.meta.classId].name : (s.meta.classId || "—");
        const when = s.meta.savedAt ? new Date(s.meta.savedAt).toLocaleString() : "";
        const pt = s.meta.playtime ? SaveSystem.formatPlaytime(s.meta.playtime) : "";
        info.innerHTML =
          "<div style='color:#ffd700;font-weight:bold;'>" + label + " — " + s.meta.name + "</div>" +
          "<div style='color:#8fa8d8;'>" + cls + " · LV " + s.meta.level + " · " + s.meta.gold + "g · " + s.meta.location + "</div>" +
          "<div style='color:#5a7098;font-size:0.58rem;'>" + when + (pt ? " · " + pt + " played" : "") + "</div>";
      } else {
        info.innerHTML =
          "<div style='color:#5a7098;font-weight:bold;'>" + label + "</div>" +
          "<div style='color:#3a4a70;'>— Empty —</div>";
      }
      row.appendChild(info);
      const actions = document.createElement("div");
      actions.style.cssText = "display:flex;flex-direction:column;gap:4px;";
      if (mode === "save" && s.slot !== "auto") {
        const b = document.createElement("button");
        b.className = "panel-btn gold-btn";
        b.style.cssText = "padding:4px 12px;font-size:0.65rem;";
        b.textContent = s.meta ? "Overwrite" : "Save";
        b.onclick = () => {
          if (s.meta && !confirm("Overwrite " + s.meta.name + " (LV " + s.meta.level + ")?")) return;
          SaveSystem.saveToSlot(s.slot, false);
          showSavePanel(mode); // refresh
        };
        actions.appendChild(b);
      }
      if (mode === "load" && s.meta) {
        const b = document.createElement("button");
        b.className = "panel-btn";
        b.style.cssText = "padding:4px 12px;font-size:0.65rem;";
        b.textContent = "Load";
        b.onclick = () => {
          if (SaveSystem.loadFromSlot(s.slot)) {
            panel.classList.add("hidden");
            hidePauseMenu();
            if (typeof Input !== "undefined") Input.requestLock();
          }
        };
        actions.appendChild(b);
      }
      if (s.meta && s.slot !== "auto") {
        const d = document.createElement("button");
        d.className = "panel-btn";
        d.style.cssText = "padding:3px 10px;font-size:0.6rem;color:#ff8888;";
        d.textContent = "Delete";
        d.onclick = () => {
          if (confirm("Delete this save?")) {
            SaveSystem.deleteSlot(s.slot);
            showSavePanel(mode);
          }
        };
        actions.appendChild(d);
      }
      row.appendChild(actions);
      list.appendChild(row);
    }
    panel.classList.remove("hidden");
  }

  // ---- Prestige Panel ----
  function showPrestigePanel() {
    const panel = document.getElementById("prestige-panel");
    const s = Player.getState();
    if (!panel || typeof PrestigeSystem === "undefined") return;

    const prestigeLvl = s.prestigeLevel || 0;
    const canAscend = s.level >= 100;
    document.getElementById("prestige-tier").textContent = PrestigeSystem.getPrestigeName(prestigeLvl);
    document.getElementById("prestige-dmg").textContent = PrestigeSystem.getPrestigeMultiplier(prestigeLvl).toFixed(2) + "×";

    const shopDiv = document.getElementById("prestige-shop");
    shopDiv.innerHTML = "<h4 style='color:#ffd700;margin:10px 0;'>✨ Prestige Shop</h4>";
    const items = PrestigeSystem.getPrestigeShopItems();
    for (const item of items) {
      const canBuy = prestigeLvl >= item.cost;
      const row = document.createElement("div");
      row.style.cssText = "border:1px solid " + (canBuy ? "#4fc3f7" : "#3a4a70") + ";padding:8px;margin:4px 0;background:rgba(10,18,40,0.6);border-radius:3px;";
      row.innerHTML =
        "<div style='color:" + (canBuy ? "#ffd700" : "#5a7098") + ";font-weight:bold;'>" + item.name + "</div>" +
        "<div style='font-size:0.7rem;color:#8fa8d8;margin:4px 0;'>" + item.desc + "</div>" +
        "<div style='color:" + (canBuy ? "#82ff3f" : "#5a7098") + ";font-size:0.75rem;'>Cost: Prestige " + item.cost + " " + (canBuy ? "✓" : "✗") + "</div>";
      shopDiv.appendChild(row);
    }

    const ascendBtn = document.getElementById("ascend-btn");
    if (ascendBtn) {
      ascendBtn.disabled = !canAscend;
      ascendBtn.style.opacity = canAscend ? "1" : "0.5";
      ascendBtn.style.cursor = canAscend ? "pointer" : "not-allowed";
      ascendBtn.onclick = () => {
        if (!canAscend) {
          addLog("[System] You must reach level 100 to ascend.", "error");
          return;
        }
        if (!confirm("Ascend to the next prestige tier? Your level will reset to 1, but stats will be permanently boosted.")) return;
        const result = PrestigeSystem.performAscension(s);
        if (result.success) {
          addLog("[System] " + result.message, "gold");
          addLog("[System] Prestige " + result.prestigeLevel + ": Damage ×" + PrestigeSystem.getPrestigeMultiplier(result.prestigeLevel).toFixed(2), "gold");
          Effects.screenFlash("#ffd700", 0.8, 0.5);
          Effects.showEventText("ASCENDED!", "#ffd700");
          if (typeof SFX !== "undefined") SFX.play("levelup");
          panel.classList.add("hidden");
          if (typeof SaveSystem !== "undefined") SaveSystem.save(true);
        } else {
          addLog("[System] " + result.message, "error");
        }
      };
    }

    // Wire close button
    const closeBtn = document.getElementById("prestige-close");
    if (closeBtn) {
      closeBtn.onclick = () => {
        panel.classList.add("hidden");
        if (typeof Input !== "undefined") Input.requestLock();
      };
    }

    panel.classList.remove("hidden");
    if (typeof Input !== "undefined") Input.releaseLock();
  }

  function hidePrestigePanel() {
    const panel = document.getElementById("prestige-panel");
    if (panel) panel.classList.add("hidden");
  }

  return {
    addLog, updateHUD, refreshInventory,
    refreshAlchemy, refreshEnchant,
    showLootPanel, showNPCDialog, showShop,
    setupSkillBar, updateSkillCooldowns,
    showInteractPrompt, hideInteractPrompt,
    buildClassSelect, openItemSelect,
    refreshSkillsPanel, refreshCharPanel,
    togglePanel,
    hideTooltip,
    showPauseMenu, hidePauseMenu, isPauseOpen, showSavePanel,
    showPrestigePanel, hidePrestigePanel,
    RARITY_COLOR,
  };
})();
