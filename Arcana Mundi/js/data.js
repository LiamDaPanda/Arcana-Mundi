// ============================================================
// data.js -- ARCANA MUNDI -- ALL GAME DATA
// ============================================================

// ---- Rarity colours ----
const RARITY_COLOR = {
  common:"#9e9e9e", uncommon:"#4ade80", rare:"#3b82f6",
  epic:"#a855f7", legendary:"#ffd700", mythic:"#ef4444",
};

// ---- Weapons ----
const WEAPONS = {
  travelers_blade: { name:"Travelers Blade", type:"weapon", rarity:"common", sellPrice:5, stackable:false,
    icon:"Swrd", description:"A battered iron blade.", atk:8, range:2.2, speed:0.5, swingType:"melee", color:"#8B7355" },
  iron_dagger:     { name:"Iron Dagger", type:"weapon", rarity:"common", sellPrice:8, stackable:false,
    icon:"Dagr", description:"Quick, short-range blade.", atk:10, range:1.6, speed:0.28, swingType:"melee", color:"#aaaaaa" },
  damage_potion:   { name:"Damage Potion", type:"weapon", rarity:"uncommon", sellPrice:15, stackable:true, maxStack:10,
    icon:"DmPt", description:"Throw for explosive damage.", atk:18, range:9, speed:1.2, swingType:"thrown", color:"#ff4040" },
  // Class weapons (given on class select)
  longsword:       { name:"Longsword", type:"weapon", rarity:"uncommon", sellPrice:30, stackable:false,
    icon:"Lswd", description:"Heavy reach sword.", atk:22, range:2.8, speed:0.65, swingType:"melee", color:"#c0c0c0" },
  shadow_blade:    { name:"Shadow Blade", type:"weapon", rarity:"uncommon", sellPrice:28, stackable:false,
    icon:"SBld", description:"Fast dual blades.", atk:16, range:1.8, speed:0.22, swingType:"melee", color:"#6a0dad" },
  arcane_rod:      { name:"Arcane Rod", type:"weapon", rarity:"uncommon", sellPrice:25, stackable:false,
    icon:"ARod", description:"Channels spell power.", atk:12, range:8, speed:0.9, swingType:"projectile", color:"#ff5722" },
  bone_staff:      { name:"Bone Staff", type:"weapon", rarity:"uncommon", sellPrice:22, stackable:false,
    icon:"BStf", description:"Raises fallen foes.", atk:14, range:6, speed:0.8, swingType:"projectile", color:"#880e4f" },
  tinkerer_wrench: { name:"Tinkerer Wrench", type:"weapon", rarity:"uncommon", sellPrice:20, stackable:false,
    icon:"Wrnc", description:"Deploys machines.", atk:15, range:2, speed:0.5, swingType:"melee", color:"#ff9800" },
  nature_staff:    { name:"Nature Staff", type:"weapon", rarity:"uncommon", sellPrice:22, stackable:false,
    icon:"NStf", description:"Brews and transmutes.", atk:11, range:7, speed:0.85, swingType:"projectile", color:"#4caf50" },
  spirit_orb:      { name:"Spirit Orb", type:"weapon", rarity:"uncommon", sellPrice:24, stackable:false,
    icon:"SOrb", description:"Calls spirits.", atk:13, range:10, speed:1.0, swingType:"projectile", color:"#7c4dff" },
  rune_glove:      { name:"Rune Glove", type:"weapon", rarity:"uncommon", sellPrice:26, stackable:false,
    icon:"RGlv", description:"Enchants everything it touches.", atk:10, range:3, speed:0.4, swingType:"melee", color:"#00bfa5" },
  // ---- New class starting weapons ----
  hunter_bow:      { name:"Hunter Bow", type:"weapon", rarity:"uncommon", sellPrice:24, stackable:false,
    icon:"HBow", description:"Curved yew with a steady draw.", atk:14, range:12, speed:0.75, swingType:"projectile", color:"#a87346" },
  twin_daggers:    { name:"Twin Daggers", type:"weapon", rarity:"uncommon", sellPrice:26, stackable:false,
    icon:"TDgr", description:"Paired blades of the shadow guild.", atk:11, range:1.7, speed:0.22, swingType:"melee", color:"#5a4a7a" },
  consecrated_blade:{ name:"Consecrated Blade", type:"weapon", rarity:"uncommon", sellPrice:30, stackable:false,
    icon:"CBld", description:"Sword blessed at a paladin altar.", atk:18, range:2.6, speed:0.6, swingType:"melee", color:"#ffe9b0" },
  iron_fists:      { name:"Iron Fists", type:"weapon", rarity:"uncommon", sellPrice:22, stackable:false,
    icon:"Fist", description:"Tempered gauntlets of the monk order.", atk:13, range:1.8, speed:0.24, swingType:"melee", color:"#c89c6a" },
  cursed_greatsword:{ name:"Cursed Greatsword", type:"weapon", rarity:"uncommon", sellPrice:32, stackable:false,
    icon:"CGSw", description:"Drinks life with every swing.", atk:26, range:3.2, speed:0.85, swingType:"melee", color:"#4a2c3a" },
};

