/*
 * technics-stack-card
 * A Home Assistant Lovelace card that draws the Technics SC-CA1060 stack
 * (SE-CA1060 amplifier, ST-CA1060 tuner, SL-CA1060 CD, RS-CA1060 deck)
 * and presses the ESPHome IR buttons of this project.
 *
 * The display only shows what Home Assistant knows: the last code the
 * ESP32 sent and whether the device is online. The lights and the
 * spinning reels are feedback for a press, not the state of the system.
 *
 * Card config:
 *   type: custom:technics-stack-card
 *   prefix: button.technics_remote_              (optional)
 *   last_code: sensor.technics_remote_last_code_sent   (optional)
 */

const FONT_CSS = `
@font-face {
  font-family: "DSEG14 Technics";
  src: url("https://cdn.jsdelivr.net/npm/dseg@0.46.0/fonts/DSEG14-Classic/DSEG14Classic-Regular.woff2") format("woff2");
  font-display: swap;
}`;
const GOOGLE_FONTS =
  "https://fonts.googleapis.com/css2?family=Michroma&family=Share+Tech+Mono&display=swap";

function ensureFonts() {
  if (document.head.querySelector("[data-technics-fonts]")) return;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = GOOGLE_FONTS;
  link.dataset.technicsFonts = "";
  const style = document.createElement("style");
  style.textContent = FONT_CSS;
  style.dataset.technicsFonts = "";
  document.head.append(link, style);
}

// key: ESPHome button object id. vfd: what the display spells (10 chars max).
// fw: the label the firmware writes to "Last code sent".
const KEYS = {
  power: { vfd: "POWER", fw: "Power" },
  sleep: { vfd: "SLEEP", fw: "Sleep" },
  volume_up: { vfd: "VOLUME +", fw: "Volume up" },
  volume_down: { vfd: "VOLUME -", fw: "Volume down" },
  mute: { vfd: "MUTING", fw: "Mute" },
  balance_left: { vfd: "BAL LEFT", fw: "Balance left" },
  balance_right: { vfd: "BAL RIGHT", fw: "Balance right" },
  input_cd: { vfd: "INPUT CD", fw: "Input CD" },
  input_tuner: { vfd: "INPUT TUNR", fw: "Input Tuner" },
  input_tape: { vfd: "INPUT TAPE", fw: "Input Tape" },
  input_phono: { vfd: "INPUT PHNO", fw: "Input Phono" },
  tuner_band: { vfd: "FM-AM", fw: "Tuner band" },
  tuner_auto_mono: { vfd: "AUTO-MONO", fw: "Tuner auto/mono" },
  tuner_preset_up: { vfd: "PRESET +", fw: "Tuner preset up" },
  tuner_preset_down: { vfd: "PRESET -", fw: "Tuner preset down" },
  cd_play: { vfd: "CD PLAY", fw: "CD play" },
  cd_pause: { vfd: "CD PAUSE", fw: "CD pause" },
  cd_stop: { vfd: "CD STOP", fw: "CD stop" },
  cd_previous: { vfd: "CD SKIP -", fw: "CD previous" },
  cd_next: { vfd: "CD SKIP +", fw: "CD next" },
  cd_search_back: { vfd: "CD SEARCH-", fw: "CD search back" },
  cd_search_forward: { vfd: "CD SEARCH+", fw: "CD search forward" },
  cd_open_close: { vfd: "CD OPEN", fw: "CD open/close" },
  cd_repeat: { vfd: "REPEAT", fw: "CD repeat" },
  cd_a_b_repeat: { vfd: "A-B REPEAT", fw: "CD A-B repeat" },
  cd_random: { vfd: "RANDOM", fw: "CD random" },
  cd_program: { vfd: "PROGRAM", fw: "CD program" },
  cd_recall: { vfd: "RECALL", fw: "CD recall" },
  cd_clear: { vfd: "CLEAR", fw: "CD clear" },
  cd_cancel: { vfd: "CANCEL", fw: "CD cancel" },
  cd_time_mode: { vfd: "TIME MODE", fw: "CD time mode" },
  deck_play: { vfd: "TAPE PLAY", fw: "Deck play" },
  deck_play_reverse: { vfd: "TAPE REV", fw: "Deck play reverse" },
  deck_stop: { vfd: "TAPE STOP", fw: "Deck stop" },
  deck_pause: { vfd: "TAPE PAUSE", fw: "Deck pause" },
  deck_rewind: { vfd: "TAPE REW", fw: "Deck rewind" },
  deck_fast_forward: { vfd: "TAPE FF", fw: "Deck fast forward" },
  deck_1_2: { vfd: "DECK 1-2", fw: "Deck 1/2" },
  deck_open_close: { vfd: "TAPE EJECT", fw: "Deck open/close" },
  key_10: { vfd: "KEY 10+", fw: "Key >10" },
};
for (let n = 0; n <= 9; n++) KEYS[`key_${n}`] = { vfd: `KEY ${n}`, fw: `Key ${n}` };
const BY_FW = Object.fromEntries(Object.values(KEYS).map((k) => [k.fw, k.vfd]));

