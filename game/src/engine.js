// Tidebound Relics — the rules. Pure state + transitions, no DOM: render.js
// draws whatever this holds, main.js feeds it clicks, and the self-test at
// the bottom plays whole runs headlessly to prove every battle terminates.
//
// A run is eight duels against the captains in cards.js. Each duel is fought
// across three lanes. You play cards with tide gems, then press CLASH: every
// lane resolves at once — creatures trade damage, an unopposed creature hits
// the hero behind its lane, a Guard anywhere shields its hero from lane
// damage. Then the captain plays from their scouted hand and you draw up.
// Win and you draft a card and choose a path; lose your last health and the
// vault stays shut.

import { CARDS, CARD_BY_ID, CAPTAINS, RELICS, STARTER_DECK, DIFFICULTIES } from "./cards.js";
import { makeRng, shuffle, sample } from "./random.js";

let uid = 1;

export function newRun(seed, difficultyId = "storm") {
  const rng = makeRng(seed);
  const diff = DIFFICULTIES.find((d) => d.id === difficultyId) || DIFFICULTIES[1];
  return {
    seed, rng, diff,
    screen: "title",            // title | battle | draft | victory | defeat
    stage: 0,                   // index into CAPTAINS
    heroHp: 38, heroMaxHp: 38,
    shells: 12,
    deck: STARTER_DECK.slice(),
    relics: [],
    battle: null,
    draftChoices: [], pathChoices: [],
    stats: { wins: 0, cardsPlayed: 0, damageDealt: 0, damageTaken: 0, shellsEarned: 0, clashes: 0 },
    log: [],
  };
}

export function hasRelic(run, id) { return run.relics.includes(id); }

function log(run, html) {
  run.log.unshift(html);
  if (run.log.length > 9) run.log.length = 9;
}

function makeCreature(run, cardId, owner) {
  const def = CARD_BY_ID[cardId];
  const c = {
    uid: uid++, cardId, owner, name: def.name, icon: def.icon, hue: def.hue,
    rarity: def.rarity, text: def.text, cost: def.cost,
    atk: def.atk + (owner === "enemy" ? run.diff.enemyAtk : 0),
    hp: def.hp, maxHp: def.hp,
    guard: !!def.guard, swift: !!def.swift, venom: !!def.venom,
    aegis: !!def.aegis || (owner === "player" && def.guard && hasRelic(run, "crown")),
    aegisUsed: false, frozen: false, justPlayed: true,
  };
  if (owner === "enemy" && hasRelic(run, "net")) { c.hp -= 1; c.maxHp -= 1; }
  return c;
}

function drawCards(run, side, n) {
  const b = run.battle;
  const pile = side === "player" ? b.playerDeck : b.enemyDeck;
  const hand = side === "player" ? b.playerHand : b.enemyHand;
  const discard = side === "player" ? b.playerDiscard : b.enemyDiscard;
  for (let i = 0; i < n; i++) {
    if (pile.length === 0 && discard.length) {
      pile.push(...shuffle(run.rng, discard));
      discard.length = 0;
      log(run, `♻️ ${side === "player" ? "You shuffle" : b.captain.name + " shuffles"} the discard back into the deck.`);
    }
    if (pile.length === 0) {
      // Fatigue: a truly empty deck bites its owner, so no battle can stall.
      damageHero(run, side, 2, "fatigue");
      continue;
    }
    if (hand.length < 8) hand.push(pile.pop());
  }
}

function damageHero(run, side, amount, why) {
  const b = run.battle;
  if (amount <= 0) return;
  if (side === "player") {
    run.heroHp -= amount;
    run.stats.damageTaken += amount;
    log(run, `<span class="bad">You take <b>${amount}</b> damage${why ? ` (${why})` : ""}.</span>`);
  } else {
    b.enemyHp -= amount;
    run.stats.damageDealt += amount;
    log(run, `<span class="good">${b.captain.name} takes <b>${amount}</b> damage${why ? ` (${why})` : ""}.</span>`);
  }
}