// ---- Items ----
const ITEMS = {
  ...WEAPONS,
  // Materials
  bone_fragment:     { name:"Bone Fragment", type:"material", rarity:"common", sellPrice:5, stackable:true, maxStack:99, icon:"Bone", description:"A cracked piece of bone." },
  skeleton_dust:     { name:"Skeleton Dust", type:"material", rarity:"common", sellPrice:8, stackable:true, maxStack:99, icon:"Dust", description:"Fine powder from ground bones." },
  rusty_sword:       { name:"Rusty Sword", type:"equipment", rarity:"common", sellPrice:15, stackable:false, icon:"Swrd", description:"A corroded blade.", atk:5 },
  wolf_fang:         { name:"Wolf Fang", type:"material", rarity:"rare", sellPrice:25, stackable:true, maxStack:50, icon:"Fang", description:"A fang pulsing with dark energy." },
  shadow_pelt:       { name:"Shadow Pelt", type:"material", rarity:"uncommon", sellPrice:20, stackable:true, maxStack:50, icon:"Pelt", description:"Fur that absorbs light." },
  wolf_claw:         { name:"Wolf Claw", type:"material", rarity:"uncommon", sellPrice:18, stackable:true, maxStack:50, icon:"Claw", description:"Curved black claw." },
  slime_gel:         { name:"Slime Gel", type:"material", rarity:"common", sellPrice:3, stackable:true, maxStack:99, icon:"Slme", description:"Translucent blue goo." },
  mana_shard:        { name:"Mana Shard", type:"catalyst", rarity:"rare", sellPrice:40, stackable:true, maxStack:30, icon:"Shrd", description:"Crystallized ambient mana." },
  skeleton_king_orb: { name:"Skeleton King Orb", type:"material", rarity:"legendary", sellPrice:300, stackable:false, icon:" Orb", description:"Radiates spatial distortion." },
  kings_bone_blade:  { name:"Kings Bone Blade", type:"equipment", rarity:"legendary", sellPrice:500, stackable:false, icon:"Blde", description:"Carved from a dragon spine.", atk:85 },
  dark_essence:      { name:"Dark Essence", type:"material", rarity:"epic", sellPrice:80, stackable:true, maxStack:20, icon:"Drkn", description:"Concentrated dark energy." },
  soul_gem:          { name:"Soul Gem", type:"catalyst", rarity:"epic", sellPrice:120, stackable:true, maxStack:10, icon:"Soul", description:"Contains a trapped soul." },
  golem_core:        { name:"Golem Core", type:"material", rarity:"epic", sellPrice:100, stackable:false, icon:"Core", description:"Heart of a stone golem." },
  phoenix_feather:   { name:"Phoenix Feather", type:"material", rarity:"legendary", sellPrice:250, stackable:false, icon:"Fthr", description:"Glows with rebirth energy." },
  spider_queen_silk: { name:"Spider Queen Silk", type:"material", rarity:"epic", sellPrice:90, stackable:true, maxStack:10, icon:"Silk", description:"Impossibly thin, unbreakable." },
  dragon_scale:      { name:"Dragon Scale", type:"catalyst", rarity:"legendary", sellPrice:200, stackable:true, maxStack:5, icon:"Scle", description:"Harder than mythril." },
  // New materials
  imp_ash:     { name:"Imp Ash", type:"material", rarity:"common", sellPrice:10, stackable:true, maxStack:99, icon:"ImpA", description:"Smouldering remains of a fire imp." },
  dark_arrow:  { name:"Dark Arrow", type:"material", rarity:"uncommon", sellPrice:14, stackable:true, maxStack:99, icon:"DkAr", description:"Shadow-infused arrow head." },
  golem_shard: { name:"Golem Shard", type:"material", rarity:"rare", sellPrice:45, stackable:true, maxStack:30, icon:"GlSh", description:"A fragment of living stone." },
  dragon_bone: { name:"Dragon Bone", type:"material", rarity:"epic", sellPrice:90, stackable:true, maxStack:10, icon:"DgBn", description:"Hollow bone radiating ancient power." },
  // New weapons
  frost_staff: { name:"Frost Staff", type:"weapon", rarity:"rare", sellPrice:75, stackable:false,
    icon:"FrSt", description:"Conjures shards of pure ice.", atk:28, range:9, speed:0.95, swingType:"projectile", color:"#44ccff" },
  crossbow:    { name:"Crossbow", type:"weapon", rarity:"uncommon", sellPrice:50, stackable:false,
    icon:"Crss", description:"Fires bolts with deadly force.", atk:22, range:14, speed:0.8, swingType:"thrown", color:"#886644" },
  // New equipment
  golem_plate: { name:"Golem Plate", type:"equipment", rarity:"epic", sellPrice:200, stackable:false, icon:"GlPl", description:"Armour forged from living stone.", def:40 },
  dragon_blade: { name:"Dragon Blade", type:"weapon", rarity:"legendary", sellPrice:600, stackable:false,
    icon:"DgBl", description:"Legendary blade carved from dragon bone.", atk:90, range:2.6, speed:0.55, swingType:"melee", color:"#ff6d00" },
  // New consumables
  shield_potion:  { name:"Shield Potion", type:"consumable", rarity:"rare", sellPrice:45, stackable:true, maxStack:10, icon:"ShPt", description:"Auto-blocks the next hit for 10s.", buffDuration:10, special:"auto_block" },
  power_elixir:   { name:"Power Elixir", type:"consumable", rarity:"epic", sellPrice:80, stackable:true, maxStack:5, icon:"PwEl", description:"+50% ATK for 12 seconds.", buffDuration:12, special:"atk_boost" },
  // Corpses
  skeleton_soldier_corpse: { name:"Skeleton Soldier Corpse", type:"corpse", rarity:"common", sellPrice:30, stackable:false, icon:"Crps", description:"A pile of bones.", loot:["bone_fragment","skeleton_dust"] },
  shadow_wolf_corpse:      { name:"Shadow Wolf Corpse", type:"corpse", rarity:"uncommon", sellPrice:55, stackable:false, icon:"Crps", description:"Dark fur still shifts.", loot:["wolf_fang","shadow_pelt","wolf_claw"] },
  slime_corpse:            { name:"Slime Residue", type:"corpse", rarity:"common", sellPrice:10, stackable:true, maxStack:20, icon:"Resd", description:"What remains of a slime.", loot:["slime_gel","mana_shard"] },
  skeleton_king_corpse:    { name:"Skeleton King Remains", type:"corpse", rarity:"legendary", sellPrice:500, stackable:false, icon:"King", description:"Shattered throne of bones.", loot:["skeleton_king_orb","kings_bone_blade","dark_essence","soul_gem"] },
  imp_corpse:              { name:"Imp Remains", type:"corpse", rarity:"common", sellPrice:12, stackable:false, icon:"Crps", description:"Charred imp husk.", loot:["imp_ash","fire_herb"] },
  archer_corpse:           { name:"Archer Bones", type:"corpse", rarity:"common", sellPrice:35, stackable:false, icon:"Crps", description:"Bones of a fallen archer.", loot:["dark_arrow","bone_fragment"] },
  golem_corpse:            { name:"Golem Rubble", type:"corpse", rarity:"rare", sellPrice:80, stackable:false, icon:"Crps", description:"Shattered stone golem.", loot:["golem_shard","golem_shard","golem_core"] },
  bone_dragon_corpse:      { name:"Dragon Carcass", type:"corpse", rarity:"epic", sellPrice:400, stackable:false, icon:"Crps", description:"The collapsed bones of a great dragon.", loot:["dragon_bone","dragon_scale","dark_essence"] },
  // Gathering
  fire_herb:       { name:"Fire Herb", type:"material", rarity:"common", sellPrice:5, stackable:true, maxStack:99, icon:"Herb", description:"Warm to the touch." },
  moon_petal:      { name:"Moon Petal", type:"material", rarity:"uncommon", sellPrice:15, stackable:true, maxStack:50, icon:"Ptal", description:"Glows in darkness." },
  purified_water:  { name:"Purified Water", type:"material", rarity:"common", sellPrice:3, stackable:true, maxStack:99, icon:"Watr", description:"Magically cleansed." },
  mythril_ingot:   { name:"Mythril Ingot", type:"catalyst", rarity:"epic", sellPrice:150, stackable:true, maxStack:10, icon:"Mith", description:"Light as feather, hard as diamond." },
  shadow_crystal:  { name:"Shadow Crystal", type:"catalyst", rarity:"rare", sellPrice:60, stackable:true, maxStack:20, icon:"Crst", description:"Bends light around itself." },
  mana_crystal:    { name:"Mana Crystal", type:"catalyst", rarity:"rare", sellPrice:50, stackable:true, maxStack:20, icon:"MCrx", description:"Refined mana shard." },
  // Enchantment scrolls
  space_enchantment:        { name:"Space Enchantment", type:"enchantment", rarity:"legendary", sellPrice:200, stackable:false, icon:"SpEn", description:"Warps the fabric of space." },
  fire_enchantment:         { name:"Fire Enchantment", type:"enchantment", rarity:"rare", sellPrice:60, stackable:false, icon:"FrEn", description:"Imbues eternal flame." },
  barrier_enchantment:      { name:"Barrier Enchantment", type:"enchantment", rarity:"epic", sellPrice:100, stackable:false, icon:"BrEn", description:"Creates a protective field." },
  resurrection_enchantment: { name:"Resurrection Enchantment", type:"enchantment", rarity:"legendary", sellPrice:300, stackable:false, icon:"RsEn", description:"Defies death itself." },
  healing_enchantment:      { name:"Healing Enchantment", type:"enchantment", rarity:"uncommon", sellPrice:30, stackable:false, icon:"HlEn", description:"Gentle restorative magic." },
  // Crafted items
  fire_fang_dagger: { name:"Fire Fang Dagger", type:"equipment", rarity:"epic", sellPrice:180, stackable:false, icon:"FFDg", description:"Burns on contact.", atk:45, special:"fire_dot" },
  mana_potion:      { name:"Mana Potion", type:"consumable", rarity:"common", sellPrice:12, stackable:true, maxStack:20, icon:"MPot", description:"Restores 50 MP.", mpRestore:50 },
  health_potion:    { name:"Health Potion", type:"consumable", rarity:"common", sellPrice:15, stackable:true, maxStack:20, icon:"HPot", description:"Restores 50 HP.", hpRestore:50 },
  skeleton_staff:   { name:"Skeleton Staff", type:"equipment", rarity:"rare", sellPrice:65, stackable:false, icon:"Stff", description:"Channels dark magic.", atk:30, intBonus:10 },
  shadow_cloak:     { name:"Shadow Cloak", type:"equipment", rarity:"epic", sellPrice:150, stackable:false, icon:"Clok", description:"Wreathed in shadow.", def:20, special:"stealth" },
  // Fallback enchant results
  mysterious_compound: { name:"Mysterious Compound", type:"consumable", rarity:"uncommon", sellPrice:20, stackable:true, maxStack:10, icon:"MsCp", description:"Unknown reaction. Minor stat boost.", hpRestore:30 },
  fused_alloy:         { name:"Fused Alloy", type:"material", rarity:"uncommon", sellPrice:35, stackable:true, maxStack:20, icon:"FsAl", description:"Two metals merged by magic." },
  unstable_crystal:    { name:"Unstable Crystal", type:"catalyst", rarity:"rare", sellPrice:45, stackable:true, maxStack:10, icon:"UsCr", description:"Vibrates dangerously." },
  void_residue:        { name:"Void Residue", type:"material", rarity:"common", sellPrice:2, stackable:true, maxStack:99, icon:"VdRs", description:"What remains after failure." },
  arcane_dust:         { name:"Arcane Dust", type:"material", rarity:"common", sellPrice:8, stackable:true, maxStack:99, icon:"AcDs", description:"Traces of dissolved enchantment." },
  // Enchanted uniques
  dimensional_inventory: { name:"Dimensional Inventory", type:"unique", rarity:"legendary", sellPrice:0, stackable:false, icon:"DmIn", description:"+20 inventory slots.", special:"extra_slots", extraSlots:20 },
  blazing_fang:          { name:"Blazing Fang Dagger", type:"unique", rarity:"epic", sellPrice:0, stackable:false, icon:"BlFg", description:"Enhanced fire DOT.", atk:55, special:"fire_dot_enhanced" },
  auto_shield:           { name:"Auto Shield Generator", type:"unique", rarity:"legendary", sellPrice:0, stackable:false, icon:"AuSh", description:"Auto-blocks one hit per 30s.", special:"auto_block", cooldown:30 },
  phoenix_pendant:       { name:"Phoenix Pendant", type:"unique", rarity:"mythic", sellPrice:0, stackable:false, icon:"PhPn", description:"Auto-revive once per hour.", special:"auto_revive", cooldown:3600 },
  dimensional_cloak:     { name:"Dimensional Cloak", type:"unique", rarity:"legendary", sellPrice:0, stackable:false, icon:"DmCl", description:"Teleport every 10s.", special:"teleport", cooldown:10 },
  regen_ring:            { name:"Regeneration Ring", type:"unique", rarity:"rare", sellPrice:0, stackable:false, icon:"RgRg", description:"Passive HP regen.", special:"hp_regen", regenRate:2 },
  // ---- Dungeon reward weapons (one per class) ----
  runic_longsword:   { name:"Runic Longsword", type:"weapon", rarity:"rare", sellPrice:120, stackable:false,
    icon:"RLsw", description:"A blade inscribed with ancient runes.", atk:38, range:2.8, speed:0.6, swingType:"melee", color:"#88ccff" },
  abyssal_rod:       { name:"Abyssal Rod", type:"weapon", rarity:"rare", sellPrice:110, stackable:false,
    icon:"AbRd", description:"Channels the void between worlds.", atk:32, range:9, speed:0.85, swingType:"projectile", color:"#cc44ff" },
  grave_scepter:     { name:"Grave Scepter", type:"weapon", rarity:"rare", sellPrice:100, stackable:false,
    icon:"GrSc", description:"Bone scepter humming with death.", atk:34, range:7, speed:0.75, swingType:"projectile", color:"#aa2255" },
  soul_lantern:      { name:"Soul Lantern", type:"weapon", rarity:"rare", sellPrice:115, stackable:false,
    icon:"SoLn", description:"Captured spirits obey its holder.", atk:33, range:11, speed:0.95, swingType:"projectile", color:"#9966ff" },
  arcane_wrench:     { name:"Arcane Wrench", type:"weapon", rarity:"rare", sellPrice:105, stackable:false,
    icon:"ArWr", description:"Forged with dungeon blueprints.", atk:35, range:2.2, speed:0.45, swingType:"melee", color:"#ffaa22" },
  verdant_staff:     { name:"Verdant Staff", type:"weapon", rarity:"rare", sellPrice:100, stackable:false,
    icon:"VrSt", description:"Blooms with ancient nature magic.", atk:30, range:8, speed:0.8, swingType:"projectile", color:"#33cc66" },
  runeweaver_glove:  { name:"Runeweaver Glove", type:"weapon", rarity:"rare", sellPrice:110, stackable:false,
    icon:"RwGl", description:"Threads of enchantment at your fingertips.", atk:28, range:3.5, speed:0.35, swingType:"melee", color:"#00ddaa" },
};

