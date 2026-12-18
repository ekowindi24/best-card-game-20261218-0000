// Tidebound Relics — the card pool, the captains you duel, and the relics
// you can win. Every card is an original tide-creature or sea-spell: a cost
// in tide gems, attack and health for creatures, and one readable rule.
//
// Keywords (shown on the card, resolved in engine.js):
//   Guard   — enemies in this lane must clash with it (it already does);
//             unopposed lane damage is redirected onto it.
//   Swift   — strikes the moment it is played, before the Clash.
//   Venom   — any creature it damages in a clash is destroyed.
//   Surge   — a bonus that fires the moment the card is played.
//   Aegis   — ignores the first damage it would take each battle.

export const LANES = [
  { id: "reef",    name: "🪸 Coral Reef",  effect: "Creatures summoned here gain +2 Health." },
  { id: "current", name: "🌊 Swift Current", effect: "Creatures here strike for +1 in the Clash." },
  { id: "abyss",   name: "🕳️ The Abyss",   effect: "A creature that wins here draws its owner a card." },
];

const C = (id, name, cost, atk, hp, icon, hue, rarity, text, extra = {}) =>
  ({ id, name, kind: "creature", cost, atk, hp, icon, hue, rarity, text, ...extra });
const S = (id, name, cost, icon, hue, rarity, text, spell) =>
  ({ id, name, kind: "spell", cost, atk: 0, hp: 0, icon, hue, rarity, text, spell });

export const CARDS = [
  // ---- cheap creatures: the early game ---------------------------------
  C("minnow",   "Lantern Minnow",  1, 2, 1, "🐟", 190, "common", "Surge: draw a card.", { surge: "draw1" }),
  C("crab",     "Bulwark Crab",    1, 1, 4, "🦀", 12,  "common", "Guard. A wall with claws.", { guard: true }),
  C("urchin",   "Glass Urchin",    1, 3, 1, "✹",  265, "common", "Venom. One prick is enough.", { venom: true }),
  C("shrimp",   "Dart Shrimp",     1, 2, 2, "🦐", 340, "common", "Swift. Strikes the moment it lands.", { swift: true }),
  C("oyster",   "Pearl Oyster",    2, 0, 6, "🦪", 45,  "common", "Guard. Surge: gain 4 Shells.", { guard: true, surge: "shells4" }),
  C("jelly",    "Drift Jelly",     2, 2, 3, "🪼", 290, "common", "Surge: freeze the enemy across from it.", { surge: "freezeLane" }),
  C("eel",      "Spark Eel",       2, 3, 2, "⚡", 55,  "common", "Surge: deal 1 damage to the enemy hero.", { surge: "pingHero" }),
  C("turtle",   "Reefback Turtle", 2, 2, 5, "🐢", 140, "common", "Aegis. Slow, certain, armoured.", { aegis: true }),
  C("seahorse", "Banner Seahorse", 2, 2, 3, "♞",  200, "rare",   "Surge: your other creatures gain +1 Attack.", { surge: "buffTeamAtk" }),
  C("squid",    "Ink Squid",       3, 3, 3, "🦑", 230, "common", "Surge: draw a card, then freeze a lane enemy.", { surge: "drawFreeze" }),
  C("ray",      "Moon Ray",        3, 4, 3, "🌙", 215, "rare",   "Swift. It hunts by moonlight.", { swift: true }),
  C("shark",    "Reef Shark",      3, 4, 4, "🦈", 205, "common", "No tricks. Just teeth."),
  C("octopus",  "Knot Octopus",    3, 2, 6, "🐙", 320, "rare",   "Guard. Surge: heal your hero for 3.", { guard: true, surge: "heal3" }),
  C("siren",    "Siren of Shoals", 4, 3, 5, "🧜", 175, "rare",   "Surge: return the enemy across from it to its hand.", { surge: "bounceLane" }),
  C("narwhal",  "Lance Narwhal",   4, 5, 4, "🦄", 195, "rare",   "Swift, Venom. The unicorn of the deep.", { swift: true, venom: true }),
  C("golem",    "Coral Golem",     4, 3, 8, "🗿", 20,  "rare",   "Guard, Aegis. The reef stands up.", { guard: true, aegis: true }),
  C("phoenix",  "Tide Phoenix",    5, 5, 5, "🔥", 25,  "epic",   "Surge: deal 2 damage to every enemy creature.", { surge: "nova2" }),
  C("serpent",  "Storm Serpent",   5, 6, 5, "🐍", 160, "epic",   "Surge: deal 3 damage to the enemy hero.", { surge: "boltHero" }),
  C("whale",    "Elder Whale",     6, 6, 10, "🐋", 210, "epic",  "Guard. Surge: heal your hero for 6.", { guard: true, surge: "heal6" }),
  C("kraken",   "The Kraken",      7, 8, 8, "👁️", 275, "legend", "Swift, Guard. It was only sleeping.", { swift: true, guard: true }),
  C("leviathan","Leviathan Prime", 8, 10, 10, "🐉", 150, "legend", "Aegis, Venom. The tide itself, angry.", { aegis: true, venom: true }),

  // ---- spells -----------------------------------------------------------
  S("riptide",  "Riptide",        1, "🌀", 195, "common", "Deal 2 damage to the enemy creature in a lane.", "laneDamage2"),
  S("mend",     "Mending Tide",   1, "💧", 185, "common", "Heal your hero for 5.", "heal5"),
  S("chart",    "Star Chart",     1, "🗺️", 45,  "common", "Draw 2 cards.", "draw2"),
  S("harpoon",  "Harpoon",        2, "🔱", 30,  "common", "Deal 4 damage to the enemy creature in a lane.", "laneDamage4"),
  S("frost",    "Deep Frost",     2, "❄️", 200, "rare",   "Freeze every enemy creature. They skip the next Clash.", "freezeAll"),
  S("surge",    "Rising Surge",   2, "🌊", 190, "rare",   "Your creatures gain +2 Attack this Clash.", "teamSurge"),
  S("plunder",  "Plunder",        2, "💰", 48,  "rare",   "Gain 9 Shells and draw a card.", "plunder"),
  S("maelstrom","Maelstrom",      4, "🌪️", 240, "epic",   "Deal 3 damage to every enemy creature.", "nova3"),
  S("secondwind","Second Wind",   3, "🍃", 130, "epic",   "Heal your hero for 8 and draw 2 cards.", "secondWind"),
  S("tsunami",  "Tsunami",        6, "🌊", 205, "legend", "Destroy every enemy creature. Deal 3 to their hero.", "tsunami"),
];