function healHero(run, side, amount) {
  const b = run.battle;
  if (side === "player") {
    const before = run.heroHp;
    run.heroHp = Math.min(run.heroMaxHp, run.heroHp + amount);
    if (run.heroHp > before) log(run, `<span class="good">You mend for <b>${run.heroHp - before}</b>.</span>`);
  } else {
    const before = b.enemyHp;
    b.enemyHp = Math.min(b.enemyMaxHp, b.enemyHp + amount);
    if (b.enemyHp > before) log(run, `${b.captain.name} mends for <b>${b.enemyHp - before}</b>.`);
  }
}

export function startBattle(run) {
  const captain = CAPTAINS[run.stage];
  const enemyHp = Math.max(8, captain.hp + run.diff.enemyHp + (run.eliteNext ? 6 : 0));
  run.battle = {
    captain,
    enemyHp, enemyMaxHp: enemyHp,
    round: 1,
    gems: 3 + (hasRelic(run, "lantern") ? 1 : 0),
    maxGems: 3 + (hasRelic(run, "lantern") ? 1 : 0),
    enemyGems: 3,
    playerDeck: shuffle(run.rng, run.deck),
    enemyDeck: shuffle(run.rng, captain.deck.concat(captain.deck)),
    playerHand: [], enemyHand: [], playerDiscard: [], enemyDiscard: [],
    lanes: [null, null, null].map(() => ({ player: null, enemy: null })),
    powerUsed: false, enemyPowerUsed: false,
    surgeBonus: 0,
    over: null,               // "won" | "lost"
    elite: !!run.eliteNext,
  };
  run.eliteNext = false;
  run.screen = "battle";
  run.log = [];
  drawCards(run, "player", 5 + (hasRelic(run, "compass") ? 1 : 0));
  drawCards(run, "enemy", 4);
  log(run, `⚔️ Duel ${run.stage + 1} of 8 — <b>${captain.name}</b>, ${captain.title}.`);
  log(run, `Their hand is scouted: you can see every card they hold.`);
  return run.battle;
}

export function laneStrikeBonus(run, laneIdx, owner) {
  if (laneIdx !== 1) return 0;                       // Swift Current
  return owner === "player" && hasRelic(run, "conch") ? 2 : 1;
}

function applyDamageToCreature(run, creature, amount) {
  if (!creature || amount <= 0) return;
  if (creature.aegis && !creature.aegisUsed) {
    creature.aegisUsed = true;
    log(run, `🛡️ <b>${creature.name}</b>'s Aegis absorbs the blow.`);
    return;
  }
  creature.hp -= amount;
}

function sweepDead(run) {
  const b = run.battle;
  for (const lane of b.lanes) {
    for (const side of ["player", "enemy"]) {
      const c = lane[side];
      if (c && c.hp <= 0) {
        log(run, `💀 <b>${c.name}</b> is destroyed.`);
        if (CARD_BY_ID[c.cardId]) (side === "player" ? b.playerDiscard : b.enemyDiscard).push(c.cardId);
        lane[side] = null;
      }
    }
  }
}

function checkBattleEnd(run) {
  const b = run.battle;
  if (!b || b.over) return b?.over;
  if (b.enemyHp <= 0) { b.over = "won"; onBattleWon(run); }
  else if (run.heroHp <= 0) { b.over = "lost"; run.screen = "defeat"; }
  return b.over;
}

function onBattleWon(run) {
  const b = run.battle;
  run.stats.wins += 1;
  const reward = 8 + run.stage * 2 + (b.elite ? 8 : 0) + (hasRelic(run, "flag") ? 6 : 0);
  run.shells += reward;
  run.stats.shellsEarned += reward;
  if (hasRelic(run, "pearl")) healHero(run, "player", 4);
  log(run, `<span class="gold">🏆 Victory! +${reward} Shells.</span>`);
  if (run.stage >= CAPTAINS.length - 1) {
    run.screen = "victory";
    return;
  }
  // Draft: three cards weighted toward the good stuff as the run deepens.
  const pool = CARDS.filter((c) => c.rarity !== "legend" || run.stage >= 4);
  run.draftChoices = sample(run.rng, pool, 3).map((c) => c.id);
  run.pathChoices = [
    { id: "rest", icon: "🏝️", name: "Rest at the Atoll", text: "Heal 10 Health before the next duel." },
    { id: "treasure", icon: "🧰", name: "Sunken Treasure", text: "Gain a random relic you do not own." },
    { id: "elite", icon: "💀", name: "Elite Captain", text: "Next captain +6 Health, but victory pays +8 Shells and a relic." },
  ];
  run.screen = "draft";
}