// ---- Monsters ----
// roamRadius: how far from home the monster wanders before redirecting back
// leashDist:  max distance from home during chase before monster disengages
const MONSTERS = {
  // timeActive: "day" = dawn/day only, "night" = dusk/night only, omit or "any" = always
  slime:            { name:"Mana Slime", level:3, hp:60, atk:8, def:3, speed:0.5, aggroRange:9, roamRadius:10, leashDist:20, color:"#00bcd4", shape:"sphere", eyeColor:"#ffffff", scale:0.5, timeActive:"day", drops:[{item:"slime_gel",chance:0.9},{item:"mana_shard",chance:0.15}], corpse:"slime_corpse", respawnTime:10, xp:15, gold:5 },
  skeleton_soldier: { name:"Skeleton Soldier", level:5, hp:120, atk:15, def:8, speed:0.8, aggroRange:12, roamRadius:12, leashDist:26, color:"#b0b0b0", shape:"skeleton", eyeColor:"#ff1744", scale:1.0, timeActive:"night", drops:[{item:"bone_fragment",chance:0.8},{item:"rusty_sword",chance:0.2},{item:"skeleton_dust",chance:0.5}], corpse:"skeleton_soldier_corpse", respawnTime:15, xp:35, gold:12 },
  shadow_wolf:      { name:"Shadow Wolf", level:8, hp:200, atk:25, def:12, speed:1.5, aggroRange:15, roamRadius:16, leashDist:32, color:"#4a148c", shape:"wolf", eyeColor:"#ffeb3b", scale:0.8, timeActive:"night", drops:[{item:"wolf_fang",chance:0.6},{item:"shadow_pelt",chance:0.4},{item:"wolf_claw",chance:0.3}], corpse:"shadow_wolf_corpse", respawnTime:25, xp:80, gold:25 },
  skeleton_king:    { name:"Skeleton King", level:25, hp:5000, atk:80, def:45, speed:0.6, aggroRange:20, roamRadius:14, leashDist:48, color:"#b71c1c", shape:"boss", eyeColor:"#ffd700", scale:2.5, drops:[{item:"skeleton_king_orb",chance:0.3},{item:"kings_bone_blade",chance:0.1},{item:"dark_essence",chance:0.5},{item:"soul_gem",chance:0.2}], corpse:"skeleton_king_corpse", respawnTime:300, xp:2000, gold:500 },
  fire_imp:         { name:"Fire Imp", level:4, hp:55, atk:12, def:4, speed:1.8, aggroRange:11, roamRadius:10, leashDist:18, color:"#ff4400", shape:"imp", eyeColor:"#ffff00", scale:0.65, timeActive:"day", drops:[{item:"imp_ash",chance:0.75},{item:"fire_herb",chance:0.4}], corpse:"imp_corpse", respawnTime:12, xp:20, gold:8 },
  dark_archer:      { name:"Dark Archer", level:6, hp:90, atk:18, def:6, speed:1.1, aggroRange:16, roamRadius:12, leashDist:24, color:"#263238", shape:"skeleton", eyeColor:"#00e5ff", scale:0.95, timeActive:"night", drops:[{item:"dark_arrow",chance:0.7},{item:"bone_fragment",chance:0.5},{item:"shadow_crystal",chance:0.08}], corpse:"archer_corpse", respawnTime:18, xp:45, gold:18 },
  stone_golem:      { name:"Stone Golem", level:10, hp:450, atk:35, def:28, speed:0.35, aggroRange:8, roamRadius:8, leashDist:18, color:"#607d8b", shape:"golem", eyeColor:"#80cbc4", scale:1.4, drops:[{item:"golem_shard",chance:0.8},{item:"golem_core",chance:0.12},{item:"mythril_ingot",chance:0.06}], corpse:"golem_corpse", respawnTime:60, xp:180, gold:60 },
  bone_dragon:      { name:"Bone Dragon", level:18, hp:2000, atk:65, def:35, speed:0.75, aggroRange:22, roamRadius:18, leashDist:50, color:"#f5f5dc", shape:"dragon", eyeColor:"#ff6d00", scale:2.0, drops:[{item:"dragon_bone",chance:0.9},{item:"dragon_scale",chance:0.3},{item:"dark_essence",chance:0.4},{item:"soul_gem",chance:0.15}], corpse:"bone_dragon_corpse", respawnTime:240, xp:1200, gold:350 },
  // -- Tundra monsters --
  frost_wolf:       { name:"Frost Wolf", level:9, hp:240, atk:28, def:14, speed:1.4, aggroRange:14, roamRadius:14, leashDist:30, color:"#88ccff", shape:"wolf", eyeColor:"#ffffff", scale:0.85, timeActive:"night", drops:[{item:"wolf_fang",chance:0.5},{item:"shadow_pelt",chance:0.3},{item:"mana_shard",chance:0.15}], corpse:"shadow_wolf_corpse", respawnTime:22, xp:90, gold:28 },
  ice_golem:        { name:"Ice Golem", level:12, hp:550, atk:38, def:32, speed:0.3, aggroRange:9, roamRadius:8, leashDist:20, color:"#aaddff", shape:"golem", eyeColor:"#ffffff", scale:1.5, drops:[{item:"golem_shard",chance:0.7},{item:"mana_crystal",chance:0.12},{item:"golem_core",chance:0.08}], corpse:"golem_corpse", respawnTime:55, xp:200, gold:70 },
  // -- Shadow Marsh monsters --
  marsh_wraith:     { name:"Marsh Wraith", level:7, hp:130, atk:22, def:5, speed:1.0, aggroRange:14, roamRadius:12, leashDist:26, color:"#6600aa", shape:"sphere", eyeColor:"#ff00ff", scale:0.8, timeActive:"night", drops:[{item:"dark_essence",chance:0.25},{item:"soul_gem",chance:0.08},{item:"shadow_crystal",chance:0.15}], corpse:"slime_corpse", respawnTime:20, xp:65, gold:22 },
  swamp_crawler:    { name:"Swamp Crawler", level:5, hp:100, atk:14, def:8, speed:0.7, aggroRange:10, roamRadius:10, leashDist:22, color:"#1a4a1a", shape:"sphere", eyeColor:"#ccff00", scale:0.6, timeActive:"day", drops:[{item:"slime_gel",chance:0.8},{item:"moon_petal",chance:0.2},{item:"shadow_crystal",chance:0.06}], corpse:"slime_corpse", respawnTime:14, xp:30, gold:10 },
  // -- Volcanic monsters --
  lava_elemental:   { name:"Lava Elemental", level:11, hp:400, atk:40, def:20, speed:0.5, aggroRange:10, roamRadius:10, leashDist:22, color:"#ff6600", shape:"golem", eyeColor:"#ffff00", scale:1.3, drops:[{item:"imp_ash",chance:0.9},{item:"dark_essence",chance:0.2},{item:"dragon_scale",chance:0.04}], corpse:"imp_corpse", respawnTime:45, xp:160, gold:55 },
  magma_slime:      { name:"Magma Slime", level:6, hp:80, atk:16, def:6, speed:0.6, aggroRange:10, roamRadius:10, leashDist:20, color:"#ff4400", shape:"sphere", eyeColor:"#ffcc00", scale:0.55, timeActive:"day", drops:[{item:"imp_ash",chance:0.7},{item:"fire_herb",chance:0.4},{item:"slime_gel",chance:0.5}], corpse:"imp_corpse", respawnTime:12, xp:25, gold:9 },
  // -- Dungeon monsters --
  dungeon_shade:    { name:"Dungeon Shade", level:8, hp:180, atk:22, def:10, speed:1.0, aggroRange:12, roamRadius:6, leashDist:30, color:"#4400aa", shape:"sphere", eyeColor:"#ff00ff", scale:0.7, drops:[{item:"dark_essence",chance:0.3},{item:"shadow_crystal",chance:0.15}], corpse:"slime_corpse", respawnTime:9999, xp:60, gold:20 },
  dungeon_knight:   { name:"Cursed Knight", level:10, hp:300, atk:30, def:18, speed:0.7, aggroRange:13, roamRadius:6, leashDist:30, color:"#556677", shape:"skeleton", eyeColor:"#ff4444", scale:1.1, drops:[{item:"bone_fragment",chance:0.8},{item:"dark_arrow",chance:0.5}], corpse:"skeleton_soldier_corpse", respawnTime:9999, xp:100, gold:35 },
  dungeon_guardian: { name:"Stone Guardian", level:12, hp:500, atk:35, def:25, speed:0.4, aggroRange:10, roamRadius:5, leashDist:25, color:"#445566", shape:"golem", eyeColor:"#44ffff", scale:1.3, drops:[{item:"golem_shard",chance:0.7},{item:"mana_crystal",chance:0.2}], corpse:"golem_corpse", respawnTime:9999, xp:150, gold:50 },
  dungeon_boss:     { name:"The Warden", level:15, hp:2500, atk:55, def:30, speed:0.55, aggroRange:18, roamRadius:8, leashDist:40, color:"#880044", shape:"boss", eyeColor:"#ff8800", scale:2.2, drops:[{item:"dark_essence",chance:1.0},{item:"soul_gem",chance:0.5},{item:"mana_crystal",chance:0.8}], corpse:"skeleton_king_corpse", respawnTime:9999, xp:1500, gold:400 },
};

