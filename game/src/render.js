// Tidebound Relics — drawing. The whole UI is DOM: cards are readable at
// screenshot size, hover lifts them, and every number the rules use is on
// screen — costs, attack, health, hero totals, gems, shells and the ladder.

import { CARD_BY_ID, CAPTAINS, RELICS, LANES, DIFFICULTIES } from "./cards.js";
import { canPlay, targetLanes, needsLane, heroPowerCost, score } from "./engine.js";

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

export function cardHtml(def, opts = {}) {
  const art = `background:linear-gradient(160deg,hsl(${def.hue} 75% 62%),hsl(${(def.hue + 45) % 360} 70% 34%))`;
  const stats = def.kind === "creature"
    ? `<div class="atk" title="Attack">${opts.atk ?? def.atk}</div>
       <div class="hp ${opts.hurt ? "hurt" : ""}" title="Health">${opts.hp ?? def.hp}</div>` : "";
  const keywords = [def.guard && "GUARD", def.swift && "SWIFT", def.venom && "VENOM", def.aegis && "AEGIS"]
    .filter(Boolean).join(" · ");
  return `<div class="card rarity-${def.rarity} ${opts.cls || ""}" ${opts.attrs || ""}>
    <div class="cost" title="Tide gems">${def.cost}</div>
    <div class="art" style="${art}">${def.icon}</div>
    <div class="name">${esc(def.name)}</div>
    <div class="kind">${def.rarity} ${def.kind}${keywords ? ` · ${keywords}` : ""}</div>
    <div class="text">${esc(def.text)}</div>
    ${stats}
  </div>`;
}

function creatureHtml(c, cls = "") {
  const def = CARD_BY_ID[c.cardId] || c;
  return cardHtml({ ...def, name: c.name, icon: c.icon, hue: c.hue, rarity: c.rarity, text: c.text, cost: c.cost },
    { cls: `mini ${cls} ${c.frozen ? "frozen" : ""}`, atk: c.atk, hp: c.hp, hurt: c.hp < c.maxHp });
}

function ladderHtml(run) {
  return `<div id="ladder" title="The eight captains">${CAPTAINS.map((c, i) => {
    const cls = i < run.stage || run.screen === "victory" ? "done" : i === run.stage ? "now" : "";
    return `<div class="rung ${cls} ${c.boss ? "boss" : ""}" title="${esc(c.name)}">${i < run.stage || run.screen === "victory" ? "✓" : c.face}</div>`;
  }).join("")}</div>`;
}

function topbar(run, ui) {
  return `<div id="topbar">
    <div class="logo">🌊 TIDEBOUND <span>RELICS</span></div>
    ${ladderHtml(run)}
    <div class="spacer"></div>
    <div class="stat" title="Your health">❤️ ${Math.max(0, run.heroHp)}/${run.heroMaxHp}</div>
    <div class="stat" title="Shells">🐚 ${run.shells}</div>
    <div class="stat" title="Deck size">🃏 ${run.deck.length} cards</div>
    <div class="stat" title="Score">⭐ ${score(run)}</div>
    <button class="ghost" data-action="mute">${ui.muted ? "🔇 Sound off" : "🔊 Sound on"}</button>
  </div>`;
}

function heroHtml(run, side) {
  const b = run.battle;
  if (side === "enemy") {
    const pct = Math.max(0, Math.min(100, (b.enemyHp / b.enemyMaxHp) * 100));
    return `<div class="hero enemy" id="enemyHero">
      <div class="face">${b.captain.face}</div>
      <div class="hname">${esc(b.captain.name)}</div>
      <div class="htitle">${esc(b.captain.title)}${b.elite ? " · 💀 ELITE" : ""}</div>
      <div class="hpbar"><i style="width:${pct}%"></i><span>❤️ ${Math.max(0, b.enemyHp)} / ${b.enemyMaxHp}</span></div>
      <div class="deckinfo">🃏 deck ${b.enemyDeck.length} · 💎 ${b.enemyGems} gems</div>
      <div class="power">⚡ ${esc(b.captain.power)}</div>
    </div>`;
  }
  const pct = Math.max(0, Math.min(100, (run.heroHp / run.heroMaxHp) * 100));
  const pips = Array.from({ length: b.maxGems }, (_, i) =>
    `<div class="pip ${i < b.gems ? "" : "off"}"></div>`).join("");
  return `<div class="hero" id="playerHero">
    <div class="face">🧭</div>
    <div class="hname">You, Relic Captain</div>
    <div class="htitle">Duel ${run.stage + 1} of 8 · Round ${b.round}</div>
    <div class="hpbar"><i style="width:${pct}%"></i><span>❤️ ${Math.max(0, run.heroHp)} / ${run.heroMaxHp}</span></div>
    <div class="pips" title="Tide gems">${pips}</div>
    <div class="deckinfo">💎 ${b.gems}/${b.maxGems} gems · 🃏 deck ${b.playerDeck.length}</div>
    <button data-action="power" ${b.powerUsed || b.gems < heroPowerCost(run) ? "disabled" : ""}
      style="margin-top:7px; width:100%">🔱 Tide Mend (${heroPowerCost(run)}💎)<br>
      <small>Heal 2 · draw a card</small></button>
  </div>`;
}