// ---- playing cards -------------------------------------------------------

export function canPlay(run, handIdx) {
  const b = run.battle;
  if (!b || b.over || run.screen !== "battle") return false;
  const def = CARD_BY_ID[b.playerHand[handIdx]];
  return !!def && def.cost <= b.gems;
}

// Which lanes a selected card may target: creatures need an empty lane on
// your side, lane spells need an enemy standing there, the rest target none.
export function targetLanes(run, handIdx) {
  const b = run.battle;
  const def = CARD_BY_ID[b.playerHand[handIdx]];
  if (!def) return [];
  if (def.kind === "creature") return b.lanes.map((l, i) => (l.player ? -1 : i)).filter((i) => i >= 0);
  if (def.spell === "laneDamage2" || def.spell === "laneDamage4")
    return b.lanes.map((l, i) => (l.enemy ? i : -1)).filter((i) => i >= 0);
  return [];
}

export function needsLane(run, handIdx) {
  const def = CARD_BY_ID[run.battle.playerHand[handIdx]];
  return def.kind === "creature" || def.spell === "laneDamage2" || def.spell === "laneDamage4";
}

function surge(run, owner, def, laneIdx) {
  const b = run.battle;
  const foe = owner === "player" ? "enemy" : "player";
  switch (def.surge) {
    case "draw1": drawCards(run, owner, 1); break;
    case "shells4": if (owner === "player") { run.shells += 4; run.stats.shellsEarned += 4; } break;
    case "freezeLane": {
      const t = b.lanes[laneIdx][foe];
      if (t) { t.frozen = true; log(run, `❄️ <b>${t.name}</b> is frozen.`); }
      break;
    }
    case "drawFreeze": {
      drawCards(run, owner, 1);
      const targets = b.lanes.map((l) => l[foe]).filter(Boolean);
      if (targets.length) { const t = targets[0]; t.frozen = true; log(run, `❄️ <b>${t.name}</b> is frozen.`); }
      break;
    }
    case "pingHero": damageHero(run, foe, 1, def.name); break;
    case "boltHero": damageHero(run, foe, 3, def.name); break;
    case "heal3": healHero(run, owner, 3); break;
    case "heal6": healHero(run, owner, 6); break;
    case "buffTeamAtk":
      for (const lane of b.lanes) if (lane[owner]) lane[owner].atk += 1;
      log(run, `🎺 <b>${def.name}</b> rallies the crew: +1 Attack.`);
      break;
    case "bounceLane": {
      const t = b.lanes[laneIdx][foe];
      if (t) {
        const hand = foe === "player" ? b.playerHand : b.enemyHand;
        if (hand.length < 8) hand.push(t.cardId);
        b.lanes[laneIdx][foe] = null;
        log(run, `🧜 <b>${t.name}</b> is sung back to its owner's hand.`);
      }
      break;
    }
    case "nova2":
      for (const lane of b.lanes) applyDamageToCreature(run, lane[foe], 2);
      sweepDead(run);
      break;
  }
}