const VFD_CELLS = 10;
function vfdText(text) {
  const clean = String(text)
    .toUpperCase()
    .replace(/[^A-Z0-9 +\-\/]/g, "-")
    .slice(0, VFD_CELLS)
    .padEnd(VFD_CELLS, " ");
  // DSEG fonts: "!" is a blank cell as wide as a character, "~" lights all segments.
  return clean.replace(/ /g, "!");
}

const ICON = {
  play: "M8 5v14l11-7z",
  rev: "M16 5v14L5 12z",
  pause: "M6 5h4v14H6zM14 5h4v14h-4z",
  stop: "M6 6h12v12H6z",
  prev: "M6 5h2v14H6zM20 5v14L9 12z",
  next: "M16 5h2v14h-2zM4 5v14l11-7z",
  rew: "M11 5v14L2 12zM22 5v14l-9-7z",
  ff: "M13 5v14l9-7zM2 5v14l9-7z",
  eject: "M12 5l8 9H4zM4 16h16v3H4z",
  swap: "M7 7h10l-3-3M17 17H7l3 3",
};
const icon = (name, stroke = false) =>
  stroke
    ? `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[name]}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`
    : `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[name]}" fill="currentColor"/></svg>`;

const T = (key, iconName, label, cls = "") =>
  `<button class="tkey ${cls}" data-press="${key}" aria-label="${label}" title="${label}">${icon(iconName)}</button>`;
const K = (key, label, cls = "") =>
  `<button class="key ${cls}" data-press="${key}"><span class="led"></span>${label}</button>`;

