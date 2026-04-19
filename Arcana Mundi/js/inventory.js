// ============================================================
// inventory.js -- inventory state, loot pickup
// ============================================================

const Inventory = (() => {
  let slots = [];     // [{ itemId, quantity }]
  let maxSlots = 20;

  function getSlots() { return slots; }

  function addItem(itemId, qty = 1) {
    const def = ITEMS[itemId];
    if (!def) return false;

    if (def.stackable) {
      const existing = slots.find(s => s.itemId === itemId);
      if (existing) {
        existing.quantity = Math.min((existing.quantity + qty), def.maxStack || 99);
        UI.refreshInventory();
        if (typeof QuestManager !== "undefined") QuestManager.onCollect(itemId);
        return true;
      }
    }

    if (slots.length >= maxSlots) {
      UI.addLog("[System] Inventory full!", "error");
      return false;
    }

    slots.push({ itemId, quantity: qty });
    UI.refreshInventory();
    if (typeof QuestManager !== "undefined") QuestManager.onCollect(itemId);

    // Apply passive effects immediately
    if (def.special === "extra_slots") {
      maxSlots += def.extraSlots || 0;
      UI.addLog("[System] Inventory expanded to " + maxSlots + " slots!", "gold");
    }
    if (def.special === "auto_block") {
      Player.getState().buffs["auto_block"] = { duration: 9999 };
    }
    if (def.special === "auto_revive") {
      Player.getState().hasPhoenix = true;
    }
    if (def.special === "hp_regen") {
      Player.getState().hasRegenRing = true;
    }
    if (def.special === "teleport") {
      Player.getState().hasTeleport = true;
    }

    return true;
  }

  function removeItem(itemId, qty = 1) {
    const idx = slots.findIndex(s => s.itemId === itemId);
    if (idx === -1) return false;
    slots[idx].quantity -= qty;
    if (slots[idx].quantity <= 0) slots.splice(idx, 1);
    UI.refreshInventory();
    return true;
  }

  function hasItem(itemId) {
    return slots.some(s => s.itemId === itemId);
  }

  function countItem(itemId) {
    const s = slots.find(s => s.itemId === itemId);
    return s ? s.quantity : 0;
  }

  function expandSlots(amount) {
    maxSlots += amount;
  }

  function getMaxSlots() { return maxSlots; }

  // Give starter items
  function giveStarters() {
    addItem("health_potion", 3);
    addItem("mana_potion", 3);
    addItem("fire_herb", 3);
    addItem("purified_water", 3);
    addItem("slime_gel", 2);
    addItem("mana_shard", 1);
  }

  return { getSlots, addItem, removeItem, hasItem, countItem, expandSlots, getMaxSlots, giveStarters };
})();