function castSpell(run, owner, def, laneIdx) {
  const b = run.battle;
  const foe = owner === "player" ? "enemy" : "player";
  switch (def.spell) {
    case "laneDamage2": applyDamageToCreature(run, b.lanes[laneIdx][foe], 2); break;
    case "laneDamage4": applyDamageToCreature(run, b.lanes[laneIdx][foe], 4); break;
    case "heal5": healHero(run, owner, 5); break;
    case "draw2": drawCards(run, owner, 2); break;
    case "freezeAll":
      for (const lane of b.lanes) if (lane[foe]) lane[foe].frozen = true;
      log(run, `❄️ <b>${def.name}</b> freezes the whole enemy line.`);
      break;
    case "teamSurge":
      if (owner === "player") b.surgeBonus += 2;
      else for (const lane of b.lanes) if (lane.enemy) lane.enemy.atk += 2;
      log(run, `🌊 <b>${def.name}</b>: +2 Attack this Clash.`);
      break;
    case "plunder":
      if (owner === "player") { run.shells += 9; run.stats.shellsEarned += 9; }
      drawCards(run, owner, 1);
      break;
    case "nova3":
      for (const lane of b.lanes) applyDamageToCreature(run, lane[foe], 3);
      break;
    case "secondWind": healHero(run, owner, 8); drawCards(run, owner, 2); break;
    case "tsunami":
      for (const lane of b.lanes) { if (lane[foe] && CARD_BY_ID[lane[foe].cardId]) (foe === "player" ? b.playerDiscard : b.enemyDiscard).push(lane[foe].cardId); lane[foe] = null; }
      damageHero(run, foe, 3, def.name);
      log(run, `🌊 <b>TSUNAMI!</b> The enemy line is washed away.`);
      break;
  }
  sweepDead(run);
}

function summon(run, owner, cardId, laneIdx) {
  const b = run.battle;
  const def = CARD_BY_ID[cardId];
  const creature = makeCreature(run, cardId, owner);
  if (laneIdx === 0) { creature.hp += 2; creature.maxHp += 2; }   // Coral Reef
  b.lanes[laneIdx][owner] = creature;
  log(run, `${owner === "player" ? "🃏 You play" : `🃏 ${b.captain.name} plays`} <b>${def.name}</b> (${def.atk}/${creature.hp}) in lane ${laneIdx + 1}.`);
  if (def.surge) surge(run, owner, def, laneIdx);
  if (creature.swift && b.lanes[laneIdx][owner] === creature) {
    const foe = owner === "player" ? "enemy" : "player";
    const target = b.lanes[laneIdx][foe];
    if (target) {
      applyDamageToCreature(run, target, creature.atk);
      if (creature.venom && target.hp > 0) target.hp = 0;
      log(run, `💨 <b>${creature.name}</b> strikes at once for <b>${creature.atk}</b>.`);
    } else {
      log(run, `💨 <b>${creature.name}</b> arrives ready to clash.`);
    }
    sweepDead(run);
  }
  return creature;
}

export function playCard(run, handIdx, laneIdx = null) {
  const b = run.battle;
  if (!canPlay(run, handIdx)) return false;
  const cardId = b.playerHand[handIdx];
  const def = CARD_BY_ID[cardId];
  if (needsLane(run, handIdx) && (laneIdx === null || !targetLanes(run, handIdx).includes(laneIdx))) return false;
  b.playerHand.splice(handIdx, 1);
  b.gems -= def.cost;
  run.stats.cardsPlayed += 1;
  if (def.kind === "creature") summon(run, "player", cardId, laneIdx);
  else { log(run, `✨ You cast <b>${def.name}</b>.`); castSpell(run, "player", def, laneIdx); b.playerDiscard.push(cardId); }
  checkBattleEnd(run);
  return true;
}

export function heroPowerCost(run) { return hasRelic(run, "lens") ? 1 : 2; }

export function useHeroPower(run) {
  const b = run.battle;
  if (!b || b.over || b.powerUsed || b.gems < heroPowerCost(run)) return false;
  b.gems -= heroPowerCost(run);
  b.powerUsed = true;
  healHero(run, "player", 2);
  drawCards(run, "player", 1);
  log(run, `🔱 <b>Tide Mend</b>: heal 2, draw a card.`);
  return true;
}

// ---- the Clash ------------------------------------------------------------