const STYLE = `
:host {
  --metal-hi: #4a4d52;
  --metal-lo: #26282b;
  --ink: #d3d7dc;
  --ink-dim: #8f959d;
  --vfd: #74f5d6;
  --amber: #ffad42;
  --ir-red: #ff3b2b;
  --key-face: #1c1d1f;
  --silver-hi: #e4e7ea;
  --silver-lo: #9ba1a8;
  display: block;
  font-family: "Michroma", "Eurostile", "Microgramma", "Helvetica Neue", Arial, sans-serif;
  -webkit-tap-highlight-color: transparent;
}
* { box-sizing: border-box; }
.room {
  min-height: 100%;
  padding: 24px 12px 40px;
  background:
    radial-gradient(120% 70% at 50% -10%, #34383e 0%, #17191c 55%, #0c0d0e 100%);
}
.stack {
  max-width: 540px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 4px;
  filter: drop-shadow(0 28px 36px rgba(0,0,0,.65));
}
.unit {
  position: relative;
  border-radius: 5px;
  padding: 12px 14px 16px;
  border: 1px solid #0e0f10;
  background:
    linear-gradient(180deg, rgba(255,255,255,.10), rgba(255,255,255,0) 18%, rgba(0,0,0,.18)),
    repeating-linear-gradient(180deg, rgba(255,255,255,.035) 0 1px, rgba(0,0,0,.035) 1px 2px, transparent 2px 4px),
    linear-gradient(180deg, var(--metal-hi), var(--metal-lo));
  box-shadow: inset 0 1px 0 rgba(255,255,255,.16), inset 0 -2px 0 rgba(0,0,0,.45);
}
.plate {
  display: flex;
  align-items: baseline;
  gap: 10px;
  margin-bottom: 12px;
  color: var(--ink);
}
.model { font-size: 11px; letter-spacing: .14em; }
.desc { font-size: 8px; letter-spacing: .12em; color: var(--ink-dim); text-transform: uppercase; }
.brand {
  margin-left: auto;
  font-size: 13px;
  letter-spacing: .02em;
  font-weight: 700;
  color: var(--silver-hi);
  text-shadow: 0 1px 0 #000;
}
button {
  font: inherit;
  color: inherit;
  cursor: pointer;
  border: 0;
  padding: 0;
  background: none;
  touch-action: manipulation;
}
button:focus-visible, .knob:focus-visible {
  outline: 2px solid var(--amber);
  outline-offset: 3px;
}

/* Rubber function keys */
.key {
  position: relative;
  min-height: 42px;
  padding: 14px 4px 8px;
  border-radius: 4px;
  font-size: 8.5px;
  letter-spacing: .1em;
  text-transform: uppercase;
  color: var(--ink);
  background: linear-gradient(180deg, #2d2f32, var(--key-face));
  border: 1px solid #0a0b0b;
  box-shadow: 0 2px 0 #060606, inset 0 1px 0 rgba(255,255,255,.09);
  transition: transform .05s, box-shadow .05s;
}
.key .led {
  position: absolute;
  top: 5px;
  left: 50%;
  width: 10px;
  height: 3px;
  margin-left: -5px;
  border-radius: 2px;
  background: #3a2a14;
}
.key.lit .led { background: var(--amber); box-shadow: 0 0 6px var(--amber), 0 0 14px rgba(255,173,66,.6); }

/* Silver transport keys */
.tkey {
  height: 40px;
  border-radius: 20px;
  color: #1c1d1f;
  background: linear-gradient(180deg, var(--silver-hi), var(--silver-lo));
  border: 1px solid #4b4f54;
  box-shadow: 0 2px 0 #121314, inset 0 1px 0 #fff, inset 0 -1px 2px rgba(0,0,0,.25);
  display: grid;
  place-items: center;
  transition: transform .05s, box-shadow .05s;
}
.tkey svg { width: 18px; height: 18px; }
.tkey.play { color: #0f5c2e; }
.key.down, .tkey.down, .round.down {
  transform: translateY(2px);
  box-shadow: 0 0 0 #000, inset 0 1px 3px rgba(0,0,0,.55);
}

.grid4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
.grid3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.gap { margin-top: 10px; }

/* Amplifier */
.amp-body {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 10px;
}
.col { display: flex; flex-direction: column; gap: 8px; }
.round {
  width: 54px;
  height: 54px;
  border-radius: 50%;
  margin: 0 auto 2px;
  background: radial-gradient(circle at 40% 35%, #3a3c40, #151617 70%);
  border: 1px solid #000;
  box-shadow: 0 2px 0 #050505, 0 0 0 3px #2b2d30, 0 0 0 4px #0b0c0c;
  display: grid;
  place-items: center;
  color: var(--ir-red);
  transition: transform .05s, box-shadow .05s;
}
.round svg { width: 22px; height: 22px; filter: drop-shadow(0 0 4px rgba(255,59,43,.6)); }
.caption {
  font-size: 7.5px;
  letter-spacing: .14em;
  text-transform: uppercase;
  color: var(--ink-dim);
  text-align: center;
}
.dial {
  position: relative;
  width: 132px;
  height: 132px;
  display: grid;
  place-items: center;
}
.dial::before {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: 50%;
  background: repeating-conic-gradient(from 0deg, rgba(211,215,220,.55) 0 1.2deg, transparent 1.2deg 10deg);
  -webkit-mask: radial-gradient(circle, transparent 60px, #000 61px, #000 65px, transparent 66px);
  mask: radial-gradient(circle, transparent 60px, #000 61px, #000 65px, transparent 66px);
}
.knob {
  position: relative;
  width: 112px;
  height: 112px;
  border-radius: 50%;
  cursor: grab;
  touch-action: none;
  background: repeating-conic-gradient(#3c3f43 0 3deg, #1d1f21 3deg 6deg);
  box-shadow: 0 6px 12px rgba(0,0,0,.6), 0 1px 0 rgba(255,255,255,.15) inset;
}
.knob:active { cursor: grabbing; }
.knob .cap {
  position: absolute;
  inset: 9px;
  border-radius: 50%;
  background:
    repeating-radial-gradient(circle at 50% 50%, rgba(255,255,255,.05) 0 1px, rgba(0,0,0,.05) 1px 2px),
    conic-gradient(from 20deg, #b9bec4, #5e6369, #c9ced3, #5b6066, #b9bec4, #63686e, #b9bec4);
  box-shadow: inset 0 1px 1px rgba(255,255,255,.6), inset 0 -2px 4px rgba(0,0,0,.45), 0 1px 2px rgba(0,0,0,.6);
}
.knob .pointer {
  position: absolute;
  inset: 9px;
  border-radius: 50%;
  transform: rotate(var(--angle, 0deg));
  transition: transform .08s linear;
}
.knob .pointer::after {
  content: "";
  position: absolute;
  top: 9px;
  left: 50%;
  width: 6px;
  height: 6px;
  margin-left: -3px;
  border-radius: 50%;
  background: var(--amber);
  box-shadow: 0 0 6px var(--amber);
}
.vol-row { display: flex; justify-content: space-between; align-items: center; margin-top: 6px; width: 132px; }
.mini {
  width: 34px;
  height: 26px;
  border-radius: 13px;
  font-size: 14px;
  line-height: 1;
  color: var(--ink);
  background: linear-gradient(180deg, #2d2f32, var(--key-face));
  border: 1px solid #0a0b0b;
  box-shadow: 0 2px 0 #060606;
}
.mini.down { transform: translateY(2px); box-shadow: none; }
.pair { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
.pair .key { padding-left: 2px; padding-right: 2px; }

/* Tuner */
.tuner-body { display: grid; grid-template-columns: 1fr auto; gap: 12px; align-items: stretch; }
.vfd {
  position: relative;
  overflow: hidden;
  padding: 8px 12px 9px;
  border-radius: 4px;
  border: 1px solid #000;
  background: radial-gradient(130% 120% at 50% 40%, #0d1c19 0%, #040807 75%);
  box-shadow: inset 0 0 18px rgba(0,0,0,.95), 0 1px 0 rgba(255,255,255,.1);
  color: var(--vfd);
}
.vfd::after {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    repeating-linear-gradient(0deg, rgba(0,0,0,.22) 0 1px, transparent 1px 3px),
    repeating-linear-gradient(90deg, rgba(0,0,0,.18) 0 1px, transparent 1px 3px),
    linear-gradient(170deg, rgba(255,255,255,.07), transparent 40%);
}
.ann {
  display: flex;
  gap: 10px;
  font: 9px/1 "Share Tech Mono", ui-monospace, monospace;
  letter-spacing: .12em;
}
.ann span { color: rgba(116,245,214,.13); }
.ann span.on { color: var(--vfd); text-shadow: 0 0 4px var(--vfd), 0 0 10px rgba(116,245,214,.5); }
.ann .ir.on { color: #ff6b5e; text-shadow: 0 0 4px #ff6b5e, 0 0 10px rgba(255,59,43,.6); }
.seg {
  position: relative;
  margin: 6px 0 5px;
  font-family: "DSEG14 Technics", "Share Tech Mono", ui-monospace, monospace;
  font-size: clamp(16px, 6.6vw, 30px);
  line-height: 1.15;
  white-space: pre;
}
.seg .ghost { color: rgba(116,245,214,.07); }
.seg .text {
  position: absolute;
  inset: 0;
  text-shadow: 0 0 3px rgba(116,245,214,.95), 0 0 12px rgba(116,245,214,.45);
}
.seg.flash .text { animation: vfdflash .35s ease-out; }
@keyframes vfdflash { from { filter: brightness(1.8); } to { filter: none; } }
.code {
  font: 10px/1 "Share Tech Mono", ui-monospace, monospace;
  letter-spacing: .08em;
  color: rgba(116,245,214,.7);
  text-shadow: 0 0 4px rgba(116,245,214,.4);
  min-height: 10px;
}
.sensor { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; }
.sensor .window {
  width: 46px;
  height: 22px;
  border-radius: 11px;
  background: radial-gradient(circle at 50% 40%, #3a0b08, #120303 70%);
  border: 1px solid #000;
  box-shadow: inset 0 2px 4px rgba(0,0,0,.9), 0 1px 0 rgba(255,255,255,.1);
  transition: background .25s, box-shadow .25s;
}
.sensor .window.tx {
  transition: none;
  background: radial-gradient(circle at 50% 45%, #ffb3a8 0%, var(--ir-red) 35%, #5a0d07 80%);
  box-shadow: inset 0 2px 4px rgba(0,0,0,.4), 0 0 14px rgba(255,59,43,.8), 0 0 30px rgba(255,59,43,.35);
}

/* CD */
.tray {
  position: relative;
  height: 40px;
  margin-bottom: 12px;
  border-radius: 3px;
  background: linear-gradient(180deg, #121314, #232528 60%, #2d3034);
  border: 1px solid #000;
  box-shadow: inset 0 2px 4px rgba(0,0,0,.8), 0 1px 0 rgba(255,255,255,.12);
  overflow: hidden;
}
.disc {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 92px;
  height: 92px;
  margin: -46px 0 0 -46px;
  border-radius: 50%;
  opacity: .5;
  background:
    radial-gradient(circle, #0d0e0f 0 9px, #8a9097 10px 13px, transparent 14px),
    conic-gradient(from 0deg, #7a8a99, #c8b7d6, #9fd0c9, #e0d6a6, #7a8a99, #b6c2e0, #7a8a99);
  -webkit-mask: radial-gradient(circle, #000 0 45px, transparent 46px);
  mask: radial-gradient(circle, #000 0 45px, transparent 46px);
}
.disc.spin { animation: spin 0.9s linear infinite; }
.drawer {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows .28s ease;
}
.drawer.open { grid-template-rows: 1fr; }
.drawer > div { overflow: hidden; min-height: 0; }
.drawer .grid3 { padding-top: 10px; }

/* Cassette deck */
.decks { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 12px; }
.well {
  padding: 8px;
  border-radius: 4px;
  background: linear-gradient(180deg, #17181a, #222427);
  border: 1px solid #000;
  box-shadow: inset 0 2px 5px rgba(0,0,0,.85), 0 1px 0 rgba(255,255,255,.1);
}
.well .caption { margin-top: 6px; }
.cassette {
  position: relative;
  height: 58px;
  border-radius: 4px;
  background: linear-gradient(180deg, rgba(90,96,104,.55), rgba(40,43,47,.75));
  box-shadow: inset 0 0 0 1px rgba(255,255,255,.06);
}
.cassette .window {
  position: absolute;
  left: 18%;
  right: 18%;
  top: 14px;
  height: 26px;
  border-radius: 13px;
  background: rgba(6,7,8,.85);
  box-shadow: inset 0 1px 3px rgba(0,0,0,.9);
}
.reel {
  position: absolute;
  top: 16px;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background:
    radial-gradient(circle, #0b0b0c 0 3px, transparent 3.5px),
    repeating-conic-gradient(#d9dcdf 0 14deg, transparent 14deg 60deg);
  -webkit-mask: radial-gradient(circle, #000 0 10.5px, transparent 11px);
  mask: radial-gradient(circle, #000 0 10.5px, transparent 11px);
}
.reel.l { left: calc(18% + 6px); }
.reel.r { right: calc(18% + 6px); }
.decks.play .reel { animation: spin 1.6s linear 2; }
.decks.rev .reel { animation: spin 1.6s linear 2 reverse; }
.decks.ff .reel { animation: spin .35s linear 6; }
.decks.rew .reel { animation: spin .35s linear 6 reverse; }
@keyframes spin { to { transform: rotate(360deg); } }

.feet { display: flex; justify-content: space-between; max-width: 500px; margin: 0 auto; padding: 0 30px; }
.feet span { width: 46px; height: 6px; border-radius: 0 0 4px 4px; background: #08090a; }

@media (max-width: 380px) {
  .unit { padding: 10px 10px 14px; }
  .desc { display: none; }
  .key { font-size: 7.5px; letter-spacing: .06em; }
}
@media (prefers-reduced-motion: reduce) {
  .disc.spin, .decks .reel { animation: none !important; }
  .knob .pointer, .drawer { transition: none; }
}
`;