export const CARD_BY_ID = Object.fromEntries(CARDS.map((c) => [c.id, c]));

// The deck you sail with. Drafting after each victory grows and sharpens it.
export const STARTER_DECK = [
  "minnow", "minnow", "crab", "crab", "shrimp", "urchin",
  "jelly", "eel", "turtle", "squid", "shark", "octopus",
  "shrimp", "shark", "seahorse", "ray",
  "riptide", "mend", "chart", "harpoon",
];

// Eight captains guard the relic vault; the eighth is the boss. Each has a
// face, a hero power, a deck flavour and more health than the last. Their
// hands are scouted — you always see what they hold, so every loss is a
// lesson, never a surprise.
export const CAPTAINS = [
  { name: "Pippa Brine",    title: "Smuggler of the Shallows", face: "🦜", hp: 22,
    power: "Pocket Sand: deal 1 to your hero.", deck: ["minnow","shrimp","crab","eel","jelly","minnow","shrimp","riptide","shark","turtle"] },
  { name: "Old Man Gull",   title: "Keeper of the Light",      face: "🦉", hp: 25,
    power: "Lantern Light: heal himself for 2.", deck: ["crab","oyster","turtle","jelly","minnow","octopus","mend","crab","shark","eel"] },
  { name: "Captain Vex",    title: "The Reef Shark",           face: "🦈", hp: 27,
    power: "Blood in the Water: his creatures gain +1 Attack.", deck: ["shark","shrimp","urchin","eel","shark","ray","harpoon","minnow","squid","shark"] },
  { name: "Madame Pearl",   title: "Pearl Diver Supreme",      face: "🦪", hp: 29,
    power: "Polished Pearl: draw a card.", deck: ["oyster","seahorse","jelly","squid","siren","chart","turtle","octopus","ray","plunder"] },
  { name: "The Drowned King", title: "Monarch of Wrecks",      face: "👑", hp: 33,
    power: "Grave Tide: deal 1 to every creature of yours.", deck: ["golem","octopus","squid","jelly","frost","turtle","serpent","crab","siren","harpoon"] },
  { name: "Sister Tempest", title: "Stormcaller",              face: "⛈️", hp: 35,
    power: "Squall: deal 2 to your hero.", deck: ["eel","ray","serpent","phoenix","shrimp","maelstrom","eel","shark","narwhal","riptide"] },
  { name: "Admiral Frost",  title: "The Frozen Fleet",         face: "🧊", hp: 38,
    power: "Deep Freeze: freeze your strongest creature.", deck: ["turtle","golem","jelly","frost","whale","octopus","squid","narwhal","mend","golem"] },
  { name: "THE KRAKEN'S KEEPER", title: "Warden of the Vault", face: "🐙", hp: 46, boss: true,
    power: "Awaken: summon a Tentacle (3/3) in an empty lane.", deck: ["kraken","serpent","phoenix","whale","leviathan","siren","tsunami","golem","narwhal","maelstrom","octopus","shark"] },
];

// Relics are permanent run upgrades, won from elite paths and treasure.
export const RELICS = [
  { id: "compass",  icon: "🧭", name: "Coral Compass",   text: "Draw +1 card at the start of each battle." },
  { id: "anchor",   icon: "⚓", name: "Iron Anchor",     text: "Your hero takes 1 less damage from each lane." },
  { id: "conch",    icon: "🐚", name: "War Conch",       text: "Your creatures strike for +1 in the Swift Current (now +2)." },
  { id: "lantern",  icon: "🏮", name: "Abyss Lantern",   text: "Start each battle with +1 tide gem." },
  { id: "pearl",    icon: "🔮", name: "Moon Pearl",      text: "Heal 4 after every victory." },
  { id: "net",      icon: "🕸️", name: "Silver Net",      text: "Enemy creatures enter play with −1 Health." },
  { id: "flag",     icon: "🏴‍☠️", name: "Black Flag",      text: "Gain +6 Shells after every victory." },
  { id: "heart",    icon: "💙", name: "Heart of the Reef", text: "+8 max Health, healed at once." },
  { id: "lens",     icon: "🔭", name: "Spyglass",        text: "Your hero power costs 1 less." },
  { id: "crown",    icon: "👑", name: "Drowned Crown",   text: "Your Guard creatures also gain Aegis." },
];

export const DIFFICULTIES = [
  { id: "calm",  name: "🌤️ Calm Seas",  enemyHp: -4, enemyAtk: 0, note: "Captains −4 Health" },
  { id: "storm", name: "🌩️ Storm",      enemyHp: 0,  enemyAtk: 0, note: "The intended voyage" },
  { id: "abyss", name: "🌑 The Abyss",  enemyHp: 6,  enemyAtk: 1, note: "Captains +6 Health, +1 Attack" },
];