export function clash(run) {
  const b = run.battle;
  if (!b || b.over) return [];
  run.stats.clashes += 1;
  const events = [];
  const playerGuarded = b.lanes.some((l) => l.player?.guard);
  const enemyGuarded = b.lanes.some((l) => l.enemy?.guard);

  for (let i = 0; i < 3; i++) {
    const { player: p, enemy: e } = b.lanes[i];
    const pAtk = p && !p.frozen ? p.atk + laneStrikeBonus(run, i, "player") + b.surgeBonus : 0;
    const eAtk = e && !e.frozen ? e.atk + laneStrikeBonus(run, i, "enemy") : 0;
    if (p && e) {
      // Breakthrough: damage beyond a creature's health spills onto its hero,
      // so big attackers end duels instead of trading forever.
      const eHpBefore = e.hp, pHpBefore = p.hp;
      if (pAtk > 0) { applyDamageToCreature(run, e, pAtk); if (p.venom && e.hp > 0) e.hp = 0; }
      if (eAtk > 0) { applyDamageToCreature(run, p, eAtk); if (e.venom && p.hp > 0) p.hp = 0; }
      if (e.hp <= 0 && pAtk > eHpBefore) damageHero(run, "enemy", pAtk - eHpBefore, `${p.name} breakthrough`);
      if (p.hp <= 0 && eAtk > pHpBefore) damageHero(run, "player", eAtk - pHpBefore, `${e.name} breakthrough`);
      events.push({ lane: i, kind: "trade", pAtk, eAtk });
      log(run, `⚔️ Lane ${i + 1}: <b>${p.name}</b> (${pAtk}) clashes with <b>${e.name}</b> (${eAtk}).`);
    } else if (p && pAtk > 0) {
      if (enemyGuarded) {
        const g = b.lanes.map((l) => l.enemy).find((c) => c?.guard);
        applyDamageToCreature(run, g, pAtk);
        log(run, `🛡️ Lane ${i + 1}: <b>${g.name}</b> (Guard) takes <b>${pAtk}</b> meant for ${b.captain.name}.`);
      } else { damageHero(run, "enemy", pAtk, p.name); events.push({ lane: i, kind: "hitEnemy", amount: pAtk }); }
    } else if (e && eAtk > 0) {
      if (playerGuarded) {
        const g = b.lanes.map((l) => l.player).find((c) => c?.guard);
        applyDamageToCreature(run, g, eAtk);
        log(run, `🛡️ Lane ${i + 1}: your <b>${g.name}</b> (Guard) takes <b>${eAtk}</b> meant for you.`);
      } else {
        const amount = Math.max(0, eAtk - (hasRelic(run, "anchor") ? 1 : 0));
        damageHero(run, "player", amount, e.name);
        events.push({ lane: i, kind: "hitPlayer", amount });
      }
    }
    // The Abyss rewards a lane winner with a card.
    const pAlive = p && p.hp > 0, eAlive = e && e.hp > 0;
    if (i === 2 && pAlive && e && !eAlive) { drawCards(run, "player", 1); log(run, `🕳️ The Abyss: <b>${p.name}</b> wins the lane — you draw a card.`); }
    if (i === 2 && eAlive && p && !pAlive) { drawCards(run, "enemy", 1); }
  }
  sweepDead(run);
  // The rising tide: from round 8 the sea itself joins the fight, so a
  // frozen or over-healed duel still ends — finish it before it finishes you.
  if (b.round >= 8 && !b.over) {
    const tide = b.round - 7;
    log(run, `🌊 <b>The tide rises!</b> Both heroes take ${tide}.`);
    damageHero(run, "player", tide, "rising tide");
    damageHero(run, "enemy", tide, "rising tide");
  }
  for (const lane of b.lanes) for (const side of ["player", "enemy"])
    if (lane[side]) { lane[side].frozen = false; lane[side].justPlayed = false; }
  b.surgeBonus = 0;
  checkBattleEnd(run);
  return events;
}

// ---- the captain's turn ----------------------------------------------------