// ---- Alchemy Recipes ----
const RECIPES = {
  fire_fang_dagger: { inputs:["wolf_fang","fire_herb","slime_gel"], output:"fire_fang_dagger" },
  mana_potion:      { inputs:["skeleton_dust","purified_water","moon_petal"], output:"mana_potion" },
  health_potion:    { inputs:["slime_gel","fire_herb","purified_water"], output:"health_potion" },
  mana_crystal:     { inputs:["slime_gel","slime_gel","mana_shard"], output:"mana_crystal" },
  skeleton_staff:   { inputs:["bone_fragment","bone_fragment","dark_essence"], output:"skeleton_staff" },
  shadow_cloak:     { inputs:["shadow_pelt","shadow_pelt","wolf_claw"], output:"shadow_cloak" },
  shield_potion:    { inputs:["golem_shard","purified_water","moon_petal"], output:"shield_potion" },
  power_elixir:     { inputs:["imp_ash","dark_essence","fire_herb"], output:"power_elixir" },
  golem_plate:      { inputs:["golem_shard","golem_shard","mythril_ingot"], output:"golem_plate" },
  dragon_blade:     { inputs:["dragon_bone","dark_essence","soul_gem"], output:"dragon_blade" },
};

// ---- Enchantments (named) ----
const ENCHANTMENTS = {
  dimensional_inventory: { base:"skeleton_king_orb", enchantment:"space_enchantment", catalyst:"mana_crystal", result:"dimensional_inventory", successRate:0.6, minLevel:15, discoverable:true, hint:"The Skeleton King hoarded more than bones..." },
  blazing_fang:          { base:"wolf_fang", enchantment:"fire_enchantment", catalyst:"dragon_scale", result:"blazing_fang", successRate:0.75, minLevel:10, discoverable:false },
  auto_shield:           { base:"golem_core", enchantment:"barrier_enchantment", catalyst:"mythril_ingot", result:"auto_shield", successRate:0.5, minLevel:20, discoverable:true, hint:"A golem heart yearns to protect..." },
  phoenix_pendant:       { base:"phoenix_feather", enchantment:"resurrection_enchantment", catalyst:"soul_gem", result:"phoenix_pendant", successRate:0.25, minLevel:30, discoverable:true, hint:"Even death bows before the phoenix." },
  dimensional_cloak:     { base:"spider_queen_silk", enchantment:"space_enchantment", catalyst:"shadow_crystal", result:"dimensional_cloak", successRate:0.4, minLevel:25, discoverable:true, hint:"Silk that weaves through dimensions..." },
  regen_ring:            { base:"slime_gel", enchantment:"healing_enchantment", catalyst:"purified_water", result:"regen_ring", successRate:0.85, minLevel:5, discoverable:false },
};

// Fallback pool for unknown enchant combos (deterministic by hash)
const ENCHANT_FALLBACK_POOL = [
  "mysterious_compound","fused_alloy","unstable_crystal","void_residue","arcane_dust",
  "mana_crystal","mana_shard","health_potion","mana_potion",
];