const HTML = `
<div class="room">
 <div class="stack">

  <section class="unit amp" aria-label="SE-CA1060 amplifier">
   <div class="plate"><span class="model">SE-CA1060</span><span class="desc">Stereo integrated amplifier</span><span class="brand">Technics</span></div>
   <div class="amp-body">
    <div class="col">
     <button class="round" data-press="power" aria-label="Power" title="Power">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v8M6.3 6.3a8 8 0 1 0 11.4 0" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>
     </button>
     <span class="caption">Power</span>
     ${K("sleep", "Sleep")}
    </div>
    <div class="col" style="align-items:center">
     <div class="dial">
      <div class="knob" tabindex="0" role="group" aria-label="Volume knob. Turn it, scroll, or use the arrow keys.">
       <div class="cap"></div><div class="pointer"></div>
      </div>
     </div>
     <div class="vol-row">
      <button class="mini" data-press="volume_down" aria-label="Volume down">−</button>
      <span class="caption">Volume</span>
      <button class="mini" data-press="volume_up" aria-label="Volume up">+</button>
     </div>
    </div>
    <div class="col">
     ${K("mute", "Muting")}
     <div class="pair">${K("balance_left", "Bal L")}${K("balance_right", "Bal R")}</div>
    </div>
   </div>
   <div class="grid4 gap">
    ${K("input_cd", "CD")}${K("input_tuner", "Tuner")}${K("input_tape", "Tape")}${K("input_phono", "Phono")}
   </div>
  </section>

  <section class="unit tuner" aria-label="ST-CA1060 tuner">
   <div class="plate"><span class="model">ST-CA1060</span><span class="desc">FM/AM stereo tuner</span></div>
   <div class="tuner-body">
    <div class="vfd" role="status" aria-live="polite">
     <div class="ann"><span class="link">LINK</span><span class="ir">IR</span><span class="rmt">REMOTE</span></div>
     <div class="seg"><span class="ghost">~~~~~~~~~~</span><span class="text"></span></div>
     <div class="code"></div>
    </div>
    <div class="sensor"><div class="window"></div><span class="caption">Sensor</span></div>
   </div>
   <div class="grid4 gap">
    ${K("tuner_band", "Band")}${K("tuner_auto_mono", "Mono")}${K("tuner_preset_down", "Preset −")}${K("tuner_preset_up", "Preset +")}
   </div>
  </section>

  <section class="unit cd" aria-label="SL-CA1060 compact disc player">
   <div class="plate"><span class="model">SL-CA1060</span><span class="desc">Compact disc player</span></div>
   <div class="tray"><div class="disc"></div></div>
   <div class="grid4">
    ${T("cd_previous", "prev", "CD previous")}${T("cd_play", "play", "CD play", "play")}${T("cd_pause", "pause", "CD pause")}${T("cd_next", "next", "CD next")}
    ${T("cd_search_back", "rew", "CD search back")}${T("cd_stop", "stop", "CD stop")}${T("cd_search_forward", "ff", "CD search forward")}${T("cd_open_close", "eject", "CD open/close")}
   </div>
   <div class="grid4 gap">
    ${K("cd_repeat", "Repeat")}${K("cd_a_b_repeat", "A-B")}${K("cd_random", "Random")}${K("cd_time_mode", "Time")}
    ${K("cd_program", "Program")}${K("cd_recall", "Recall")}${K("cd_clear", "Clear")}${K("cd_cancel", "Cancel")}
   </div>
   <div class="grid4 gap"><button class="key keypad-toggle" aria-expanded="false" style="grid-column: span 4"><span class="led"></span>Number keys</button></div>
   <div class="drawer"><div><div class="grid3">
    ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => K(`key_${n}`, String(n))).join("")}
    ${K("key_10", "&gt;10")}${K("key_0", "0")}<span></span>
   </div></div></div>
  </section>

  <section class="unit deck" aria-label="RS-CA1060 double cassette deck">
   <div class="plate"><span class="model">RS-CA1060</span><span class="desc">Double cassette deck</span></div>
   <div class="decks">
    <div class="well"><div class="cassette"><div class="window"></div><div class="reel l"></div><div class="reel r"></div></div><div class="caption">Deck 1</div></div>
    <div class="well"><div class="cassette"><div class="window"></div><div class="reel l"></div><div class="reel r"></div></div><div class="caption">Deck 2</div></div>
   </div>
   <div class="grid4">
    ${T("deck_play_reverse", "rev", "Deck play reverse")}${T("deck_stop", "stop", "Deck stop")}${T("deck_play", "play", "Deck play", "play")}${T("deck_pause", "pause", "Deck pause")}
    ${T("deck_rewind", "rew", "Deck rewind")}${T("deck_fast_forward", "ff", "Deck fast forward")}${T("deck_open_close", "eject", "Deck open/close")}
    <button class="tkey" data-press="deck_1_2" aria-label="Deck 1/2" title="Deck 1/2" style="font-size:9px;letter-spacing:.08em">1 / 2</button>
   </div>
  </section>

 </div>
 <div class="feet"><span></span><span></span></div>
</div>`;