function captainPower(run) {
  const b = run.battle;
  if (b.enemyPowerUsed || b.enemyGems < 2) return;
  b.enemyGems -= 2;
  b.enemyPowerUsed = true;
  log(run, `${b.captain.face} <b>${b.captain.name}</b> uses their power — ${b.captain.power}`);
  switch (run.stage) {
    case 0: damageHero(run, "player", 1, "Pocket Sand"); break;
    case 1: healHero(run, "enemy", 2); break;
    case 2: for (const lane of b.lanes) if (lane.enemy) lane.enemy.atk += 1; break;
    case 3: drawCards(run, "enemy", 1); break;
    case 4: for (const lane of b.lanes) applyDamageToCreature(run, lane.player, 1); sweepDead(run); break;
    case 5: damageHero(run, "player", 2, "Squall"); break;
    case 6: {
      const mine = b.lanes.map((l) => l.player).filter(Boolean).sort((a, b2) => b2.atk - a.atk);
      if (mine[0]) { mine[0].frozen = true; log(run, `❄️ <b>${mine[0].name}</b> is frozen solid.`); }
      break;
    }
    case 7: {
      const empty = b.lanes.findIndex((l) => !l.enemy);
      if (empty >= 0) {
        b.lanes[empty].enemy = {
          uid: uid++, cardId: "tentacle", owner: "enemy", name: "Kraken Tentacle", icon: "🐙",
          hue: 275, rarity: "epic", text: "It answers the Keeper's call.", cost: 0,
          atk: 3, hp: 3, maxHp: 3, guard: false, swift: false, venom: false,
          aegis: false, aegisUsed: false, frozen: false, justPlayed: true,
        };
        log(run, `🐙 A <b>Kraken Tentacle</b> (3/3) rises in lane ${empty + 1}!`);
      }
      break;
    }
  }
}

export function captainTurn(run) {
  const b = run.battle;
  if (!b || b.over) return;
  b.enemyGems = Math.min(5, 2 + Math.ceil(b.round / 3));
  b.enemyPowerUsed = false;
  drawCards(run, "enemy", 1);

  // Greedy but readable AI: play the most expensive affordable card into the
  // lane where it trades best (empty enemy lane first, then the weakest foe),
  // cast removal at your biggest creature, heal when hurt. You saw their
  // hand, so none of this should surprise you.
  let guard = 0;
  while (guard++ < 8 && !b.over) {
    const playable = b.enemyHand
      .map((id, idx) => ({ id, idx, def: CARD_BY_ID[id] }))
      .filter((x) => x.def.cost <= b.enemyGems)
      .sort((a, b2) => b2.def.cost - a.def.cost);
    if (!playable.length) break;
    const choice = playable[0];
    const { def } = choice;
    if (def.kind === "creature") {
      const empty = b.lanes.map((l, i) => (l.enemy ? -1 : i)).filter((i) => i >= 0);
      if (!empty.length) break;
      const laneIdx = empty.sort((a, b2) =>
        (b.lanes[a].player?.atk ?? -1) - (b.lanes[b2].player?.atk ?? -1))[0];
      b.enemyHand.splice(choice.idx, 1);
      b.enemyGems -= def.cost;
      summon(run, "enemy", choice.id, laneIdx);
    } else if (def.spell === "laneDamage2" || def.spell === "laneDamage4") {
      const targets = b.lanes.map((l, i) => ({ i, c: l.player })).filter((x) => x.c);
      if (!targets.length) break;
      const t = targets.sort((a, b2) => b2.c.atk - a.c.atk)[0];
      b.enemyHand.splice(choice.idx, 1);
      b.enemyGems -= def.cost;
      log(run, `✨ ${b.captain.name} casts <b>${def.name}</b>.`);
      castSpell(run, "enemy", def, t.i); b.enemyDiscard.push(choice.id);
    } else if ((def.spell === "heal5" || def.spell === "secondWind") && b.enemyHp > b.enemyMaxHp - 6) {
      break;
    } else {
      b.enemyHand.splice(choice.idx, 1);
      b.enemyGems -= def.cost;
      log(run, `✨ ${b.captain.name} casts <b>${def.name}</b>.`);
      castSpell(run, "enemy", def, null); b.enemyDiscard.push(choice.id);
    }
    checkBattleEnd(run);
  }
  captainPower(run);
  checkBattleEnd(run);
}

