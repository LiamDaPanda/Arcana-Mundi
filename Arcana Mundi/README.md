# Arcana Mundi

A single-player Three.js first-person RPG with a full 1-100 campaign, prestige, endless dungeon, and weekly world bosses.

## Features

### Campaign
- 6 biomes + 3 endgame zones across a level 1-100 progression
- 7 classes with skill trees
- 25+ monster types with scaling difficulty
- Story system with 20+ narrative beats
- 3 save slots + autosave, difficulty modes (Easy/Normal/Hard)
- Combo & crit mechanics, inventory, equipment, enchantment/crafting

### Endgame
- **Prestige / Ascension**: reset at level 100 for a permanent damage multiplier (`1.2^prestigeLevel`) across tiers Novice -> Ascendant -> Immortal -> Eternal -> Godslayer -> Transcendent
- **Endless Dungeon**: procedural floors with scaling HP/damage; bosses every 10, legendary drops every 5
- **World Bosses**: deterministic weekly rotation across the 6 biomes

### Tech
- Three.js r128, PBR materials, bloom post-processing
- Web Audio API procedural SFX
- LocalStorage save system
- Pure static client - no server, no backend

## Run Locally

Open `index.html` in a modern browser, or serve the folder:

```bash
npx serve .
```

Visit `http://localhost:3000`.

## Controls

| Key | Action |
|-----|--------|
| WASD | Move |
| Mouse | Look (click to lock) |
| LMB / Space | Attack |
| Shift | Sprint / Dodge |
| 1-4 | Cast skills |
| Tab | Inventory |
| C | Character panel |
| Q | Quests |
| K | Skills |
| E | Interact (tables, NPCs, shrines) |
| F | Loot / Talk to NPCs |
| P | Prestige (at level 100) |
| F5 | Quick save |
| F9 | Quick load |
| Esc | Pause menu |

## Progression

1. **Level 1-30**: main story across 6 biomes
2. **Level 31-100**: endgame zones (Shadow Caverns, Void Rifts, Ethereal Realm) and endgame quests
3. **Level 100**: ascend via Prestige for permanent bonuses
4. **Endgame**: endless dungeon + weekly world bosses

## Project Structure

```
arcana-mundi/
|-- index.html
|-- style.css
|-- js/
|   |-- main.js              # game loop
|   |-- player.js            # character controller
|   |-- world.js             # terrain & NPCs
|   |-- monsters.js          # enemy AI
|   |-- combat.js            # skills & damage
|   |-- effects.js           # particles
|   |-- ui.js                # HUD & menus
|   |-- input.js             # keyboard/mouse
|   |-- data.js              # items, monsters, XP table
|   |-- inventory.js
|   |-- crafting.js          # enchantments
|   |-- quests.js
|   |-- story.js
|   |-- save.js
|   |-- tutorial.js
|   |-- dungeon.js
|   |-- prestige.js          # ascension
|   |-- endlessDungeon.js    # procedural floors
|   |-- worldBosses.js       # weekly bosses
|   `-- sfx.js
|-- .gitignore
`-- README.md
```

## Browser Support

Chrome/Brave/Edge 90+, Firefox 88+, Safari 14+.

## License

MIT.
