# IR remote for the Technics SC-CA1060 (ESP32-C3 + ESPHome) — design

## Why
The Technics SC-CA1060 system (1994: SE-CA1060 amplifier, ST-CA1060 tuner,
RS-CA1060 cassette deck, SL-CA1060 CD player) no longer has its original
remote. The goal is to control it from Home Assistant (dashboard and
automations), where ~12 ESPHome devices already run.

## Goals
- ESP32-C3 SuperMini + KY-005 IR transmitter module, ESPHome firmware.
- HA buttons for the basic functions (Power, Volume up/down, Mute, sources).
- **Research mode** for the codes, since there is no remote to read and the
  exact codes are not published: manually send a chosen code, and
  automatically scan functions 0–255 for a given device/subdevice.
- Testing without HA, from a browser, via the ESPHome `web_server`.
- GitHub repo with the YAML, README, wiring diagram and a table of confirmed
  codes. All repo content in English.

## Non-goals
- A separate PlatformIO/Arduino firmware (ESPHome covers testing too).
- IR receiver / code learning (there is no remote to read).
- Physical buttons on the device.

## Constraints
- The Technics codes are not confirmed. Technics = Panasonic, Panasonic/Kaseikyo
  48-bit protocol (vendor 0x4004). Candidates from IRDB:
  - `Panasonic/Unknown_RAK-RX309W` (device 160, subdevice 194): Power 191,
    Vol+ 176, Vol- 177, CD 182, Deck 173, Tuner band 184 …
  - `Panasonic/Receiver` (160/0: Vol+ 32, Vol- 33, Mute 50, Aux 154;
    160/4: Tuner 164; 160/28: Power off 61).
- The system must have an IR sensor (check the front panel).
- KY-005 driven directly from a GPIO → ~1–3 m range. If that is not enough,
  add a transistor (later improvement).

## Approaches considered
1. **ESPHome directly, with research mode + web_server** — CHOSEN. One firmware
   for testing and for HA; OTA after the first flash.
2. PlatformIO first for serial testing, then ESPHome — rejected: duplicates
   the work and adds nothing.
3. Commercial IR blaster (Broadlink) — rejected: does not use the ESP32 and is
   not a project of its own.

## Design
- Board: `esp32-c3-devkitm-1`; KY-005 S → GPIO4, `+`/middle → 3V3, `-` → GND.
- Panasonic encoding in ESPHome: `address: 0x4004`,
  `command = rev(D)<<24 | rev(S)<<16 | rev(F)<<8 | (rev(D)^rev(S)^rev(F))`,
  where `rev` reverses the bits of a byte (IRDB values are LSB-first).
  Check: IRDB TV Power 128/0/61 → `0x0100BCBD` (a known Panasonic code).
- Research entities: numbers `Research Device`, `Research Subdevice`,
  `Research Function`, `Research Scan interval` (s); button `Research Send
  code`; switch `Research Scan` (sends the current Function, then +1 every
  interval, stops at 255); text sensor `Last code sent`; button `Research
  Send 3 times`.
- Candidate buttons: the ones above, prefixed with their set (e.g.
  "RX309 Power").
- Secrets in `secrets.yaml` (git-ignored), with `secrets.example.yaml`.

## Left to the implementation
- Exact entity names, default scan interval (2 s).
- Example HA dashboard card.
