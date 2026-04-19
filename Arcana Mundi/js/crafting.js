// ============================================================
// crafting.js -- alchemy recipes + enchantment altar logic
// ============================================================

const Crafting = (() => {
  // ---- Alchemy ----
  const alchemyInputs = [null, null, null]; // itemIds
  let selectedSlot = null;

  function setAlchemyInput(slotIndex, itemId) {
    alchemyInputs[slotIndex] = itemId;
    UI.refreshAlchemy();
  }

  function clearAlchemySlot(slotIndex) {
    alchemyInputs[slotIndex] = null;
    UI.refreshAlchemy();
  }

  function checkRecipe(a, b, c) {
    const inputs = [a, b, c].filter(Boolean).sort();
    for (const key of Object.keys(RECIPES)) {
      const r = RECIPES[key];
      const sorted = [...r.inputs].sort();
      if (sorted.length === inputs.length && sorted.every((v, i) => v === inputs[i])) {
        return r.output;
      }
    }
    return null;
  }

  function craft(scene) {
    const result = checkRecipe(...alchemyInputs);
    const inputs = [...alchemyInputs];
    for (const id of inputs) {
      if (id) Inventory.removeItem(id, 1);
    }
    alchemyInputs[0] = alchemyInputs[1] = alchemyInputs[2] = null;

    if (result) {
      Inventory.addItem(result, 1);
      const def = ITEMS[result];
      Effects.selfBuffEffect(scene, Player.getPosition().clone(), "#00ff44");
      UI.addLog("[System] Crafted: " + def.name + " (" + cap(def.rarity) + ")", "green");
    } else {
      Effects.screenFlash("#ff1744", 0.4, 0.3);
      UI.addLog("[System] The materials dissolve into nothing.", "error");
    }
    UI.refreshAlchemy();
    UI.refreshInventory();
  }

  // ---- Enchantment ----
  const enchInputs = { base: null, ench: null, cat: null };

  function setEnchInput(slot, itemId) {
    enchInputs[slot] = itemId;
    UI.refreshEnchant();
  }

  function clearEnchSlot(slot) {
    enchInputs[slot] = null;
    UI.refreshEnchant();
  }

  // Returns named match or null
  function checkEnchantment() {
    if (!enchInputs.base || !enchInputs.ench || !enchInputs.cat) return null;
    for (const key of Object.keys(ENCHANTMENTS)) {
      const e = ENCHANTMENTS[key];
      if (e.base === enchInputs.base && e.enchantment === enchInputs.ench && e.catalyst === enchInputs.cat) {
        return { key, data: e };
      }
    }
    return null;
  }

  // True when all 3 slots filled (enables enchant button even without named match)
  function canEnchant() {
    return !!(enchInputs.base && enchInputs.ench && enchInputs.cat);
  }

  // ---- Deterministic fallback ----
  function strHash(str) {
    let h = 0;
    for (let i = 0; i < str.length; i++) h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
    return Math.abs(h);
  }

  function getFallbackResult(baseId, enchId, catId) {
    const key = [baseId, enchId, catId].filter(Boolean).sort().join("_");
    const idx  = strHash(key) % ENCHANT_FALLBACK_POOL.length;
    return ENCHANT_FALLBACK_POOL[idx];
  }

  // ---- Enchant entry point ----
  function enchant(scene) {
    if (!canEnchant()) return;

    const match  = checkEnchantment();
    const pLevel = Player.getState().level;
    const baseId = enchInputs.base;
    const enchId = enchInputs.ench;
    const catId  = enchInputs.cat;

    enchInputs.base = enchInputs.ench = enchInputs.cat = null;

    if (match) {
      const e = match.data;
      if (pLevel < (e.minLevel || 1)) {
        UI.addLog("[System] Level too low. Requires LV " + e.minLevel + ".", "error");
        // Return items to slots
        enchInputs.base = baseId;
        enchInputs.ench = enchId;
        enchInputs.cat  = catId;
        UI.refreshEnchant();
        return;
      }
      runEnchantSequence(scene, { ...e }, match.key, baseId, enchId, catId, false);
    } else {
      // Fallback: deterministic unknown combo
      const resultId = getFallbackResult(baseId, enchId, catId);
      const fallbackData = { result: resultId, successRate: 0.60, minLevel: 1 };
      runEnchantSequence(scene, fallbackData, null, baseId, enchId, catId, true);
    }
  }

  function runEnchantSequence(scene, e, key, baseId, enchId, catId, isFallback) {
    document.querySelectorAll(".panel").forEach(p => {
      if (p.id !== "enchant-panel") p.style.opacity = 0.1;
    });

    World.interactables.forEach(obj => {
      if (obj.type === "enchant") obj._enchanting = true;
    });

    setTimeout(() => {
      Effects.screenFlash("#ffffff", 0.9, 0.15);
      const success = Math.random() < (e.successRate || 0.6);
      setTimeout(() => {
        finishEnchant(scene, success, e, key, baseId, enchId, catId, isFallback);
      }, 300);
    }, 1200);
  }

  function finishEnchant(scene, success, e, key, baseId, enchId, catId, isFallback) {
    document.querySelectorAll(".panel").forEach(p => { p.style.opacity = ""; });
    World.interactables.forEach(obj => { if (obj.type === "enchant") obj._enchanting = false; });

    if (success) {
      Inventory.removeItem(baseId, 1);
      Inventory.removeItem(enchId, 1);
      Inventory.removeItem(catId, 1);
      Inventory.addItem(e.result, 1);
      const resItem = ITEMS[e.result];
      Effects.goldExplosion(scene, Player.getPosition().clone());
      Effects.goldBorderPulse();
      if (isFallback) {
        Effects.showEventText("[ENCHANTMENT COMPLETE]", "#00d4ff");
        UI.addLog("[System] Enchantment produced: " + resItem.name + "!", "green");
      } else {
        Effects.showEventText("[LEGENDARY ITEM CREATED]", "#ffd700");
        setTimeout(() => Effects.showEventText(resItem.name, "#ffd700"), 1000);
        UI.addLog("[System] Legendary Item Created: " + resItem.name + "!", "gold");
        const pState = Player.getState();
        if (key && !pState.discoveredEnchantments.includes(key)) {
          pState.discoveredEnchantments.push(key);
          if (e.discoverable) UI.addLog("[System] New enchantment discovered!", "gold");
        }
      }
    } else {
      Inventory.removeItem(baseId, 1);
      if (enchId) Inventory.addItem(enchId, 1);
      if (catId)  Inventory.addItem(catId,  1);
      Effects.enchantFail();
      UI.addLog("[System] Enchantment failed. The base item was destroyed.", "error");
    }

    UI.refreshEnchant();
    UI.refreshInventory();
  }

  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  return {
    alchemyInputs, setAlchemyInput, clearAlchemySlot, checkRecipe, craft,
    enchInputs, setEnchInput, clearEnchSlot, checkEnchantment, canEnchant,
    getFallbackResult, enchant,
  };
})();