function relicsHtml(run) {
  if (!run.relics.length)
    return `<div class="relic">🏺 <b>No relics yet</b><br>Win duels and choose treasure or elite paths to claim them.</div>`;
  return run.relics.map((id) => {
    const r = RELICS.find((x) => x.id === id);
    return `<div class="relic">${r.icon} <b>${esc(r.name)}</b><br>${esc(r.text)}</div>`;
  }).join("");
}

function battleHtml(run, ui) {
  const b = run.battle;
  const selected = ui.selected;
  const targets = selected !== null && needsLane(run, selected) ? targetLanes(run, selected) : [];

  const enemyHand = b.enemyHand.map((id) =>
    cardHtml(CARD_BY_ID[id], { cls: "mini" })).join("") || `<div class="badge">hand empty</div>`;
  const playerHand = b.playerHand.map((id, i) => {
    const def = CARD_BY_ID[id];
    const cls = ["handcard playable", canPlay(run, i) ? "" : "unaffordable", selected === i ? "selected" : ""].join(" ");
    return cardHtml(def, { cls, attrs: `data-hand="${i}" title="Click to ${needsLane(run, i) ? "choose, then click a glowing lane" : "play"}"` });
  }).join("") || `<div class="badge gold">hand empty — press CLASH</div>`;

  const lanes = b.lanes.map((lane, i) => `
    <div class="lane ${targets.includes(i) ? "targetable" : ""}" data-lane="${i}">
      <div class="lname">${LANES[i].name}</div>
      <div class="leffect">${LANES[i].effect}</div>
      <div class="slot">${lane.enemy ? creatureHtml(lane.enemy, ui.popLanes?.includes(i) ? "pop" : "")
        : `<div class="empty">${b.captain.face}</div>`}</div>
      <div class="vs">⚔ CLASH ⚔</div>
      <div class="slot">${lane.player ? creatureHtml(lane.player, ui.popLanes?.includes(i) ? "pop" : "")
        : `<div class="empty">＋</div>`}</div>
    </div>`).join("");

  return `${topbar(run, ui)}
  <div id="table">
    <div class="side">
      ${heroHtml(run, "enemy")}
      <div class="relics">${relicsHtml(run)}</div>
    </div>
    <div id="board">
      <div class="handrow"><div class="handlabel">${esc(b.captain.name)}'s scouted hand</div>${enemyHand}</div>
      <div id="lanes">${lanes}</div>
      <div class="handrow"><div class="handlabel">Your hand — click a card</div>${playerHand}</div>
    </div>
    <div class="side">
      ${heroHtml(run, "player")}
      <button class="big" data-action="clash" style="width:100%">⚔️ CLASH!</button>
      <div class="keys" style="text-align:center">Play cards, then clash.<br>
        <b>1–8</b> select · <b>Q W E</b> lane · <b>Space</b> clash · <b>H</b> power · <b>M</b> mute</div>
      <div id="log">${run.log.map((l) => `<div>${l}</div>`).join("")}</div>
    </div>
  </div>`;
}

function titleHtml(run, ui) {
  const featured = ["kraken", "narwhal", "phoenix", "golem", "tsunami"]
    .map((id) => cardHtml(CARD_BY_ID[id])).join("");
  const diffs = DIFFICULTIES.map((d) =>
    `<button data-diff="${d.id}" class="${run.diff.id === d.id ? "sel" : ""}">${d.name}<br><small>${d.note}</small></button>`).join("");
  return `<div class="screen">
    <div><span class="badge gold">A LANE-DUEL CARD ROGUELITE</span>
         <span class="badge">8 CAPTAINS · 31 CARDS · 10 RELICS</span></div>
    <h1 class="title">TIDEBOUND<br><span class="gold">RELICS</span></h1>
    <p class="subtitle">Eight captains guard the sunken vault. Duel them across <b>three enchanted lanes</b> —
      the Reef, the Current and the Abyss — draft a stronger deck after every victory,
      claim relics, and take the vault from <b>the Kraken's Keeper</b> himself.</p>
    <div class="row">${featured}</div>
    <div class="howto">
      <div class="step"><b>1 · PLAY</b>Spend tide gems 💎 on creatures and spells. Their hands are scouted — you see every card they hold.</div>
      <div class="step"><b>2 · CLASH</b>Press CLASH and every lane fights at once. Unopposed creatures hit the hero, breakthrough spills past the slain, Guards redirect lane damage — and the tide rises from round 8.</div>
      <div class="step"><b>3 · DRAFT &amp; SAIL</b>Win to draft 1 of 3 cards, then rest, take treasure, or face an elite captain for a relic.</div>
    </div>
    <div class="diff">${diffs}</div>
    <button class="big" data-action="start">⛵ Set Sail — Duel 1: Pippa Brine</button>
    <div class="keys"><b>Click</b> cards &amp; lanes · <b>1–8</b> select · <b>Q W E</b> lane · <b>Space</b> clash · <b>Enter</b> start · plays offline, no network</div>
  </div>`;
}