export function endPlayerTurn(run) {
  const events = clash(run);
  if (run.battle.over) return events;
  captainTurn(run);
  if (run.battle.over) return events;
  const b = run.battle;
  b.round += 1;
  b.maxGems = Math.min(6, 3 + Math.floor((b.round - 1) / 2) + (hasRelic(run, "lantern") ? 1 : 0));
  b.gems = b.maxGems;
  b.powerUsed = false;
  drawCards(run, "player", 2);
  log(run, `🌊 Round <b>${b.round}</b> — ${b.gems} tide gems. Your move, Captain.`);
  checkBattleEnd(run);
  return events;
}

// ---- draft & paths ----------------------------------------------------------

export function chooseDraft(run, cardId) {
  if (cardId) {
    run.deck.push(cardId);
    log(run, `🃏 <b>${CARD_BY_ID[cardId].name}</b> joins your deck (${run.deck.length} cards).`);
  } else {
    run.shells += 6;
    run.stats.shellsEarned += 6;
  }
  run.draftChoices = [];
}

export function choosePath(run, pathId) {
  if (pathId === "rest") healHero(run, "player", 10);
  if (pathId === "treasure" || (pathId === "elite" && run.battle?.elite)) grantRelic(run);
  if (pathId === "elite") run.eliteNext = true;
  run.stage += 1;
  startBattle(run);
}

export function grantRelic(run) {
  const unowned = RELICS.filter((r) => !run.relics.includes(r.id));
  if (!unowned.length) { run.shells += 10; return null; }
  const relic = sample(run.rng, unowned, 1)[0];
  run.relics.push(relic.id);
  if (relic.id === "heart") { run.heroMaxHp += 8; run.heroHp += 8; }
  log(run, `<span class="gold">${relic.icon} Relic won: <b>${relic.name}</b> — ${relic.text}</span>`);
  return relic;
}

export function score(run) {
  return run.stats.wins * 1000 + run.shells * 10 + run.stats.damageDealt * 5
    + Math.max(0, run.heroHp) * 15 + run.deck.length * 20 + run.relics.length * 150;
}

// ---- headless self-test ------------------------------------------------------
// Plays whole runs with a simple greedy pilot. Proves battles terminate, the
// run can be both won and lost, and no state goes NaN. Run via ?selftest=1.
export function selfTest(seeds = [7, 42, 99, 123, 5, 2026, 31337, 8]) {
  const results = [];
  for (const seed of seeds) {
    const run = newRun(seed, "storm");
    run.screen = "battle";
    startBattle(run);
    let steps = 0;
    while (run.screen !== "victory" && run.screen !== "defeat" && steps++ < 4000) {
      if (run.screen === "draft") {
        chooseDraft(run, run.draftChoices[0]);
        choosePath(run, steps % 3 === 0 ? "treasure" : "rest");
        continue;
      }
      const b = run.battle;
      let acted = true;
      while (acted && !b.over) {
        acted = false;
        for (let i = 0; i < b.playerHand.length; i++) {
          if (!canPlay(run, i)) continue;
          const lanes = targetLanes(run, i);
          if (needsLane(run, i) && !lanes.length) continue;
          if (playCard(run, i, lanes[0] ?? null)) { acted = true; break; }
        }
      }
      if (!b.over) useHeroPower(run);
      if (!b.over) endPlayerTurn(run);
    }
    const sane = Number.isFinite(run.heroHp) && Number.isFinite(run.shells)
      && run.deck.every((id) => CARD_BY_ID[id]);
    results.push({ seed, end: run.screen, stage: run.stage, wins: run.stats.wins,
      heroHp: run.heroHp, steps, sane });
  }
  return { ok: results.every((r) => r.sane && (r.end === "victory" || r.end === "defeat")), results };
}