// ---- Magic Classes ----
// unlockLevels: level needed to use skills [1,2,3,4]
const MAGIC_CLASSES = {
  sword_saint: { name:"Sword Saint", desc:"Master of blade and aura", color:"#e0e0e0", startWeapon:"longsword",
    route:"Seek the Knight Trainer in the castle hall to learn advanced techniques.",
    unlockLevels:[1,4,8,15],
    skills:[
      { id:"slash_combo",  name:"Slash Combo",   dmgMult:1.6, mp:10,  cd:1.2, range:3,  effect:"melee_arc",  desc:"Wide arc slash combo." },
      { id:"aura_blade",   name:"Aura Blade",    dmgMult:2.2, mp:25,  cd:5,   range:0,  effect:"self_buff",  desc:"Coat blade in mana. +30% ATK for 8s." },
      { id:"dash_cut",     name:"Dash Cut",      dmgMult:2.8, mp:30,  cd:8,   range:10, effect:"dash_line",  desc:"Dash forward, slashing everything." },
      { id:"sword_domain", name:"Sword Domain",  dmgMult:4.5, mp:80,  cd:30,  range:14, effect:"aoe_circle", desc:"Sword aura shreds all enemies in area." },
    ]},
  mage: { name:"Mage", desc:"Wielder of elemental destruction", color:"#ff5722", startWeapon:"arcane_rod",
    route:"The Arcane Librarian at the castle tower holds forbidden spellbooks.",
    unlockLevels:[1,3,7,12],
    skills:[
      { id:"fire_bolt",       name:"Fire Bolt",       dmgMult:2.0, mp:15,  cd:2,   range:22, effect:"projectile", desc:"Bolt of flame at target." },
      { id:"ice_wall",        name:"Ice Wall",         dmgMult:0,   mp:20,  cd:10,  range:8,  effect:"barrier",    desc:"Erects a wall of ice that slows." },
      { id:"lightning_chain", name:"Lightning Chain",  dmgMult:2.5, mp:35,  cd:6,   range:16, effect:"chain",      desc:"Chain lightning jumps 3 enemies." },
      { id:"meteor",          name:"Meteor Strike",    dmgMult:5.5, mp:100, cd:45,  range:28, effect:"aoe_big",    desc:"Call a meteor from the heavens." },
    ]},
  summoner: { name:"Summoner", desc:"Commands monster spirits", color:"#7c4dff", startWeapon:"spirit_orb",
    route:"The Beast Tamer NPC teaches the language of monsters.",
    unlockLevels:[1,4,8,14],
    skills:[
      { id:"summon_wolf",  name:"Summon Wolf",       dmgMult:1.2, mp:30,  cd:15, range:0, effect:"summon",   desc:"Summon a shadow wolf ally." },
      { id:"summon_golem", name:"Summon Golem",      dmgMult:0.8, mp:40,  cd:20, range:0, effect:"summon",   desc:"Summon a stone golem tank." },
      { id:"spirit_link",  name:"Spirit Link",       dmgMult:0,   mp:20,  cd:10, range:0, effect:"self_buff",desc:"Link with spirits. +20% all stats." },
      { id:"summon_king",  name:"Summon Lich King",  dmgMult:4.5, mp:120, cd:60, range:0, effect:"summon",   desc:"Summon the Skeleton King!" },
    ]},
  magic_engineer: { name:"Magic Engineer", desc:"Builds arcane machines", color:"#ff9800", startWeapon:"tinkerer_wrench",
    route:"Visit the Artificer Workshop in the lower castle to unlock blueprints.",
    unlockLevels:[1,4,8,15],
    skills:[
      { id:"deploy_turret", name:"Deploy Turret",  dmgMult:1.0, mp:25,  cd:12, range:8, effect:"turret",   desc:"Place an auto-attacking turret." },
      { id:"barrier_field", name:"Barrier Field",  dmgMult:0,   mp:30,  cd:15, range:6, effect:"barrier",  desc:"Deploy energy barrier for 15s." },
      { id:"trap_mine",     name:"Arcane Mine",    dmgMult:3.2, mp:20,  cd:8,  range:5, effect:"trap",     desc:"Plant a proximity mine." },
      { id:"mech_suit",     name:"Mech Suit",      dmgMult:3.5, mp:100, cd:45, range:0, effect:"self_buff",desc:"Activate combat exosuit. Massive ATK." },
    ]},
  alchemist: { name:"Alchemist", desc:"Master of potions and chaos", color:"#4caf50", startWeapon:"nature_staff",
    route:"Master Mira by the alchemy table will teach you secret formulas.",
    unlockLevels:[1,3,6,12],
    skills:[
      { id:"acid_flask",       name:"Acid Flask",     dmgMult:1.6, mp:15, cd:3,  range:16, effect:"projectile",desc:"Thrown corrosive flask." },
      { id:"healing_mist",     name:"Healing Mist",   dmgMult:-2,  mp:25, cd:10, range:8,  effect:"aoe_heal",  desc:"Mist heals you and nearby allies." },
      { id:"transmute",        name:"Transmute",      dmgMult:0,   mp:20, cd:8,  range:0,  effect:"utility",   desc:"Convert materials. +40 MP." },
      { id:"philosophers_bomb",name:"Philosopher Bomb",dmgMult:5, mp:90,  cd:40, range:22, effect:"aoe_big",   desc:"The ultimate explosive reaction." },
    ]},
  necromancer: { name:"Necromancer", desc:"Commands the undead", color:"#880e4f", startWeapon:"bone_staff",
    route:"The Crypt beneath the castle hides a tome of necromantic arts.",
    unlockLevels:[1,4,7,13],
    skills:[
      { id:"raise_dead",   name:"Raise Dead",   dmgMult:0.8, mp:20,  cd:10, range:8,  effect:"summon",    desc:"Reanimate a fallen enemy." },
      { id:"soul_drain",   name:"Soul Drain",   dmgMult:1.6, mp:15,  cd:4,  range:10, effect:"lifesteal", desc:"Drain life from target." },
      { id:"bone_wall",    name:"Bone Wall",    dmgMult:0,   mp:25,  cd:12, range:6,  effect:"barrier",   desc:"Wall of bones blocks enemies." },
      { id:"death_domain", name:"Death Domain", dmgMult:4.5, mp:110, cd:50, range:16, effect:"aoe_circle",desc:"Area of instant death energy." },
    ]},
  enchanter: { name:"Enchanter", desc:"Buffs, debuffs, and reality", color:"#00bfa5", startWeapon:"rune_glove",
    route:"The Enchantment Master at the altar reveals the secrets of runes.",
    unlockLevels:[1,3,7,12],
    skills:[
      { id:"empower",          name:"Empower",             dmgMult:0,   mp:15,  cd:8,  range:0,  effect:"self_buff",  desc:"Empower yourself. +40% ATK for 10s." },
      { id:"weaken",           name:"Weaken",              dmgMult:0,   mp:15,  cd:8,  range:14, effect:"debuff",     desc:"Curse target enemy with weakness." },
      { id:"mana_surge",       name:"Mana Surge",          dmgMult:0,   mp:30,  cd:15, range:0,  effect:"self_buff",  desc:"Full MP restore + speed boost." },
      { id:"absolute_enchant", name:"Absolute Enchantment",dmgMult:3.5, mp:100, cd:45, range:16, effect:"aoe_circle", desc:"Enchant the world itself. Massive AoE." },
    ]},
  ranger: { name:"Ranger", desc:"Bowmaster, piercing from afar", color:"#66bb6a", startWeapon:"hunter_bow",
    route:"The Hunter's Lodge east of the castle trains those who trust the wind.",
    unlockLevels:[1,3,7,13],
    skills:[
      { id:"piercing_shot", name:"Piercing Shot",  dmgMult:2.0, mp:12, cd:2,  range:24, effect:"projectile", desc:"Arrow that pierces multiple foes." },
      { id:"volley",        name:"Arrow Volley",   dmgMult:1.8, mp:28, cd:8,  range:20, effect:"aoe_big",    desc:"Rain arrows over an area." },
      { id:"hawk_eye",      name:"Hawk Eye",       dmgMult:0,   mp:20, cd:12, range:0,  effect:"self_buff",  desc:"+60% crit chance for 10s." },
      { id:"storm_arrow",   name:"Storm Arrow",    dmgMult:5.2, mp:95, cd:40, range:28, effect:"projectile", desc:"Lightning-charged piercing storm shot." },
    ]},
  thief: { name:"Thief", desc:"Shadow-blade assassin of the guild", color:"#9575cd", startWeapon:"twin_daggers",
    route:"The Shadow Guild's cellar beneath the tavern welcomes nimble recruits.",
    unlockLevels:[1,4,8,14],
    skills:[
      { id:"double_stab",   name:"Double Stab",    dmgMult:1.7, mp:10, cd:1.5, range:2.5, effect:"melee_arc", desc:"Two rapid stabs in sequence." },
      { id:"shadow_step",   name:"Shadow Step",    dmgMult:2.6, mp:25, cd:7,  range:10,   effect:"dash_line", desc:"Blink behind enemies and slash." },
      { id:"smoke_veil",    name:"Smoke Veil",     dmgMult:0,   mp:20, cd:15, range:0,    effect:"self_buff", desc:"Vanish — +80% evasion for 6s." },
      { id:"assassinate",   name:"Assassinate",    dmgMult:6.0, mp:90, cd:35, range:12,   effect:"dash_line", desc:"Execute with a killing strike." },
    ]},
  paladin: { name:"Paladin", desc:"Sacred knight, shield and light", color:"#ffd54f", startWeapon:"consecrated_blade",
    route:"The Chapel of the White Flame trains sworn paladins.",
    unlockLevels:[1,4,8,15],
    skills:[
      { id:"holy_strike",   name:"Holy Strike",    dmgMult:2.0, mp:15, cd:2,  range:3,   effect:"melee_arc", desc:"Radiant strike scorches undead." },
      { id:"divine_guard",  name:"Divine Guard",   dmgMult:0,   mp:25, cd:12, range:0,   effect:"self_buff", desc:"+50% DEF and heal for 8s." },
      { id:"judgement",     name:"Judgement",      dmgMult:2.8, mp:35, cd:8,  range:16,  effect:"projectile",desc:"Pillar of light smites target." },
      { id:"heavens_wrath", name:"Heavens Wrath",  dmgMult:5.0, mp:100,cd:45, range:18,  effect:"aoe_big",   desc:"Call down a sunbeam of judgement." },
    ]},
  monk: { name:"Monk", desc:"Spirit-fisted martial master", color:"#ff8a65", startWeapon:"iron_fists",
    route:"The Silent Monastery above the cliffs teaches the unbroken fist.",
    unlockLevels:[1,3,7,13],
    skills:[
      { id:"flying_kick",   name:"Flying Kick",    dmgMult:1.8, mp:8,  cd:2,  range:4,   effect:"dash_line", desc:"Leap forward, strike with both feet." },
      { id:"chi_palm",      name:"Chi Palm",       dmgMult:2.2, mp:20, cd:4,  range:3,   effect:"melee_arc", desc:"Palm strike releases a shock wave." },
      { id:"iron_body",     name:"Iron Body",      dmgMult:0,   mp:25, cd:15, range:0,   effect:"self_buff", desc:"Stone skin — -50% dmg taken for 8s." },
      { id:"dragon_fist",   name:"Dragon Fist",    dmgMult:5.5, mp:90, cd:40, range:6,   effect:"aoe_circle",desc:"Ten-thousand-strike combo erupts outward." },
    ]},
  dark_knight: { name:"Dark Knight", desc:"Cursed greatsword, life for power", color:"#7e57c2", startWeapon:"cursed_greatsword",
    route:"A ruined tower to the west hides the last of the Dark Oath.",
    unlockLevels:[1,4,8,15],
    skills:[
      { id:"blood_slash",   name:"Blood Slash",    dmgMult:2.2, mp:5,  cd:2,  range:3.2, effect:"melee_arc", desc:"Heavy slash, costs 5% HP to cast." },
      { id:"dread_aura",    name:"Dread Aura",     dmgMult:0,   mp:25, cd:15, range:0,   effect:"self_buff", desc:"+50% ATK, lose HP over time." },
      { id:"soul_reap",     name:"Soul Reap",      dmgMult:3.0, mp:30, cd:6,  range:8,   effect:"lifesteal", desc:"Steal life from all nearby foes." },
      { id:"oblivion",      name:"Oblivion",       dmgMult:6.5, mp:100,cd:50, range:14,  effect:"aoe_circle",desc:"Release the curse — massive AoE, heavy HP cost." },
    ]},
};