function draftHtml(run, ui) {
  const b = run.battle;
  const choices = run.draftChoices.map((id) =>
    cardHtml(CARD_BY_ID[id], { cls: "draftcard", attrs: `data-draft="${id}"` })).join("");
  const paths = run.pathChoices.map((p) =>
    `<button class="pathbtn" data-path="${p.id}" ${ui.drafted ? "" : "disabled"}><b>${p.icon} ${p.name}</b>${p.text}</button>`).join("");
  const next = CAPTAINS[run.stage + 1];
  return `${topbar(run, ui)}
  <div class="screen">
    <div><span class="badge gold">DUEL ${run.stage + 1} OF 8 WON</span>
         <span class="badge">❤️ ${Math.max(0, run.heroHp)}/${run.heroMaxHp} · 🐚 ${run.shells} shells · 🃏 ${run.deck.length} cards</span></div>
    <h1 class="end" style="font-size:64px">🏆 VICTORY!</h1>
    <p class="subtitle"><b>${esc(b.captain.name)}</b> strikes their colours. ${ui.drafted
      ? "Now choose your course — the next captain awaits."
      : "Draft <b>one card</b> into your deck (or skip for +6 Shells), then choose your course."}</p>
    <div class="row">${choices}
      <button class="pathbtn" data-draft="" style="width:150px; align-self:center" ${ui.drafted ? "disabled" : ""}>
        <b>🐚 Skip draft</b>Take +6 Shells instead of a card.</button>
    </div>
    <div class="row">${paths}</div>
    <div class="keys">Next: <b>${next.face} ${esc(next.name)}</b>, ${esc(next.title)} — ❤️ ${next.hp} · ${esc(next.power)}</div>
  </div>`;
}

function endHtml(run, ui, won) {
  const stats = [
    [run.stats.wins, "Duels won"], [score(run), "Final score"],
    [run.shells, "Shells"], [run.deck.length, "Cards drafted"],
    [run.relics.length, "Relics claimed"], [run.stats.damageDealt, "Damage dealt"],
  ].map(([v, k]) => `<div class="bigstat"><div class="v">${v}</div><div class="k">${k}</div></div>`).join("");
  const relics = run.relics.map((id) => {
    const r = RELICS.find((x) => x.id === id);
    return `<span class="badge gold">${r.icon} ${esc(r.name)}</span>`;
  }).join(" ");
  return `${topbar(run, ui)}
  <div class="screen">
    <div style="font-size:64px">${won ? "👑🐙💎" : "🌊💀🌊"}</div>
    <h1 class="end ${won ? "" : "lose"}">${won ? "THE VAULT IS YOURS!" : "THE TIDE TAKES YOU"}</h1>
    <p class="subtitle">${won
      ? "The Kraken's Keeper bows, the tentacles withdraw, and eight captains' worth of relics gleam in the lantern light. <b>You are the Tidebound Champion.</b>"
      : `Your colours sink beneath the waves at duel ${run.stage + 1} of 8, before <b>${esc(run.battle.captain.name)}</b>. The vault keeps its secrets — this time.`}</p>
    <div class="bigstats">${stats}</div>
    ${relics ? `<div class="row">${relics}</div>` : ""}
    <button class="big" data-action="again">⛵ Sail Again — New Run</button>
    <div class="keys"><b>Enter</b> to sail again · every run shuffles a new deck order and draft</div>
  </div>`;
}

export function render(run, ui) {
  const app = document.getElementById("app");
  if (run.screen === "title") app.innerHTML = titleHtml(run, ui);
  else if (run.screen === "battle") app.innerHTML = battleHtml(run, ui);
  else if (run.screen === "draft") app.innerHTML = draftHtml(run, ui);
  else if (run.screen === "victory") app.innerHTML = endHtml(run, ui, true);
  else if (run.screen === "defeat") app.innerHTML = endHtml(run, ui, false);
  const status = document.getElementById("status");
  if (status) status.textContent = `Tidebound Relics, ${run.screen}, health ${Math.max(0, run.heroHp)}, duel ${run.stage + 1} of 8.`;
}

export function banner(text, sub = "", ms = 1100) {
  const el = document.getElementById("banner");
  el.querySelector(".btext").textContent = text;
  el.querySelector(".bsub").textContent = sub;
  el.classList.add("show");
  setTimeout(() => el.classList.remove("show"), ms);
}

export function floater(anchorId, text, color = "#ffc857") {
  const anchor = document.getElementById(anchorId);
  if (!anchor) return;
  const r = anchor.getBoundingClientRect();
  const el = document.createElement("div");
  el.className = "floater";
  el.textContent = text;
  el.style.color = color;
  el.style.left = `${r.left + r.width / 2 - 20}px`;
  el.style.top = `${r.top + 26}px`;
  document.body.appendChild(el);
  anchor.classList.add("shake");
  setTimeout(() => { el.remove(); anchor.classList.remove("shake"); }, 1100);
}
