// ============================================================
// prestige.js -- prestige/ascension system for endgame
// ============================================================

const PrestigeSystem = (() => {
  // Prestige unlocks exclusive skins and skills
  const PRESTIGE_REWARDS = {
    0: { name: "Novice",         dmgMult: 1.0,   unlocks: [] },
    1: { name: "Ascendant",      dmgMult: 1.2,   unlocks: ["void_step"] },
    2: { name: "Immortal",       dmgMult: 1.44,  unlocks: ["void_strike"] },
    3: { name: "Eternal",        dmgMult: 1.728, unlocks: ["void_aura"] },
    5: { name: "Godslayer",      dmgMult: 2.48,  unlocks: ["void_time"] },
    10: { name: "Transcendent",  dmgMult: 6.19,  unlocks: ["void_realm"] },
  };

  const PRESTIGE_COSMETICS = {
    0: "base",
    1: "ethereal_glow",
    2: "void_aura",
    3: "arcane_glow",
    5: "cosmic_shimmer",
    10: "transcendent_form",
  };

  function canPrestige(playerState) {
    // Must be max level to ascend
    return playerState.level >= 100;
  }

  function getPrestigeMultiplier(prestigeLevel) {
    // Each prestige doubles damage output (roughly)
    return Math.pow(1.2, prestigeLevel);
  }

  function getPrestigeName(prestigeLevel) {
    // Find closest prestige tier name
    const tiers = Object.keys(PRESTIGE_REWARDS).map(Number).sort((a,b) => b-a);
    for (const tier of tiers) {
      if (prestigeLevel >= tier) return PRESTIGE_REWARDS[tier].name;
    }
    return "Novice";
  }

  function getPrestigeBenefits(prestigeLevel) {
    // Get unlocked cosmetics and skills for this prestige
    const cosmetic = PRESTIGE_COSMETICS[prestigeLevel] || PRESTIGE_COSMETICS[0];
    const unlockedSkills = [];

    const tiers = Object.keys(PRESTIGE_REWARDS).map(Number).sort((a,b) => a-b);
    for (const tier of tiers) {
      if (prestigeLevel >= tier) {
        unlockedSkills.push(...PRESTIGE_REWARDS[tier].unlocks);
      }
    }

    return { cosmetic, unlockedSkills };
  }

  function getPrestigeShopItems() {
    // Items only available via prestige (cosmetics)
    return [
      { id: "skin_ethereal",   name: "Ethereal Form",   cost: 1,  desc: "Glowing ethereal silhouette" },
      { id: "skin_void",       name: "Void Form",       cost: 2,  desc: "Cosmic void aura" },
      { id: "skin_arcane",     name: "Arcane Form",     cost: 3,  desc: "Pure arcane power" },
      { id: "skin_cosmic",     name: "Cosmic Form",     cost: 5,  desc: "Shimerring cosmic light" },
      { id: "skin_transcend",  name: "Transcendent",    cost: 10, desc: "Ultimate form" },
      { id: "particle_void",   name: "Void Particles",  cost: 1,  desc: "Dark void trail" },
      { id: "particle_cosmic", name: "Cosmic Particles",cost: 3,  desc: "Shimmering star trail" },
      { id: "trail_arcane",    name: "Arcane Trail",    cost: 2,  desc: "Purple magical aura" },
    ];
  }

  function performAscension(playerState) {
    if (!canPrestige(playerState)) {
      return { success: false, message: "Must reach level 100 to ascend." };
    }

    // Increment prestige, reset level to 1, keep gold/items
    playerState.prestigeLevel = (playerState.prestigeLevel || 0) + 1;
    playerState.level = 1;
    playerState.xp = 0;

    // Keep base stats but apply prestige multiplier
    const prestigeMult = getPrestigeMultiplier(playerState.prestigeLevel);
    const statBump = Math.floor(prestigeMult * 2);
    playerState.atk  += statBump;
    playerState.def  += Math.floor(prestigeMult);
    playerState.str  += Math.floor(prestigeMult);
    playerState.int  += Math.floor(prestigeMult);
    playerState.dex  += Math.floor(prestigeMult);

    playerState.maxHp = Math.floor(playerState.maxHp * (1 + prestigeMult * 0.1));
    playerState.hp = playerState.maxHp;
    playerState.maxMp = Math.floor(playerState.maxMp * (1 + prestigeMult * 0.1));
    playerState.mp = playerState.maxMp;
    playerState.statPoints = (playerState.statPoints || 0) + 5; // bonus on ascend

    // Reset cooldowns but keep gear/spells
    playerState.skillCooldowns = [0, 0, 0, 0];

    return {
      success: true,
      message: "You have ascended! Now " + getPrestigeName(playerState.prestigeLevel) + ".",
      prestigeLevel: playerState.prestigeLevel,
    };
  }

  function getPrestigeShopUI() {
    // Returns HTML for prestige shop panel
    const items = getPrestigeShopItems();
    let html = `
      <div class="prestige-shop">
        <h3>✨ Prestige Shop ✨</h3>
        <p>Unlock cosmetics with prestige levels:</p>
        <div class="prestige-items">
    `;
    for (const item of items) {
      html += `
        <div class="prestige-item" data-item="${item.id}">
          <div class="prestige-name">${item.name}</div>
          <div class="prestige-cost">Cost: P${item.cost}</div>
          <div class="prestige-desc">${item.desc}</div>
        </div>
      `;
    }
    html += `
        </div>
      </div>
    `;
    return html;
  }

  return {
    canPrestige,
    getPrestigeMultiplier,
    getPrestigeName,
    getPrestigeBenefits,
    getPrestigeShopItems,
    performAscension,
    getPrestigeShopUI,
    PRESTIGE_REWARDS,
  };
})();