// ---- Character Appearance Options (MapleStory-style) ----
const APPEARANCE = {
  genders: [
    { id:"male",   label:"Male" },
    { id:"female", label:"Female" },
    { id:"other",  label:"Androgynous" },
  ],
  skinTones: [
    { id:"pale",    label:"Pale",    color:"#f1d4b3" },
    { id:"fair",    label:"Fair",    color:"#e4b996" },
    { id:"tan",     label:"Tan",     color:"#c69573" },
    { id:"bronze",  label:"Bronze",  color:"#a87553" },
    { id:"brown",   label:"Brown",   color:"#7b4f35" },
    { id:"deep",    label:"Deep",    color:"#4e301e" },
    { id:"ashen",   label:"Ashen",   color:"#b8b4ae" },
    { id:"shadow",  label:"Shadow",  color:"#5a4a6e" },
  ],
  hairStyles: [
    { id:"short",     label:"Short" },
    { id:"spiky",     label:"Spiky" },
    { id:"bowl",      label:"Bowl" },
    { id:"swept",     label:"Swept" },
    { id:"ponytail",  label:"Ponytail" },
    { id:"long",      label:"Long" },
    { id:"braided",   label:"Braided" },
    { id:"mohawk",    label:"Mohawk" },
    { id:"topknot",   label:"Topknot" },
    { id:"bald",      label:"Bald" },
  ],
  hairColors: [
    { id:"black",    label:"Black",    color:"#1b1b1b" },
    { id:"brown",    label:"Brown",    color:"#5a3a22" },
    { id:"auburn",   label:"Auburn",   color:"#8a3a1a" },
    { id:"blonde",   label:"Blonde",   color:"#e6c36f" },
    { id:"platinum", label:"Platinum", color:"#e8e8ee" },
    { id:"red",      label:"Red",      color:"#c53a2a" },
    { id:"pink",     label:"Pink",     color:"#ff8aa8" },
    { id:"violet",   label:"Violet",   color:"#8a4fb8" },
    { id:"blue",     label:"Blue",     color:"#4a7fc8" },
    { id:"teal",     label:"Teal",     color:"#2aa89a" },
    { id:"green",    label:"Green",    color:"#4a8a3a" },
    { id:"white",    label:"White",    color:"#f5f5ff" },
  ],
  eyeShapes: [
    { id:"round",    label:"Round" },
    { id:"sharp",    label:"Sharp" },
    { id:"narrow",   label:"Narrow" },
    { id:"hooded",   label:"Hooded" },
    { id:"downturn", label:"Downturn" },
  ],
  eyeColors: [
    { id:"brown",   label:"Brown",   color:"#5a3a20" },
    { id:"hazel",   label:"Hazel",   color:"#8a6a38" },
    { id:"amber",   label:"Amber",   color:"#c48a20" },
    { id:"green",   label:"Green",   color:"#3a8a4a" },
    { id:"blue",    label:"Blue",    color:"#3a6ac8" },
    { id:"cyan",    label:"Cyan",    color:"#3acadc" },
    { id:"violet",  label:"Violet",  color:"#8a4fc8" },
    { id:"red",     label:"Red",     color:"#c83a3a" },
    { id:"gold",    label:"Gold",    color:"#e8c23a" },
    { id:"silver",  label:"Silver",  color:"#c8c8d8" },
  ],
  faceMarks: [
    { id:"none",     label:"None" },
    { id:"freckles", label:"Freckles" },
    { id:"scar",     label:"Scar" },
    { id:"mole",     label:"Beauty Mark" },
    { id:"tattoo",   label:"Tribal Ink" },
    { id:"warpaint", label:"War Paint" },
    { id:"rune",     label:"Arcane Rune" },
    { id:"mask",     label:"Half Mask" },
  ],
  brows: [
    { id:"straight", label:"Straight" },
    { id:"arched",   label:"Arched" },
    { id:"thick",    label:"Thick" },
    { id:"thin",     label:"Thin" },
    { id:"split",    label:"Split" },
  ],
  mouths: [
    { id:"neutral", label:"Neutral" },
    { id:"smirk",   label:"Smirk" },
    { id:"smile",   label:"Smile" },
    { id:"frown",   label:"Frown" },
    { id:"grin",    label:"Grin" },
  ],
  bodyTypes: [
    { id:"slim",     label:"Slim",     heightMod:-0.05 },
    { id:"standard", label:"Standard", heightMod: 0    },
    { id:"tall",     label:"Tall",     heightMod: 0.08 },
    { id:"stocky",   label:"Stocky",   heightMod:-0.02 },
  ],
  voices: [
    { id:"soft",      label:"Soft" },
    { id:"standard",  label:"Standard" },
    { id:"deep",      label:"Deep" },
    { id:"breathy",   label:"Breathy" },
    { id:"gravelly",  label:"Gravelly" },
  ],
};

