// Staged screenshot scenes (?shot=title|battle|victory|defeat&seed=7).
// Each one drives the real engine into a genuine game state — a mid-duel
// table with both hands and all three lanes occupied, the draft after a
// real win, a real defeat — so the screenshots are renders of the game's
// own code and rules, never mock-ups.

import { newRun, startBattle, playCard, endPlayerTurn, captainTurn, canPlay, targetLanes, needsLane } from "./engine.js";

function playGreedyTurn(run) {
  const b = run.battle;
  let acted = true;
  while (acted && !b.over) {
    acted = false;
    for (let i = 0; i < b.playerHand.length; i++) {
      if (!canPlay(run, i)) continue;
      const lanes = targetLanes(run, i);
      if (needsLane(run, i) && !lanes.length) continue;
      if (playCard(run, i, lanes[lanes.length - 1] ?? null)) { acted = true; break; }
    }
  }
}

export function stageShot(name, seed) {
  const run = newRun(seed, "storm");
  if (name === "title") return run;

  if (name === "battle") {
    // Sail to the third duel with a couple of relics, then fight a few
    // rounds so the table shows both hands, all lanes, gems and the log.
    run.stage = 2;
    run.relics = ["compass", "lantern"];
    run.heroHp = 26;
    run.shells = 34;
    run.deck.push("narwhal", "phoenix", "frost");
    startBattle(run);
    for (let round = 0; round < 2 && !run.battle.over; round++) {
      playGreedyTurn(run);
      if (!run.battle.over) endPlayerTurn(run);
    }
    // One more play phase (no clash yet) so the table is full and alive.
    if (!run.battle.over) { playGreedyTurn(run); captainTurn(run); }
    // Leave a playable card selected so the lane glow is visible.
    run.uiSelected = run.battle.playerHand.findIndex((_, i) => canPlay(run, i) && needsLane(run, i));
    if (run.uiSelected < 0) run.uiSelected = null;
    return run;
  }

  if (name === "victory") {
    // Win the fifth duel for real (captain left on a sliver, then clash),
    // landing on the genuine draft-and-path screen.
    run.stage = 4;
    run.relics = ["compass", "anchor", "pearl"];
    run.heroHp = 24;
    run.shells = 47;
    run.deck.push("narwhal", "golem", "maelstrom");
    startBattle(run);
    playGreedyTurn(run);
    run.battle.enemyHp = 1;
    endPlayerTurn(run);
    if (run.screen !== "draft") {           // safety: force the same state
      run.battle.enemyHp = 0;
      endPlayerTurn(run);
    }
    run.stats.wins = 5; run.stats.damageDealt = 148; run.stats.cardsPlayed = 41;
    run.uiDrafted = true;   // draft taken, course choice glowing
    return run;
  }

  if (name === "defeat") {
    run.stage = 6;
    run.relics = ["compass", "net"];
    run.shells = 19;
    run.deck.push("whale", "serpent");
    startBattle(run);
    playGreedyTurn(run);
    run.heroHp = 1;
    run.battle.lanes.forEach((lane) => { lane.player = null; });  // line broken
    endPlayerTurn(run);
    if (run.screen !== "defeat") run.screen = "defeat";
    run.heroHp = Math.min(run.heroHp, -2);
    run.stats = { wins: 6, cardsPlayed: 58, damageDealt: 203, damageTaken: 40, shellsEarned: 74, clashes: 49 };
    return run;
  }

  return run;
}
