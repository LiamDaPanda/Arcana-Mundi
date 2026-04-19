// ============================================================
// story.js -- main storyline, manhwa-style System notifications
// ============================================================

const StoryManager = (() => {
  const flags     = new Set();
  const queue     = [];
  let   showing   = false;
  let   totalKills = 0;

  // ---- Story beat definitions ----
  // Each beat: title, lines (strings), color, optional reward { statPoints, gold, xp }
  const STORY = {
    game_start: {
      title: "[ SYSTEM NOTIFICATION ]",
      lines: [
        "Three centuries ago, the Veil between worlds tore open.",
        "Mana flooded into our realm — and with it, the monsters.",
        "Heroes were summoned by an entity calling itself the System.",
        "They sealed the rift. Then, one by one, they vanished.",
        "Now the seal is failing. The Veil weeps mana once again.",
        "You have been Marked, Candidate. The System has chosen you.",
        "Reach the kingdom of Valemar. Find the truth the heroes hid.",
        "And pray you are stronger than the thing waiting beneath it.",
      ],
      color: "#4fc3f7",
      reward: { statPoints: 3 },
    },
    first_blood: {
      title: "[ AWAKENING ]",
      lines: [
        "Your first kill has been registered.",
        "A thread of mana flows back into your soul.",
        "The Mark on your hand burns — the System acknowledges you.",
        "You feel the lattice of stats settling into your bones.",
        "From here on, every kill makes you a little less mortal.",
      ],
      color: "#4fc3f7",
      reward: { statPoints: 2 },
    },
    level_3: {
      title: "[ MAIN QUEST: THE GATES OF VALEMAR ]",
      lines: [
        "Your resonance has reached the watchtowers.",
        "The mentors of Valemar have been waiting for a Candidate.",
        "It has been forty years since the last one walked through their gates.",
        "Speak with them. They guard knowledge the kingdom does not.",
        "And they suspect what lies sleeping beneath the throne room.",
      ],
      color: "#ffd700",
      reward: { statPoints: 2 },
    },
    level_5: {
      title: "[ HIDDEN POTENTIAL UNLOCKED ]",
      lines: [
        "Your soul has crossed the Affinity threshold.",
        "Most Candidates die before reaching this point.",
        "The System reveals what it kept hidden:",
        "A reservoir of dormant potential, granted only to those who survive.",
        "+5 Stat Points have been added to your allocation.",
        "Use them wisely. The road ahead is steeper still.",
      ],
      color: "#4fc3f7",
      reward: { statPoints: 5 },
    },
    level_10: {
      title: "[ MAIN QUEST: THE FALLEN KING ]",
      lines: [
        "A scout has returned from the eastern crypts.",
        "The wards on the old royal tomb have shattered.",
        "Three centuries ago, King Aldric the Bound died sealing the Veil.",
        "He was buried with the secret of the heroes' disappearance.",
        "Now something wears his crown again — and it remembers.",
        "If the Skeleton King reaches Valemar, the seal fails completely.",
        "Only a Candidate can put a king back in his grave.",
      ],
      color: "#e57373",
      reward: { statPoints: 2 },
    },
    king_slain: {
      title: "[ THE CROWN FALLS ]",
      lines: [
        "The Skeleton King is no more.",
        "As his bones collapsed, his last words echoed in your mind:",
        "\"You think... you killed me? I was the lock... not the prisoner.\"",
        "Beneath the crypt, something vast inhales for the first time in three hundred years.",
        "The original heroes did not vanish. They were devoured.",
        "And now the thing that ate them is awake — and hungry for a Candidate.",
      ],
      color: "#9c27b0",
      reward: { statPoints: 5 },
    },
    level_15: {
      title: "[ FINAL TRIAL UNLOCKED ]",
      lines: [
        "You stand where no mortal has stood in three centuries.",
        "The Bone Dragon is not a beast. It is the Veil's hunger given form.",
        "Every hero it consumed lives on as a name carved into its spine.",
        "If you fall, your name joins theirs.",
        "If you win — the System itself may have no answer for what comes next.",
        "The mentors of Valemar wish you peace. They do not expect to see you again.",
      ],
      color: "#e57373",
      reward: { statPoints: 5 },
    },
    dragon_slain: {
      title: "[ ASCENSION ]",
      lines: [
        "The Bone Dragon is dead.",
        "Its spine cracks open, releasing three centuries of stolen souls.",
        "They bow to you as they pass — heroes finally at rest.",
        "The System trembles. A Candidate was never meant to win.",
        "[ NEW PROTOCOL DETECTED: SOVEREIGN ]",
        "The Veil is yours to mend, or to tear wider.",
        "What will you choose, Hunter of Arcana Mundi?",
      ],
      color: "#ffd700",
      reward: { statPoints: 10 },
    },

    // ---- Biome entry story beats ----
    enter_ruins: {
      title: "[ BIOME DISCOVERED: ANCIENT RUINS ]",
      lines: [
        "The grass gives way to cracked stone.",
        "These walls once housed the Academy of the Veil — where the original heroes trained.",
        "The System notes: 84% of Candidates perish before reaching this point.",
        "The archives are lost. But the dead still guard what's left.",
        "Tread carefully. The bones here remember their oath.",
      ],
      color: "#607d8b",
      reward: { statPoints: 1 },
    },
    enter_wolfwood: {
      title: "[ BIOME DISCOVERED: THE WOLFWOOD ]",
      lines: [
        "The canopy closes overhead. What little light remains turns green.",
        "Three centuries ago, the hero Fenris bound his soul to these wolves.",
        "He thought it would make him immortal. He was half right.",
        "The wolves still carry fragments of his consciousness.",
        "They don't just hunt. They remember.",
      ],
      color: "#0a4a0a",
      reward: { statPoints: 1 },
    },
    enter_marsh: {
      title: "[ BIOME DISCOVERED: SHADOW MARSH ]",
      lines: [
        "The air turns thick. Purple light bleeds from the pools.",
        "The wraiths here are not monsters — they are echoes.",
        "Each one was once a Candidate who wandered too deep.",
        "The marsh does not kill. It erases. First your direction, then your name.",
        "WARNING: Toxic atmosphere detected. You will take poison damage.",
      ],
      color: "#6600aa",
      reward: { statPoints: 1 },
    },
    enter_tundra: {
      title: "[ BIOME DISCOVERED: FROST TUNDRA ]",
      lines: [
        "The temperature plummets. Your breath crystallizes.",
        "The hero Irina once sealed a rift fragment here with her own body.",
        "The ice formed around her sacrifice — and never melted.",
        "Every golem in this wasteland carries a shard of that seal.",
        "WARNING: Extreme cold detected. Movement speed reduced.",
      ],
      color: "#88ccff",
      reward: { statPoints: 1 },
    },
    enter_badlands: {
      title: "[ BIOME DISCOVERED: VOLCANIC BADLANDS ]",
      lines: [
        "The ground cracks. Heat shimmers warp your vision.",
        "The Veil is thinnest here. Mana bleeds raw from the earth.",
        "The lava elementals are not creatures — they are immune responses.",
        "The world itself is trying to cauterize the wound.",
        "WARNING: Volcanic heat detected. You will take burn damage.",
      ],
      color: "#ff4400",
      reward: { statPoints: 1 },
    },
    enter_arena: {
      title: "[ THE WARDEN'S DOMAIN ]",
      lines: [
        "The pillars rise like ribs of a dead god.",
        "The Warden was the last hero. The one who stayed behind.",
        "When the others were devoured, he chose to guard the seal — forever.",
        "Three hundred years of solitude drove him to madness.",
        "He no longer remembers why he fights. But his body remembers the oath.",
        "This is not a dungeon. This is a mercy killing.",
      ],
      color: "#880044",
      reward: { statPoints: 2 },
    },
    warden_slain: {
      title: "[ THE LAST HERO RESTS ]",
      lines: [
        "The Warden crumbles. His armor dissolves into mana.",
        "For one instant, you see the man beneath — young, frightened, faithful.",
        "\"Thank you,\" he whispers. \"I forgot... I forgot my own name.\"",
        "The seal he guarded pulses once, then stabilizes.",
        "A weapon materializes — forged from three centuries of condensed duty.",
        "The System registers: [ WARDEN PROTOCOL FULFILLED ]",
        "The road ends here. But the Veil's wounds run deeper still.",
      ],
      color: "#ffd700",
      reward: { statPoints: 5 },
    },
  };

  // ---- Notification rendering ----
  function _applyReward(beat) {
    if (!beat.reward) return;
    const s = Player.getState();
    if (beat.reward.statPoints) {
      s.statPoints = (s.statPoints || 0) + beat.reward.statPoints;
      UI.addLog("[System] +" + beat.reward.statPoints + " stat points granted.", "gold");
    }
    if (beat.reward.gold) s.gold += beat.reward.gold;
    if (beat.reward.xp)   Player.gainXP(beat.reward.xp);
  }

  function _processQueue() {
    if (showing || queue.length === 0) return;
    showing = true;
    const beat = queue.shift();
    _showNotification(beat, () => {
      showing = false;
      setTimeout(_processQueue, 300);
    });
  }

  function _showNotification(beat, onDone) {
    const el = document.getElementById("system-notification");
    if (!el) { _applyReward(beat); onDone(); return; }

    el.style.display      = "block";
    el.style.borderColor  = beat.color;
    el.style.boxShadow    = "0 0 50px " + beat.color + ", inset 0 0 24px " + beat.color + "44";

    const titleEl = el.querySelector(".sysnotif-title");
    const bodyEl  = el.querySelector(".sysnotif-body");
    const footerEl = el.querySelector(".sysnotif-footer");
    titleEl.textContent    = beat.title;
    titleEl.style.color    = beat.color;
    titleEl.style.textShadow = "0 0 12px " + beat.color;
    bodyEl.innerHTML = "";
    if (footerEl) {
      footerEl.style.color = beat.color;
      footerEl.textContent = "— [Space] skip · [Enter/Click] dismiss · [Esc] skip all —";
    }

    // Slide-in animation
    el.style.transform = "translate(-50%, -50%) scale(0.82)";
    el.style.opacity   = "0";
    requestAnimationFrame(() => {
      el.style.transition = "transform 0.4s cubic-bezier(.16,1,.3,1), opacity 0.25s";
      el.style.transform  = "translate(-50%, -50%) scale(1)";
      el.style.opacity    = "1";
    });

    // Type-out each line. Skip behavior:
    //   Press 1 (any key / click): fast-forward current typewriter to reveal all lines
    //   Press 2 (any key / click): dismiss notification
    //   Esc: instantly dismiss (always)
    let lineIdx = 0;
    let done = false;
    let activeInterval = null;
    let allRevealed = false;
    let dismissTimeout = null;

    function revealAll() {
      if (allRevealed) return;
      allRevealed = true;
      if (activeInterval) { clearInterval(activeInterval); activeInterval = null; }
      bodyEl.innerHTML = "";
      for (const l of beat.lines) {
        const le = document.createElement("div");
        le.className = "sysnotif-line";
        le.textContent = l;
        bodyEl.appendChild(le);
      }
      lineIdx = beat.lines.length;
      if (footerEl) footerEl.textContent = "— press any key / click to continue —";
      if (dismissTimeout) { clearTimeout(dismissTimeout); }
      dismissTimeout = setTimeout(dismiss, 8000);
    }

    function dismiss() {
      if (done) return;
      done = true;
      if (activeInterval) { clearInterval(activeInterval); activeInterval = null; }
      if (dismissTimeout) { clearTimeout(dismissTimeout); dismissTimeout = null; }
      _applyReward(beat);
      window.removeEventListener("keydown",   keyHandler, true);
      window.removeEventListener("mousedown", mouseHandler, true);
      el.style.transition = "transform 0.3s, opacity 0.3s";
      el.style.opacity    = "0";
      el.style.transform  = "translate(-50%, -50%) scale(0.92)";
      setTimeout(() => {
        el.style.display = "none";
        onDone();
      }, 300);
    }

    function handleInput() {
      if (done) return;
      if (!allRevealed) revealAll();
      else              dismiss();
    }
    function keyHandler(e) {
      if (e.code === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); dismiss(); return; }
      if (e.code === "Space" || e.code === "Enter" || e.code === "KeyE" || e.code === "KeyF") {
        e.preventDefault(); e.stopImmediatePropagation();
        handleInput();
      }
    }
    function mouseHandler(e) { e.stopImmediatePropagation(); handleInput(); }
    window.addEventListener("keydown",   keyHandler, true);
    window.addEventListener("mousedown", mouseHandler, true);

    function nextLine() {
      if (allRevealed || done) return;
      if (lineIdx >= beat.lines.length) {
        allRevealed = true;
        if (footerEl) footerEl.textContent = "— press any key / click to continue —";
        dismissTimeout = setTimeout(dismiss, 6500);
        return;
      }
      const line = beat.lines[lineIdx++];
      const lineEl = document.createElement("div");
      lineEl.className = "sysnotif-line";
      bodyEl.appendChild(lineEl);
      let ci = 0;
      activeInterval = setInterval(() => {
        if (ci < line.length) {
          lineEl.textContent += line[ci++];
        } else {
          clearInterval(activeInterval); activeInterval = null;
          setTimeout(nextLine, 420);
        }
      }, 22);
    }
    nextLine();
  }

  // ---- Public trigger ----
  function trigger(key) {
    if (flags.has(key)) return;
    const beat = STORY[key];
    if (!beat) return;
    flags.add(key);
    queue.push(beat);
    _processQueue();
  }

  // ---- Event hooks ----
  function onGameStart() { trigger("game_start"); }

  function onKill(typeKey) {
    totalKills++;
    if (totalKills === 1) trigger("first_blood");
    if (typeKey === "skeleton_king") trigger("king_slain");
    if (typeKey === "bone_dragon")   trigger("dragon_slain");
    if (typeKey === "dungeon_boss")  trigger("warden_slain");
  }

  // ---- Biome entry detection ----
  let _lastBiome = "";
  function checkBiome(pz) {
    let biome = "";
    if (pz < 40)       biome = "fields";
    else if (pz < 90)  biome = "ruins";
    else if (pz < 140) biome = "wolfwood";
    else if (pz < 190) biome = "marsh";
    else if (pz < 240) biome = "tundra";
    else if (pz < 280) biome = "badlands";
    else                biome = "arena";
    if (biome !== _lastBiome) {
      _lastBiome = biome;
      if (biome === "ruins")    trigger("enter_ruins");
      if (biome === "wolfwood") trigger("enter_wolfwood");
      if (biome === "marsh")    trigger("enter_marsh");
      if (biome === "tundra")   trigger("enter_tundra");
      if (biome === "badlands") trigger("enter_badlands");
      if (biome === "arena")    trigger("enter_arena");
    }
  }

  function onLevelUp(level) {
    if (level >= 3)  trigger("level_3");
    if (level >= 5)  trigger("level_5");
    if (level >= 10) trigger("level_10");
    if (level >= 15) trigger("level_15");
  }

  // ---- Save / Load ----
  function getFlags() { return Array.from(flags); }
  function setFlags(arr) {
    flags.clear();
    (arr || []).forEach(f => flags.add(f));
  }
  function getKills()     { return totalKills; }
  function setKills(n)    { totalKills = n || 0; }

  return {
    trigger, onGameStart, onKill, onLevelUp, checkBiome,
    getFlags, setFlags, getKills, setKills,
  };
})();
