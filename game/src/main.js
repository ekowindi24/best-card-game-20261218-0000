// Tidebound Relics — boot and input. Mouse: click a card, click a glowing
// lane. Keyboard: 1–8 select, Q/W/E choose a lane, Space clashes, H hero
// power, M mute, Enter starts/continues. ?seed= fixes the shuffle,
// ?shot= stages a screenshot scene, ?selftest=1 plays whole runs headless.

import { newRun, startBattle, playCard, endPlayerTurn, useHeroPower,
  chooseDraft, choosePath, canPlay, needsLane, targetLanes, selfTest } from "./engine.js";
import { CARD_BY_ID } from "./cards.js";
import { render, banner, floater } from "./render.js";
import { stageShot } from "./shots.js";
import { sfx, setMuted, isMuted } from "./audio.js";

const params = new URLSearchParams(location.search);
const seed = Number(params.get("seed")) || Math.floor(Math.random() * 1e9);

if (params.get("selftest")) {
  const result = selfTest();
  document.title = `selftest ${result.ok ? "ok" : "FAILED"}`;
  document.getElementById("app").innerHTML =
    `<pre id="selftest" style="padding:24px; font-size:15px; white-space:pre-wrap">${JSON.stringify(result, null, 2)}</pre>`;
  window.__selftest = result;
} else {
  let run = params.get("shot") ? stageShot(params.get("shot"), seed) : newRun(seed);
  const ui = { selected: run.uiSelected ?? null, drafted: !!run.uiDrafted, muted: false, popLanes: [] };
  const draw = () => render(run, ui);
  draw();

  function afterAction(before) {
    const b = run.battle;
    if (b && before) {
      if (b.enemyHp < before.enemyHp) floater("enemyHero", `-${before.enemyHp - b.enemyHp}`, "#7de8c3");
      if (run.heroHp < before.heroHp) floater("playerHero", `-${before.heroHp - run.heroHp}`, "#ff9a86");
    }
    if (run.screen === "draft" && before?.screen !== "draft") {
      ui.drafted = false;
      banner("🏆 VICTORY!", `${b.captain.name} strikes their colours`, 1300);
      sfx.victory();
    } else if (run.screen === "victory" && before?.screen !== "victory") {
      banner("👑 THE VAULT IS YOURS!", "", 1800);
      sfx.victory();
    } else if (run.screen === "defeat" && before?.screen !== "defeat") {
      banner("🌊 THE TIDE TAKES YOU", "", 1600);
      sfx.defeat();
    }
  }

  function snapshot() {
    return { screen: run.screen, heroHp: run.heroHp, enemyHp: run.battle?.enemyHp ?? 0 };
  }

  function tryPlay(handIdx, laneIdx = null) {
    const def = CARD_BY_ID[run.battle.playerHand[handIdx]];
    if (!def || !canPlay(run, handIdx)) { sfx.click(); return; }
    if (needsLane(run, handIdx) && laneIdx === null) {
      ui.selected = ui.selected === handIdx ? null : handIdx;
      sfx.click();
      draw();
      return;
    }
    const before = snapshot();
    if (playCard(run, handIdx, laneIdx)) {
      ui.selected = null;
      ui.popLanes = laneIdx !== null ? [laneIdx] : [];
      if (def.kind === "spell") sfx.spell(); else sfx.play();
      draw();
      afterAction(before);
      ui.popLanes = [];
    }
  }

  function clashNow() {
    if (run.screen !== "battle" || run.battle.over) return;
    const before = snapshot();
    ui.selected = null;
    banner("⚔️ CLASH!", `Round ${run.battle.round}`, 650);
    sfx.clash();
    endPlayerTurn(run);
    draw();
    afterAction(before);
    if (run.screen === "battle") sfx.draw();
  }

  document.getElementById("app").addEventListener("click", (ev) => {
    const diffBtn = ev.target.closest("[data-diff]");
    if (diffBtn) {
      const fresh = newRun(seed, diffBtn.dataset.diff);
      fresh.screen = "title";
      run = fresh;
      sfx.click();
      draw();
      return;
    }
    const handEl = ev.target.closest("[data-hand]");
    if (handEl) { tryPlay(Number(handEl.dataset.hand)); return; }
    const laneEl = ev.target.closest("[data-lane]");
    if (laneEl && ui.selected !== null) {
      const laneIdx = Number(laneEl.dataset.lane);
      if (targetLanes(run, ui.selected).includes(laneIdx)) tryPlay(ui.selected, laneIdx);
      return;
    }
    const draftEl = ev.target.closest("[data-draft]");
    if (draftEl && run.screen === "draft" && !ui.drafted) {
      chooseDraft(run, draftEl.dataset.draft || null);
      ui.drafted = true;
      sfx.coin();
      draw();
      return;
    }
    const pathEl = ev.target.closest("[data-path]");
    if (pathEl && run.screen === "draft" && ui.drafted) {
      const before = snapshot();
      choosePath(run, pathEl.dataset.path);
      ui.drafted = false;
      banner(`⚔️ DUEL ${run.stage + 1}`, `${run.battle.captain.face} ${run.battle.captain.name}`, 1100);
      sfx.power();
      draw();
      afterAction(before);
      return;
    }
    const action = ev.target.closest("[data-action]")?.dataset.action;
    if (action === "start") {
      startBattle(run);
      banner("⚔️ DUEL 1", `${run.battle.captain.face} ${run.battle.captain.name}`, 1100);
      sfx.power();
      draw();
    } else if (action === "again") {
      run = newRun(Math.floor(Math.random() * 1e9), run.diff.id);
      ui.selected = null;
      ui.drafted = false;
      sfx.click();
      draw();
    } else if (action === "clash") clashNow();
    else if (action === "power") {
      const before = snapshot();
      if (useHeroPower(run)) { sfx.heal(); draw(); afterAction(before); }
    } else if (action === "mute") {
      ui.muted = !ui.muted;
      setMuted(ui.muted);
      draw();
    }
  });

  document.addEventListener("keydown", (ev) => {
    const key = ev.key.toLowerCase();
    if (key === "m") { ui.muted = !ui.muted; setMuted(ui.muted); draw(); return; }
    if (key === "enter") {
      if (run.screen === "title") { startBattle(run); sfx.power(); draw(); }
      else if (run.screen === "victory" || run.screen === "defeat") {
        run = newRun(Math.floor(Math.random() * 1e9), run.diff.id);
        draw();
      }
      return;
    }
    if (run.screen !== "battle") return;
    if (key === " ") { ev.preventDefault(); clashNow(); return; }
    if (key === "h") {
      const before = snapshot();
      if (useHeroPower(run)) { sfx.heal(); draw(); afterAction(before); }
      return;
    }
    const laneKeys = { q: 0, w: 1, e: 2 };
    if (key in laneKeys && ui.selected !== null) {
      const laneIdx = laneKeys[key];
      if (targetLanes(run, ui.selected).includes(laneIdx)) tryPlay(ui.selected, laneIdx);
      return;
    }
    const n = Number(key);
    if (n >= 1 && n <= run.battle.playerHand.length) tryPlay(n - 1);
  });

  window.__tidebound = { get run() { return run; }, isMuted };
}