const DEFAULT_APPEARANCE = {
  gender:   "male",
  skin:     "fair",
  hair:     "short",
  hairColor:"brown",
  eye:      "round",
  eyeColor: "brown",
  mark:     "none",
  brow:     "straight",
  mouth:    "neutral",
  body:     "standard",
  voice:    "standard",
};

// ---- NPCs ----
const NPCS = {
  aldric: {
    name:"Aldric the Blacksmith", role:"merchant", color:"#8B4513",
    dialog:"My grandfather forged blades for the original heroes. When they vanished, his hammer went cold for a decade. I keep the forge lit in their memory. Browse my wares — every edge I sell carries a piece of that oath.",
    portrait:"[A]",
    shop:["fire_herb","purified_water","moon_petal","health_potion","mana_potion","iron_dagger","damage_potion"],
    shopPrices:{"fire_herb":8,"purified_water":6,"moon_petal":20,"health_potion":25,"mana_potion":20,"iron_dagger":35,"damage_potion":40},
    hint:"The hero Theos once said: 'A dull blade kills its wielder before the enemy.' Words to live by.",
  },
  mira: {
    name:"Mira the Alchemist", role:"trainer_alchemist", color:"#4CAF50",
    dialog:"Alchemy was how the heroes survived the Veil's corruption. Liora — the healer among the Seven — she wrote the formulae I still use. The mana in these lands warps ingredients in ways science cannot explain. Mix carefully.",
    portrait:"[M]",
    hint:"Recipe hint: Slime Gel + Fire Herb + Purified Water = Health Potion. Liora's original recipe.",
  },
  enkara: {
    name:"Enkara the Enchantress", role:"trainer_enchanter", color:"#9c27b0",
    dialog:"The altar you see was built by Maren, the enchantress among the Seven. She could listen to the intent woven into raw mana. I am... a poor student of her art. But the altar remembers, even if I forget.",
    portrait:"[E]",
    hint:"Hint: slime_gel + healing_enchantment + purified_water = Regen Ring. One of Maren's lesser creations.",
  },
  garrison: {
    name:"Sir Garrison", role:"trainer_knight", color:"#607d8b",
    dialog:"I trained under a man who trained under Theos himself — the swordsman among the Seven. Three generations of technique, passed blade to blade. You wish to become a Sword Saint? Then earn it. Theos never took a step he hadn't already won in his mind.",
    portrait:"[G]",
  },
  beast_tamer: {
    name:"Ryuk the Beast Tamer", role:"trainer_summoner", color:"#7c4dff",
    dialog:"The hero Fenris bound his soul to wolves — but he misunderstood. You don't bind a beast. You ask, and you listen. The monsters born from mana are not evil. They are confused, frightened, lashing out at a world they didn't choose. Earn their respect.",
    portrait:"[R]",
  },
  arcane_scholar: {
    name:"Velius the Scholar", role:"lore_master", color:"#1565c0",
    dialog:"I have spent forty years studying the Veil. The fire imps migrating closer, the golems stirring in the tundra — it all points to the same conclusion. The seal is weakening. The heroes' sacrifice bought us three centuries. I fear we have spent them poorly.",
    portrait:"[V]",
    hint:"The golems carry shards of Irina's seal-ice. Each one you destroy weakens the barrier a fraction more. Think on that.",
  },
  wandering_merchant: {
    name:"Kael the Wanderer", role:"rare_merchant", color:"#6d4c41",
    dialog:"I've walked from the Wolfwood to the Badlands and back. Found these goods in places that would kill a lesser merchant. That frost staff? Pulled it from a frozen watchtower near where Irina fell. The dragon bone? Don't ask. Just... don't ask.",
    portrait:"[K]",
    shop:["frost_staff","crossbow","golem_plate","shield_potion","power_elixir","dark_arrow","imp_ash","dragon_bone"],
    shopPrices:{"frost_staff":120,"crossbow":80,"golem_plate":320,"shield_potion":70,"power_elixir":130,"dark_arrow":22,"imp_ash":18,"dragon_bone":150},
  },
  // ---- Road guide NPCs ----
  gate_warden: {
    name:"Captain Roth", role:"guide", color:"#8090a0",
    dialog:"Halt, Candidate. I've stood at this gate for twenty years, waiting for someone the System would Mark. You're the first. The road ahead passes through six biomes — each one deadlier than the last. The original heroes walked this same path three centuries ago. Not all of them came back. Look for the lore stones along the way. And rest at the shrines — their light still remembers Liora's healing touch.",
    portrait:"[R]",
    hint:"Verdant Fields (LV 1-5) → Ruins (LV 5-8) → Wolfwood (LV 6-9) → Marsh (LV 7-10) → Tundra (LV 10-15) → Badlands (LV 11+) → Boss Arena",
  },
  south_scout: {
    name:"Elena the Scout", role:"guide", color:"#4caf50",
    dialog:"You're new, aren't you? The Verdant Fields look peaceful, but the mana here has been thickening for months. Slimes are forming faster than we can clear them. Fire imps too — they weren't here a year ago. Something further down the road is stirring, and the corruption is spreading backward. Follow the road. It never branches, but it gets darker.",
    portrait:"[E]",
    hint:"Kill slimes and imps to reach LV 3-5, then press onward along the road. Rest at shrines to heal.",
  },
  east_guide: {
    name:"Marcus the Outrider", role:"guide", color:"#607d8b",
    dialog:"These ruins were the Academy of the Veil — where the Seven trained before they sealed the rift. The skeleton soldiers here were once students who failed the trials. Three centuries dead and still marching their patrol routes. Further along, the Wolfwood — Fenris bound his soul to those wolves. They're smarter than any beast has a right to be.",
    portrait:"[M]",
    hint:"Ruins: Skeletons & Archers (LV 5-8) | Wolfwood ahead: Shadow Wolves (LV 6-9). Stay on the road.",
  },
  west_guide: {
    name:"Old Hermit Silas", role:"guide", color:"#5d4037",
    dialog:"Heh. Made it past the wolves. Fenris would've been proud. But the Shadow Marsh is next — it ate three Candidates before you. The wraiths there aren't monsters. They're echoes of the people the marsh erased. Names, memories, purpose — all dissolved into purple mist. Beyond that, the Frost Tundra. Irina died there, sealing a fragment of the rift with her own body. The ice never melted.",
    portrait:"[S]",
    hint:"Shadow Marsh: Wraiths & Crawlers (LV 7-10) | Frost Tundra beyond (LV 10-15). Watch for poison in the marsh.",
  },
  north_scout: {
    name:"Frost Scout Irina", role:"guide", color:"#4fc3f7",
    dialog:"Yes, I was named after the hero. My grandmother saw her walk into the blizzard and never return. Turn back if you're below level 10 — the Ice Golems carry shards of Irina's seal, and they hit like avalanches. Past the tundra, the Volcanic Badlands — where the Veil bleeds raw mana from the earth. And at the end... the Warden. The last of the Seven. He's been guarding the final seal for three hundred years. Whatever's left of him, it isn't mercy.",
    portrait:"[I]",
    hint:"Frost Tundra: Ice Golems & Frost Wolves (LV 10-15) | Volcanic Badlands (LV 12-18) | The Warden awaits at road's end.",
  },
};

// ---- Shop data ----
const SHOP_ITEMS = {
  aldric: [
    { id:"fire_herb", price:8 }, { id:"purified_water", price:6 }, { id:"moon_petal", price:20 },
    { id:"health_potion", price:25 }, { id:"mana_potion", price:20 },
    { id:"iron_dagger", price:35 }, { id:"damage_potion", price:40 },
    { id:"mana_shard", price:60 }, { id:"fire_enchantment", price:80 },
    { id:"healing_enchantment", price:50 },
  ],
  wandering_merchant: [
    { id:"frost_staff", price:120 }, { id:"crossbow", price:80 },
    { id:"golem_plate", price:320 }, { id:"dragon_blade", price:800 },
    { id:"shield_potion", price:70 }, { id:"power_elixir", price:130 },
    { id:"dark_arrow", price:22 }, { id:"imp_ash", price:18 },
    { id:"dragon_bone", price:150 }, { id:"golem_shard", price:65 },
  ],
};