const DECK_MOTION = {
  deck_play: "play",
  deck_play_reverse: "rev",
  deck_fast_forward: "ff",
  deck_rewind: "rew",
};
const KNOB_STEP_DEG = 24;
const SEND_GAP_MS = 140;

class TechnicsStackCard extends HTMLElement {
  setConfig(config) {
    this._config = {
      prefix: "button.technics_remote_",
      last_code: "sensor.technics_remote_last_code_sent",
      ...config,
    };
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._built) this._build();
    this._syncDisplay();
  }

  getCardSize() {
    return 16;
  }

  getGridOptions() {
    return { columns: "full", min_columns: 6 };
  }

  _build() {
    ensureFonts();
    this._built = true;
    this._angle = 0;
    this._queue = [];
    const root = this.attachShadow({ mode: "open" });
    root.innerHTML = `<style>${STYLE}</style>${HTML}`;
    this.$ = (s) => root.querySelector(s);

    root.addEventListener("pointerdown", (e) => {
      const b = e.target.closest("button");
      if (b) b.classList.add("down");
    });
    const release = () => root.querySelectorAll(".down").forEach((b) => b.classList.remove("down"));
    root.addEventListener("pointerup", release);
    root.addEventListener("pointercancel", release);
    root.addEventListener("pointerleave", release, true);

    root.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.classList.contains("keypad-toggle")) {
        const d = this.$(".drawer");
        const open = d.classList.toggle("open");
        b.setAttribute("aria-expanded", String(open));
        b.classList.toggle("lit", open);
        return;
      }
      if (b.dataset.press) this._press(b.dataset.press, b);
    });

    this._bindKnob(this.$(".knob"));
  }

  _bindKnob(knob) {
    let last = null;
    let acc = 0;
    const center = () => {
      const r = knob.getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height / 2];
    };
    const angleAt = (e) => {
      const [cx, cy] = center();
      return (Math.atan2(e.clientY - cy, e.clientX - cx) * 180) / Math.PI;
    };
    knob.addEventListener("pointerdown", (e) => {
      knob.setPointerCapture(e.pointerId);
      last = angleAt(e);
      acc = 0;
    });
    knob.addEventListener("pointermove", (e) => {
      if (last === null) return;
      const a = angleAt(e);
      let d = a - last;
      if (d > 180) d -= 360;
      if (d < -180) d += 360;
      last = a;
      this._turn(d);
      acc += d;
      while (acc >= KNOB_STEP_DEG) { acc -= KNOB_STEP_DEG; this._enqueue("volume_up"); }
      while (acc <= -KNOB_STEP_DEG) { acc += KNOB_STEP_DEG; this._enqueue("volume_down"); }
    });
    const end = () => { last = null; };
    knob.addEventListener("pointerup", end);
    knob.addEventListener("pointercancel", end);
    knob.addEventListener("wheel", (e) => {
      e.preventDefault();
      const up = e.deltaY < 0;
      this._turn(up ? KNOB_STEP_DEG : -KNOB_STEP_DEG);
      this._enqueue(up ? "volume_up" : "volume_down");
    }, { passive: false });
    knob.addEventListener("keydown", (e) => {
      const up = e.key === "ArrowUp" || e.key === "ArrowRight";
      const down = e.key === "ArrowDown" || e.key === "ArrowLeft";
      if (!up && !down) return;
      e.preventDefault();
      this._turn(up ? KNOB_STEP_DEG : -KNOB_STEP_DEG);
      this._enqueue(up ? "volume_up" : "volume_down");
    });
  }

  _turn(deg) {
    this._angle += deg;
    this.$(".knob").style.setProperty("--angle", `${this._angle}deg`);
  }

  // Knob steps go out one by one so the ESP32 queue never overflows.
  _enqueue(key) {
    if (this._queue.length < 8) this._queue.push(key);
    if (this._draining) return;
    this._draining = true;
    const tick = () => {
      const next = this._queue.shift();
      if (!next) { this._draining = false; return; }
      this._press(next);
      setTimeout(tick, SEND_GAP_MS);
    };
    tick();
  }

  _press(key, button) {
    const entity = this._config.prefix + key;
    const meta = KEYS[key] || { vfd: key };
    if (!this._hass || !this._hass.states[entity]) {
      this._show("NO BUTTON", entity);
      return;
    }
    this._hass.callService("button", "press", { entity_id: entity });
    if (navigator.vibrate) navigator.vibrate(12);
    this._localUntil = Date.now() + 1800;
    this._show(meta.vfd, "sending…");
    this._transmit();
    if (button) this._blink(button);
    if (key === "cd_play") this._spinDisc(true);
    if (key === "cd_stop" || key === "cd_pause" || key === "cd_open_close") this._spinDisc(false);
    if (DECK_MOTION[key]) this._reels(DECK_MOTION[key]);
    clearTimeout(this._syncTimer);
    this._syncTimer = setTimeout(() => this._syncDisplay(true), 1900);
  }

  _blink(button) {
    if (!button.classList.contains("key")) return;
    button.classList.add("lit");
    setTimeout(() => button.classList.remove("lit"), 450);
  }

  _transmit() {
    const win = this.$(".sensor .window");
    const ir = this.$(".ann .ir");
    win.classList.remove("tx");
    void win.offsetWidth;
    win.classList.add("tx");
    ir.classList.add("on");
    clearTimeout(this._txTimer);
    this._txTimer = setTimeout(() => {
      win.classList.remove("tx");
      ir.classList.remove("on");
    }, 220);
  }

  _spinDisc(on) {
    const disc = this.$(".disc");
    clearTimeout(this._discTimer);
    disc.classList.toggle("spin", on);
    if (on) this._discTimer = setTimeout(() => disc.classList.remove("spin"), 4000);
  }

  _reels(mode) {
    const decks = this.$(".decks");
    decks.className = "decks";
    void decks.offsetWidth;
    decks.classList.add(mode);
    clearTimeout(this._reelTimer);
    this._reelTimer = setTimeout(() => (decks.className = "decks"), 3400);
  }

  _show(main, sub) {
    const seg = this.$(".seg");
    this.$(".seg .text").textContent = vfdText(main);
    this.$(".code").textContent = sub || "";
    seg.classList.remove("flash");
    void seg.offsetWidth;
    seg.classList.add("flash");
  }

  _syncDisplay(force) {
    if (!this._built || !this._hass) return;
    const st = this._hass.states[this._config.last_code];
    const online = !!st && st.state !== "unavailable" && st.state !== "unknown";
    this.$(".ann .link").classList.toggle("on", online);
    this.$(".ann .rmt").classList.toggle("on", !!st);
    if (!force && this._localUntil && Date.now() < this._localUntil) return;
    if (!st || st.state === "unavailable") {
      this._setQuiet("NO LINK", "ESP32 remote is offline");
      return;
    }
    const m = /^(.*?):\s*(\d+)\/(\d+)\/(\d+)\s*\((0x[0-9A-Fa-f]+)\)/.exec(st.state);
    if (m) {
      const blocked = /^Blocked/.test(st.state);
      this._setQuiet(BY_FW[m[1]] || m[1], `${m[2]}·${m[3]}·${m[4]}  ${m[5].toUpperCase().replace("0X", "0x")}`);
      if (blocked) this._setQuiet("BLOCKED", st.state);
    } else if (/^Blocked/.test(st.state)) {
      this._setQuiet("BLOCKED", st.state);
    } else {
      this._setQuiet("TECHNICS", st.state === "unknown" || !st.state ? "SC-CA1060" : st.state);
    }
  }

  _setQuiet(main, sub) {
    const text = vfdText(main);
    const el = this.$(".seg .text");
    if (el.textContent === text && this.$(".code").textContent === sub) return;
    el.textContent = text;
    this.$(".code").textContent = sub;
  }
}

if (!customElements.get("technics-stack-card")) {
  customElements.define("technics-stack-card", TechnicsStackCard);
}
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === "technics-stack-card")) {
  window.customCards.push({
    type: "technics-stack-card",
    name: "Technics stack",
    description: "Technics SC-CA1060 stack remote for the ESPHome IR transmitter.",
  });
}
