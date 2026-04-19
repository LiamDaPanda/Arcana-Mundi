// ============================================================
// quests.js -- quest tracking, progress, rewards
// ============================================================

const QuestManager = (() => {
  const activeSet    = new Set(); // quest ids currently active
  const completedSet = new Set(); // quest ids finished

  function getQuest(id) { return QUESTS.find(q => q.id === id) || null; }

  function canAccept(q) {
    if (!q) return false;
    if (q.status === "done") return false;
    if (activeSet.has(q.id)) return false; // already active
    if (q.prereq && !completedSet.has(q.prereq)) return false;
    if (q.minLevel && Player.getState().level < q.minLevel) return false;
    return true;
  }

  function accept(questId) {
    const q = getQuest(questId);
    if (!q || !canAccept(q)) return false;
    // Reset progress
    q.objectives.forEach(o => { o.current = 0; });
    q.status = "active";
    activeSet.add(questId);
    UI.addLog("[Quest] Accepted: " + q.title, "gold");
    Effects.showEventText("[QUEST ACCEPTED]", "#ffd700");
    _refreshQuestPanel();
    return true;
  }

  // Called when a monster dies
  function onKill(typeKey) {
    // Story beats hook — first blood, boss kills
    if (typeof StoryManager !== "undefined") StoryManager.onKill(typeKey);
    for (const id of activeSet) {
      const q = getQuest(id);
      if (!q) continue;
      let changed = false;
      for (const obj of q.objectives) {
        if (obj.type === "kill" && obj.target === typeKey && obj.current < obj.needed) {
          obj.current++;
          UI.addLog("[Quest] " + q.title + " \u2014 " + obj.label + ": " + obj.current + "/" + obj.needed);
          changed = true;
        }
      }
      if (changed) _checkCompletion(q);
    }
    _refreshQuestPanel();
  }

  // Called when an item is added to inventory
  function onCollect(itemId) {
    for (const id of activeSet) {
      const q = getQuest(id);
      if (!q) continue;
      let changed = false;
      for (const obj of q.objectives) {
        if (obj.type === "collect" && obj.target === itemId) {
          const have = Inventory.countItem(itemId);
          const prev = obj.current;
          obj.current = Math.min(obj.needed, have);
          if (obj.current !== prev) changed = true;
        }
      }
      if (changed) _checkCompletion(q);
    }
    _refreshQuestPanel();
  }

  function _checkCompletion(q) {
    const allDone = q.objectives.every(o => o.current >= o.needed);
    if (!allDone) return;
    q.status = "done";
    activeSet.delete(q.id);
    completedSet.add(q.id);
    // Rewards
    Player.gainXP(q.rewards.xp);
    Player.getState().gold += q.rewards.gold;
    if (q.rewards.items) {
      for (const ri of q.rewards.items) Inventory.addItem(ri.id, ri.qty);
    }
    Effects.showEventText("[QUEST COMPLETE]", "#ffd700");
    setTimeout(() => Effects.showEventText(q.title, "#ffd700"), 900);
    UI.addLog("[Quest] COMPLETE: " + q.title + " | +" + q.rewards.xp + " XP, +" + q.rewards.gold + "G", "gold");
    _refreshQuestPanel();
  }

  function getQuestsForNPC(npcId) {
    return QUESTS.filter(q => q.giver === npcId);
  }

  // ---- Storyline guidance based on player progress ----
  function _getStoryGuidance() {
    const s = Player.getState();
    const lv = s.level || 1;

    if (completedSet.has("q_bone_drake")) {
      return { text: "You have slain the Bone Dragon. The System bows to your will. Explore freely — you are the Sovereign of Arcana Mundi.", color: "#ffd700" };
    }
    if (completedSet.has("q_fallen_king")) {
      return { text: "The Skeleton King has fallen, but a deeper horror stirs. Travel EAST to the Volcanic Badlands and face the Bone Dragon at the road's end.", color: "#e57373" };
    }
    if (lv >= 10 && activeSet.has("q_fallen_king")) {
      return { text: "The Skeleton King awaits at the far NORTH end of the Frost Tundra. Prepare well — he is no ordinary foe.", color: "#e57373" };
    }
    if (lv >= 10) {
      return { text: "You are strong enough to face the Fallen King. Speak with Aldric in the castle to accept the quest, then follow the NORTH road.", color: "#ff9800" };
    }
    if (lv >= 6) {
      return { text: "Explore the EAST road toward the ruins and the WEST road into the wolfwood. Grow stronger for what lies ahead in the tundra.", color: "#1e90ff" };
    }
    if (lv >= 3) {
      return { text: "Return to the castle and speak with the mentors. The SOUTH road has more to offer — push toward the Stone Circle.", color: "#ffd700" };
    }
    if (completedSet.has("q_first_blood")) {
      return { text: "Well done, Candidate. Continue south along the road. Kill slimes and imps to grow stronger. Reach LV 3 to unlock new paths.", color: "#4fc3f7" };
    }
    return { text: "Head SOUTH from the castle gate. The Verdant Fields await. Talk to Captain Roth at the gate for directions.", color: "#4fc3f7" };
  }

  function _refreshQuestPanel() {
    const el = document.getElementById("quest-list");
    if (!el) return;
    el.innerHTML = "";

    // ---- Storyline guidance banner ----
    const guide = _getStoryGuidance();
    const guideBanner = document.createElement("div");
    guideBanner.style.cssText = "padding:8px 10px;margin-bottom:8px;border:1px solid " + guide.color + "44;border-left:3px solid " + guide.color + ";background:linear-gradient(90deg," + guide.color + "0d,rgba(10,16,32,0));";
    const guideLabel = document.createElement("div");
    guideLabel.style.cssText = "font-size:0.58rem;color:" + guide.color + ";letter-spacing:0.12em;margin-bottom:4px;";
    guideLabel.textContent = "[ STORYLINE ]";
    guideBanner.appendChild(guideLabel);
    const guideText = document.createElement("div");
    guideText.style.cssText = "font-size:0.62rem;color:#c0d0e8;line-height:1.4;";
    guideText.textContent = guide.text;
    guideBanner.appendChild(guideText);
    el.appendChild(guideBanner);

    const active = QUESTS.filter(q => activeSet.has(q.id));
    const done   = QUESTS.filter(q => completedSet.has(q.id));
    const avail  = QUESTS.filter(q => !activeSet.has(q.id) && !completedSet.has(q.id));

    // ---- Current quest (first active main quest, or first active) ----
    const currentMain = active.find(q => q.main) || active[0];
    if (currentMain) {
      const header = document.createElement("div");
      header.className = "quest-section-header";
      header.style.color = "#ffd700";
      header.textContent = "[ CURRENT QUEST ]";
      el.appendChild(header);
      _renderQuestCard(el, currentMain, true, true);
    }

    // ---- Other active quests ----
    const otherActive = active.filter(q => q !== currentMain);
    if (otherActive.length > 0) {
      const header = document.createElement("div");
      header.className = "quest-section-header";
      header.style.color = "#1e90ff";
      header.textContent = "[ ACTIVE ] (" + otherActive.length + ")";
      el.appendChild(header);
      for (const q of otherActive) _renderQuestCard(el, q, true, false);
    }

    // ---- Available ----
    if (avail.length > 0) {
      const header = document.createElement("div");
      header.className = "quest-section-header";
      header.style.color = "#5070a0";
      header.textContent = "[ AVAILABLE ] (" + avail.length + ")";
      el.appendChild(header);
      for (const q of avail) _renderQuestCard(el, q, false, false);
    }

    // ---- Completed ----
    if (done.length > 0) {
      const header = document.createElement("div");
      header.className = "quest-section-header";
      header.style.color = "#4ade80";
      header.textContent = "[ COMPLETED ] (" + done.length + ")";
      el.appendChild(header);
      for (const q of done) _renderQuestCard(el, q, false, false);
    }

    if (active.length === 0 && avail.length === 0 && done.length === 0) {
      const empty = document.createElement("div");
      empty.style.cssText = "color:#3a5080;font-size:0.65rem;padding:12px;text-align:center;";
      empty.textContent = "Talk to NPCs in the castle or along the roads to receive quests.";
      el.appendChild(empty);
    }
  }

  function _renderQuestCard(parent, q, showProgress, highlight) {
    const card = document.createElement("div");
    card.className = "quest-card" + (completedSet.has(q.id) ? " quest-done" : "");
    if (highlight) {
      card.style.borderLeft = "3px solid #ffd700";
      card.style.background = "linear-gradient(90deg, rgba(255,215,0,0.10), rgba(10,16,32,0))";
    } else if (q.main) {
      card.style.borderLeft = "3px solid #ffd70066";
      card.style.background = "linear-gradient(90deg, rgba(255,215,0,0.04), rgba(10,16,32,0))";
    }
    const titleEl = document.createElement("div");
    titleEl.className = "quest-title";
    if (q.main) {
      const tag = document.createElement("span");
      tag.textContent = "[MAIN] ";
      tag.style.color = "#ffd700";
      tag.style.letterSpacing = "0.1em";
      titleEl.appendChild(tag);
      titleEl.appendChild(document.createTextNode(q.title));
    } else {
      titleEl.textContent = q.title;
    }
    card.appendChild(titleEl);
    const descEl = document.createElement("div");
    descEl.className = "quest-desc";
    descEl.textContent = q.desc;
    card.appendChild(descEl);
    if (showProgress) {
      for (const obj of q.objectives) {
        const bar = document.createElement("div");
        bar.className = "quest-obj";
        const pct = Math.min(100, (obj.current / obj.needed) * 100);
        bar.innerHTML = "<span>" + obj.label + "</span><div class='quest-obj-bar'><div class='quest-obj-fill' style='width:" + pct + "%'></div></div><span>" + obj.current + "/" + obj.needed + "</span>";
        card.appendChild(bar);
      }
      const rewEl = document.createElement("div");
      rewEl.className = "quest-reward";
      rewEl.textContent = "Reward: " + q.rewards.xp + " XP, " + q.rewards.gold + "G"
        + (q.rewards.items ? " + " + q.rewards.items.map(i => ITEMS[i.id]?.name || i.id).join(", ") : "");
      card.appendChild(rewEl);
    }
    parent.appendChild(card);
  }

  function refreshPanel() { _refreshQuestPanel(); }

  return { accept, onKill, onCollect, canAccept, getQuestsForNPC, refreshPanel, activeSet, completedSet };
})();