// ---- XP Table (Level 1-100) ----
// Uses exponential formula: base * 1.3^(level-1) for levels 1-30, then scaled for 31-100
const XP_TABLE = [
  0,100,250,450,700,1000,1400,1900,2500,3200,4000,
  5000,6200,7600,9200,11000,13000,15500,18500,22000,26000,
  30500,35500,41000,47000,54000,62000,71000,81000,92000,105000,
  // Levels 31-100: exponential growth for endgame
  122000,141000,163000,189000,219000,254000,294000,341000,395000,458000,
  530000,614000,712000,825000,956000,1108000,1285000,1490000,1727000,2002000,
  2319000,2689000,3118000,3617000,4191000,4851000,5614000,6500000,7529000,8722000,
  10096000,11683000,13523000,15660000,18150000,21072000,24412000,28261000,32730000,37948000,
  43950000,50894000,58962000,68348000,79265000,92054000,106685000,123737000,143040000,165546000,
  191606000,221903000,256752000,297348000,344463000,398917000,461684000,534149000,617897000,714794000,
  828090000,959187000,1111557000,1286783000,1491809000,1729315000,2004775000,2326018000,2697421000,3127257000
];


// ---- Quests ----
const QUESTS = [
  {
    id: "q_first_blood",
    title: "First Blood",
    giver: "garrison",
    desc: "The castle needs defenders. Head out along the road and slay 3 Mana Slimes in the Verdant Fields just beyond the gate.",
    objectives: [{ type:"kill", target:"slime", label:"Mana Slime", needed:3, current:0 }],
    rewards: { xp:120, gold:30, items:[{ id:"health_potion", qty:2 }] },
    status: "available",
    main: true,
  },
  {
    id: "q_skeleton_threat",
    title: "Skeleton Threat",
    giver: "garrison",
    desc: "Skeleton soldiers patrol the ancient ruins further along the road. Defeat 5 of them and push them back.",
    objectives: [{ type:"kill", target:"skeleton_soldier", label:"Skeleton Soldier", needed:5, current:0 }],
    rewards: { xp:400, gold:80, items:[{ id:"mana_shard", qty:2 }] },
    status: "available",
    prereq: "q_first_blood",
  },
  {
    id: "q_wolf_pelts",
    title: "Shadow Pelts",
    giver: "beast_tamer",
    desc: "The Shadow Wolves roam the Wolfwood past the ruins. Hunt them and bring me 3 Shadow Pelts.",
    objectives: [{ type:"collect", target:"shadow_pelt", label:"Shadow Pelt", needed:3, current:0 }],
    rewards: { xp:600, gold:120, items:[{ id:"moon_petal", qty:3 }] },
    status: "available",
  },
  {
    id: "q_alchemist_supplies",
    title: "Alchemist Supplies",
    giver: "mira",
    desc: "My stores are running low. Gather 5 Fire Herbs and 5 Purified Water for my experiments.",
    objectives: [
      { type:"collect", target:"fire_herb",      label:"Fire Herb",       needed:5, current:0 },
      { type:"collect", target:"purified_water", label:"Purified Water",  needed:5, current:0 },
    ],
    rewards: { xp:300, gold:60, items:[{ id:"mana_potion", qty:3 }] },
    status: "available",
  },
  {
    id: "q_wolf_threat",
    title: "Wolfsbane",
    giver: "garrison",
    desc: "Shadow Wolves have been spotted deep in the Wolfwood. Eliminate 3 of them.",
    objectives: [{ type:"kill", target:"shadow_wolf", label:"Shadow Wolf", needed:3, current:0 }],
    rewards: { xp:800, gold:150, items:[{ id:"shadow_crystal", qty:1 }] },
    status: "available",
    prereq: "q_skeleton_threat",
  },
  {
    id: "q_enchant_intro",
    title: "The Altar Awakens",
    giver: "enkara",
    desc: "Bring me 2 Slime Gel and 1 Mana Shard. We will perform a basic enchantment together.",
    objectives: [
      { type:"collect", target:"slime_gel",   label:"Slime Gel",   needed:2, current:0 },
      { type:"collect", target:"mana_shard",  label:"Mana Shard",  needed:1, current:0 },
    ],
    rewards: { xp:250, gold:40, items:[{ id:"healing_enchantment", qty:1 }] },
    status: "available",
  },
  {
    id: "q_fallen_king",
    title: "The Fallen King",
    giver: "aldric",
    desc: "The Skeleton King stirs deep in the Frost Tundra, far along the road. Slay it before it marches on the castle.",
    objectives: [{ type:"kill", target:"skeleton_king", label:"Skeleton King", needed:1, current:0 }],
    rewards: { xp:3000, gold:500, items:[{ id:"fire_enchantment", qty:1 }, { id:"mana_crystal", qty:2 }] },
    status: "available",
    minLevel: 10,
    main: true,
  },
  {
    id: "q_imp_hunt",
    title: "Imp Infestation",
    giver: "arcane_scholar",
    desc: "Fire Imps swarm the Verdant Fields and the ancient ruins along the road. Slay 5 of them and bring back their ash for my research.",
    objectives: [
      { type:"kill",    target:"fire_imp", label:"Fire Imp",  needed:5, current:0 },
      { type:"collect", target:"imp_ash",  label:"Imp Ash",   needed:3, current:0 },
    ],
    rewards: { xp:350, gold:75, items:[{ id:"frost_staff", qty:1 }] },
    status: "available",
  },
  {
    id: "q_golem_study",
    title: "Golem Analysis",
    giver: "arcane_scholar",
    desc: "Stone golems guard the Volcanic Badlands near the end of the road. Defeat 2 of them and recover their shards for my research.",
    objectives: [
      { type:"kill",    target:"stone_golem", label:"Stone Golem",  needed:2, current:0 },
      { type:"collect", target:"golem_shard", label:"Golem Shard",  needed:2, current:0 },
    ],
    rewards: { xp:800, gold:160, items:[{ id:"golem_plate", qty:1 }] },
    status: "available",
    prereq: "q_imp_hunt",
    minLevel: 8,
  },
  {
    id: "q_bone_drake",
    title: "The Bone Drake",
    giver: "arcane_scholar",
    desc: "A Bone Dragon has risen at the far end of the road, deep in the Volcanic Badlands. This is unprecedented. Slay it before it destroys everything.",
    objectives: [{ type:"kill", target:"bone_dragon", label:"Bone Dragon", needed:1, current:0 }],
    rewards: { xp:4000, gold:700, items:[{ id:"dragon_blade", qty:1 }] },
    status: "available",
    prereq: "q_golem_study",
    minLevel: 14,
    main: true,
  },
  {
    id: "q_dungeon",
    title: "The Warden's Sanctum",
    giver: "gate_warden",
    desc: "At the very end of the road, past the Volcanic Badlands, a dark arena awaits. The Warden guards the passage. Defeat it to claim a weapon worthy of your class.",
    objectives: [{ type:"kill", target:"dungeon_boss", label:"The Warden", needed:1, current:0 }],
    rewards: { xp:2000, gold:400 },
    status: "available",
    minLevel: 8,
    main: true,
  },
  {
    id: "q_rare_materials",
    title: "Kael's Curiosities",
    giver: "wandering_merchant",
    desc: "I collect the unusual. Bring me 2 Imp Ash and 5 Dark Arrows -- they're more valuable than you think.",
    objectives: [
      { type:"collect", target:"imp_ash",   label:"Imp Ash",    needed:2, current:0 },
      { type:"collect", target:"dark_arrow", label:"Dark Arrow", needed:5, current:0 },
    ],
    rewards: { xp:400, gold:100, items:[{ id:"power_elixir", qty:2 }, { id:"shield_potion", qty:2 }] },
    status: "available",
  },
];

// ---- Dungeon reward weapon per class ----
const DUNGEON_REWARDS = {
  sword_saint:    "runic_longsword",
  mage:           "abyssal_rod",
  necromancer:    "grave_scepter",
  summoner:       "soul_lantern",
  magic_engineer: "arcane_wrench",
  alchemist:      "verdant_staff",
  enchanter:      "runeweaver_glove",
  ranger:         "runic_longsword",
  thief:          "runeweaver_glove",
  paladin:        "runic_longsword",
  monk:           "runeweaver_glove",
  dark_knight:    "runic_longsword",
};

// Skills that require ground targeting (others execute immediately)
const NEEDS_TARGETING = new Set([
  "projectile","aoe_circle","aoe_big","dash_line","chain","trap","turret",
  "lifesteal","debuff","summon",
]);
