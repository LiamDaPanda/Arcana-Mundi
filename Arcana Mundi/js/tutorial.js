// ============================================================
// tutorial.js -- New player onboarding system
// ============================================================

const TutorialSystem = (() => {
  let _active = false;
  let _step = 0;
  const _steps = [
    {
      title: "Welcome, Candidate",
      text: "You have been chosen by the System to investigate the failing seal.",
      action: "Look around with mouse, press any key to continue",
      check: () => true,
    },
    {
      title: "Movement",
      text: "Use WASD to walk. Hold Shift + W to sprint and see further.",
      action: "Walk forward 5 units",
      check: () => {
        const p = typeof Player !== "undefined" ? Player.getPosition() : null;
        return p && p.z > 13;
      },
    },
    {
      title: "Combat",
      text: "Click or press Space to attack. Right-click targets spell abilities (when unlocked).",
      action: "Defeat 3 slimes to unlock a skill",
      check: () => window._tutorialKills >= 3,
    },
    {
      title: "Leveling Up",
      text: "Defeating enemies grants XP. Level up to unlock skills and raise stats.",
      action: "Reach Level 2",
      check: () => {
        const s = typeof Player !== "undefined" ? Player.getState() : null;
        return s && s.level >= 2;
      },
    },
    {
      title: "Inventory & Equipment",
      text: "Press Tab to open inventory. Equip weapons to increase damage and unlock class abilities.",
      action: "Equip a weapon from your inventory",
      check: () => {
        const s = typeof Player !== "undefined" ? Player.getState() : null;
        return s && s.equippedWeapon !== null;
      },
    },
    {
      title: "Character Status",
      text: "Press C to view your stats, HP, MP, buffs, and skill unlock progress.",
      action: "Open the Character Status panel",
      check: () => {
        const p = document.getElementById("char-panel");
        return p && !p.classList.contains("hidden");
      },
    },
    {
      title: "Skills & Cooldowns",
      text: "Press 1-4 to cast unlocked skills. They have cooldowns and MP costs — manage them wisely.",
      action: "Learn 1 skill by reaching the required level",
      check: () => {
        const s = typeof Player !== "undefined" ? Player.getState() : null;
        return s && s.skillCooldowns && s.skillCooldowns.some(cd => cd === 0);
      },
    },
    {
      title: "Dodge & Survival",
      text: "Tap Shift to dodge (short iframe window). Dodge into incoming attacks to survive.",
      action: "Successfully dodge an attack",
      check: () => window._tutorialDodged === true,
    },
    {
      title: "Biomes & Progression",
      text: "Follow the road north through 6 biomes. Each has stronger enemies. Don't rush.",
      action: "Explore at least 2 biomes",
      check: () => {
        const p = typeof Player !== "undefined" ? Player.getPosition() : null;
        return p && p.z > 40;
      },
    },
    {
      title: "End of Tutorial",
      text: "You're ready. The road ahead is yours. Good luck, Candidate.",
      action: "Press any key to begin your adventure",
      check: () => true,
    },
  ];

  function show() {
    if (_active) return;
    _active = true;
    _step = 0;
    window._tutorialKills = 0;
    window._tutorialDodged = false;
    _displayStep();
  }

  function _displayStep() {
    if (_step >= _steps.length) {
      _active = false;
      const el = document.getElementById("tutorial-overlay");
      if (el) el.style.display = "none";
      return;
    }

    const step = _steps[_step];
    let el = document.getElementById("tutorial-overlay");
    if (!el) {
      el = document.createElement("div");
      el.id = "tutorial-overlay";
      el.style.cssText =
        "position:fixed;inset:0;background:rgba(0,0,0,0.5);display:flex;align-items:center;justify-content:center;z-index:8000;pointer-events:auto;";
      document.body.appendChild(el);
    }

    el.innerHTML = `
      <div style="
        background:linear-gradient(180deg,rgba(10,20,40,0.95),rgba(15,30,50,0.95));
        border:2px solid #4fc3f7;
        box-shadow:0 0 60px rgba(79,195,247,0.3);
        border-radius:8px;
        padding:30px 40px;
        max-width:520px;
        font-family:'Share Tech Mono',monospace;
        color:#dff3ff;
        text-align:center;
      ">
        <div style="font-size:1.4rem;font-weight:bold;color:#4fc3f7;margin-bottom:12px;letter-spacing:0.12em;">
          [ ${step.title.toUpperCase()} ]
        </div>
        <div style="font-size:0.95rem;line-height:1.7;color:#b8d8ff;margin-bottom:16px;">
          ${step.text}
        </div>
        <div style="font-size:0.75rem;color:#5a7aaa;margin-bottom:20px;font-style:italic;">
          ${step.action}
        </div>
        <button id="tutorial-next" style="
          padding:8px 20px;
          background:#4fc3f7;
          border:1px solid #2a9dd4;
          color:#001a33;
          font-family:'Share Tech Mono',monospace;
          font-weight:bold;
          cursor:pointer;
          border-radius:4px;
          font-size:0.85rem;
        ">CONTINUE</button>
        <div style="font-size:0.65rem;color:#3a5080;margin-top:12px;">
          ${_step + 1} / ${_steps.length}
        </div>
      </div>
    `;

    el.style.display = "flex";
    const btn = document.getElementById("tutorial-next");
    const checkNext = () => {
      if (_steps[_step].check()) {
        _step++;
        _displayStep();
      }
    };
    btn.onclick = checkNext;
    window.addEventListener("keydown", function checker(e) {
      if (e.code === "Escape") {
        _active = false;
        el.style.display = "none";
        window.removeEventListener("keydown", checker);
      } else {
        checkNext();
        window.removeEventListener("keydown", checker);
      }
    }, { once: true });
  }

  function onKill() { if (_active) window._tutorialKills++; }
  function onDodge() { if (_active) window._tutorialDodged = true; }

  return { show, onKill, onDodge };
})();
