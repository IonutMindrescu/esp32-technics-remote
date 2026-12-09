# ESP32 Technics Remote

An infrared remote for the **Technics SC-CA1060** hi-fi system (1994:
SE-CA1060 amplifier, ST-CA1060 tuner, RS-CA1060 cassette deck, SL-CA1060 CD
player), built with an **ESP32-C3 SuperMini** and a **KY-005** IR transmitter
on **ESPHome**, controlled from **Home Assistant** or straight from a browser.

The original remote (probably RAK-CH143WH or RAK-CH729WH) is missing, and its
codes are not published anywhere. That is why the firmware has two parts:

1. **Remote buttons**: Panasonic codes from
   [IRDB](https://github.com/probonopd/irdb/tree/master/codes/Panasonic) for
   audio systems of the same era (Technics is a Panasonic brand and uses the
   same protocol). All of them are tested and confirmed on the SC-CA1060.
2. **Research mode**: send any code (Device / Subdevice / Function), or scan
   all functions 0–255 automatically and watch what the system reacts to.

## Parts

| Part | Notes |
|---|---|
| ESP32-C3 SuperMini | USB-C |
| KY-005 (940 nm IR transmitter) | ~1–3 m range when driven directly from a GPIO |
| 3D-printed case | [`hardware/case/ir_case.stl`](hardware/case/ir_case.stl), based on [Nate's customizable case](https://makerworld.com/en/models/1606154-customizable-ir-blaster-case-esp32-c3-supermini) |

## Wiring

| KY-005 pin | ESP32-C3 SuperMini | Notes |
|---|---|---|
| `S` (signal) | `GPIO4` | IR LED anode (long leg) |
| `-` (ground) | `GND` | IR LED cathode (short leg, flat side) |
| middle (`+`) | not needed | only goes to the empty `R1` pads (between `+` and `-`), not to the LED |

On the common KY-005 the LED sits directly between `S` and `-` with **no
series resistor** (`R1` is unpopulated and is not in the LED path). Add a
~100 Ω resistor between `GPIO4` and `S` to keep the GPIO current within
limits, or use the transistor driver described below for more range.

```
KY-005                    ESP32-C3 SuperMini
  S       (signal)  ────  GPIO4
  -       (ground)  ────  GND
  middle  (+)          (not connected)
```

Point the IR LED at the remote sensor of the system. On the SC-CA1060 it is on
the **ST-CA1060 tuner** (lower part of the front panel, marked "SENSOR"); the
SE-CA1060 amplifier has no IR receiver. The original remote was the
RAK-CH143WH. If the range
is too short, drive the LED through a transistor (2N2222 + ~33 Ω resistor,
powered from 5V).

### ESP32-C3 SuperMini pinout

![ESP32-C3 SuperMini pinout](docs/images/esp32-c3-supermini-pinout.png)

*Pinout image: [Last Minute Engineers](https://lastminuteengineers.com/).*
The KY-005 uses `GPIO4`, `GND` and `3V3` (right side). The on-board LED
(`GPIO8`) is used as the status LED.

## Case

![Case](hardware/case/ir_case.png)

[`hardware/case/ir_case.stl`](hardware/case/ir_case.stl) contains both printed
parts in one file: the enclosure, whose round opening on top holds the IR
LED, and the base plate, whose slot gives access to the USB-C port. The whole layout fits in about 23 × 46 × 25.5 mm.

The case is a modified version of Nate's
[Customizable IR Blaster Case - ESP32-C3 SuperMini](https://makerworld.com/en/models/1606154-customizable-ir-blaster-case-esp32-c3-supermini)
on MakerWorld. That model includes an OpenSCAD file, so you can change its
dimensions there to fit a different LED module, board or wiring. The original
is licensed under Creative Commons Attribution-ShareAlike (CC BY-SA), and the
modified STL in this repository is shared under the same license.

## Installation

```bash
cp secrets.example.yaml secrets.yaml      # fill in Wi-Fi and the API key
pip install esphome
esphome run technics-remote.yaml          # USB the first time, then OTA over Wi-Fi
```

Generate the API key with:

```bash
python3 -c "import secrets,base64;print(base64.b64encode(secrets.token_bytes(32)).decode())"
```

### Using the ESPHome add-on in Home Assistant

The YAML is self-contained (no extra files), so it can be used from the
ESPHome add-on:

1. Create (or open) the `technics-remote` device in the add-on and keep the
   lines it generated for your board: `api` encryption key, `wifi`, `ap`
   password.
2. Replace the rest of the file with everything from `technics-remote.yaml`,
   starting at the `web_server:` section.
3. Make sure the `esphome:` block has `name: technics-remote` and the `esp32:`
   block has `variant: esp32c3`, `flash_size: 4MB`, `framework: type: esp-idf`.
4. Install. The first flash can be done over USB from the add-on; later ones
   go over Wi-Fi.

## Testing from a browser (no HA needed)

Open `http://technics-remote.local`. All buttons and research entities are
there. The live log is on the same page, or run
`esphome logs technics-remote.yaml`.

## Finding the codes

The codes come from the LIRC configs of Technics remotes of the same
era. The closest one is **RAK-CH144WH**, a sibling of the SC-CA1060's
RAK-CH143WH. All 1990s Technics remotes found share one code family
(device 160): `160/0` amplifier (volume, mute, inputs), `160/28` system power,
`160/4` tuner, `160/8` cassette deck, `160/10` CD, and `160/28/16-25` a
shared 10-key pad (CD track / tuner preset numbers).

1. Aim the IR LED at the "SENSOR" window of the ST-CA1060 tuner, 10–30 cm away.
2. Every button in the table below is confirmed on the SC-CA1060. **Mute**
   fades the volume down / back up, **Deck 1/2** toggles which deck the
   transport keys act on, and **CD clear** removes the last programmed track.
3. If nothing reacts, scan: **Research Device** = 160, **Research
   Subdevice** = 0 (then 28, 4, 10, 8), **Research Function** = 0,
   **Research Scan interval** = 2 s, and turn on **Research Scan**. When the
   system reacts, stop the scan. **Last code sent** shows the code (because
   of the interval it may be the one before it). Confirm it with **Research
   Send code**.
4. Record confirmed codes in the table below (Confirmed column).

## Safety

Functions that could alter inserted media are left out on purpose: there is no
record button, and the firmware refuses to send the deck record (`160/8/8`)
and record-mute (`160/8/130`) codes from any source, including **Research
Send code** and **Research Scan** (it logs `Blocked ...` instead).

## Codes

Encoding: `address 0x4004`; the command is computed from
device/subdevice/function by `tools/panasonic_code.py` (the same logic runs
in a lambda in the `send_current` script of `technics-remote.yaml`).

| Button | Device | Subdevice | Function | ESPHome command | Source | Confirmed |
|---|---|---|---|---|---|---|
| Power | 160 | 28 | 61 | `0x0538BC81` | LIRC technics/RAK-CH144WH | ✅ |
| Sleep | 160 | 28 | 150 | `0x05386954` | LIRC technics/RAK-CH144WH | ✅ |
| Key 1 | 160 | 28 | 16 | `0x05380835` | LIRC technics/RAK-CH144WH | ✅ |
| Key 2 | 160 | 28 | 17 | `0x053888B5` | LIRC technics/RAK-CH144WH | ✅ |
| Key 3 | 160 | 28 | 18 | `0x05384875` | LIRC technics/RAK-CH144WH | ✅ |
| Key 4 | 160 | 28 | 19 | `0x0538C8F5` | LIRC technics/RAK-CH144WH | ✅ |
| Key 5 | 160 | 28 | 20 | `0x05382815` | LIRC technics/RAK-CH144WH | ✅ |
| Key 6 | 160 | 28 | 21 | `0x0538A895` | LIRC technics/RAK-CH144WH | ✅ |
| Key 7 | 160 | 28 | 22 | `0x05386855` | LIRC technics/RAK-CH144WH | ✅ |
| Key 8 | 160 | 28 | 23 | `0x0538E8D5` | LIRC technics/RAK-CH144WH | ✅ |
| Key 9 | 160 | 28 | 24 | `0x05381825` | LIRC technics/RAK-CH144WH | ✅ |
| Key 0 | 160 | 28 | 25 | `0x053898A5` | LIRC technics/RAK-CH144WH | ✅ |
| Key >10 | 160 | 28 | 132 | `0x0538211C` | LIRC technics/RAK-CH144WH | ✅ |
| Volume up | 160 | 0 | 32 | `0x05000401` | LIRC technics/RAK-CH144WH | ✅ |
| Volume down | 160 | 0 | 33 | `0x05008481` | LIRC technics/RAK-CH144WH | ✅ |
| Mute | 160 | 0 | 50 | `0x05004C49` | LIRC technics/RAK-CH144WH | ✅ |
| Balance left | 160 | 0 | 38 | `0x05006461` | LIRC technics/RAK-CH144WH | ✅ |
| Balance right | 160 | 0 | 39 | `0x0500E4E1` | LIRC technics/RAK-CH144WH | ✅ |
| Input CD | 160 | 0 | 148 | `0x0500292C` | LIRC technics/RAK-CH144WH | ✅ |
| Input Tuner | 160 | 0 | 146 | `0x0500494C` | LIRC technics/RAK-SU301W | ✅ |
| Input Tape | 160 | 0 | 150 | `0x0500696C` | LIRC technics/RAK-CH215WH | ✅ |
| Input Phono | 160 | 0 | 144 | `0x0500090C` | LIRC technics/RAK-CH745WH | ✅ |
| Tuner band | 160 | 4 | 164 | `0x05202500` | LIRC technics/RAK-CH144WH | ✅ |
| Tuner auto/mono | 160 | 4 | 51 | `0x0520CCE9` | LIRC technics/RAK-CH144WH | ✅ |
| Tuner preset up | 160 | 4 | 52 | `0x05202C09` | LIRC technics/RAK-SU301W | ✅ |
| Tuner preset down | 160 | 4 | 53 | `0x0520AC89` | LIRC technics/RAK-SU301W | ✅ |
| CD play | 160 | 10 | 10 | `0x05505005` | LIRC technics/RAK-CH144WH | ✅ |
| CD pause | 160 | 10 | 6 | `0x05506035` | LIRC technics/RAK-CH144WH | ✅ |
| CD stop | 160 | 10 | 0 | `0x05500055` | LIRC technics/RAK-CH144WH | ✅ |
| CD previous | 160 | 10 | 73 | `0x055092C7` | LIRC technics/RAK-CH144WH | ✅ |
| CD next | 160 | 10 | 74 | `0x05505207` | LIRC technics/RAK-CH144WH | ✅ |
| CD search back | 160 | 10 | 2 | `0x05504015` | LIRC technics/EUR642100 | ✅ |
| CD search forward | 160 | 10 | 3 | `0x0550C095` | LIRC technics/EUR642100 | ✅ |
| CD open/close | 160 | 10 | 1 | `0x055080D5` | LIRC technics/RAK-CH745WH | ✅ |
| CD repeat | 160 | 10 | 71 | `0x0550E2B7` | LIRC technics/RAK-CH745WH | ✅ |
| CD A-B repeat | 160 | 10 | 72 | `0x05501247` | LIRC technics/EUR642100 | ✅ |
| CD random | 160 | 10 | 77 | `0x0550B2E7` | LIRC technics/EUR642100 | ✅ |
| CD program | 160 | 10 | 138 | `0x05505104` | LIRC technics/RAK-CH144WH | ✅ |
| CD recall | 160 | 10 | 129 | `0x055081D4` | LIRC technics/EUR642100 | ✅ |
| CD clear | 160 | 10 | 128 | `0x05500154` | LIRC technics/EUR642100 | ✅ |
| CD cancel | 160 | 10 | 163 | `0x0550C590` | LIRC technics/RAK-CH144WH | ✅ |
| CD time mode | 160 | 10 | 85 | `0x0550AAFF` | LIRC technics/EUR642100 | ✅ |
| Deck play | 160 | 8 | 10 | `0x05105045` | LIRC technics/RAK-CH144WH | ✅ |
| Deck play reverse | 160 | 8 | 11 | `0x0510D0C5` | LIRC technics/RAK-CH144WH | ✅ |
| Deck stop | 160 | 8 | 0 | `0x05100015` | LIRC technics/RAK-CH144WH | ✅ |
| Deck pause | 160 | 8 | 6 | `0x05106075` | LIRC technics/RAK_SU129WH | ✅ |
| Deck rewind | 160 | 8 | 2 | `0x05104055` | LIRC technics/RAK-CH144WH | ✅ |
| Deck fast forward | 160 | 8 | 3 | `0x0510C0D5` | LIRC technics/RAK-CH144WH | ✅ |
| Deck 1/2 | 160 | 8 | 149 | `0x0510A9BC` | LIRC technics/RAK-CH144WH | ✅ |
| Deck open/close | 160 | 8 | 1 | `0x05108095` | LIRC technics/RAK-CH745WH | ✅ |

## Home Assistant

ESPHome devices are discovered automatically (Settings > Devices & services).
A ready-made dashboard is in [`homeassistant/dashboard.yaml`](homeassistant/dashboard.yaml).
It has three views: a compact, phone-friendly "Remote" laid out like a handset,
"All controls" with one section per unit (system, SE-CA1060 amplifier,
ST-CA1060 tuner, number keys, SL-CA1060 CD, RS-CA1060 deck), and "Code research".

The "Stack" view uses a custom card,
[`homeassistant/technics-stack-card.js`](homeassistant/technics-stack-card.js),
that draws the four units with a volume knob you can turn, a VFD-style display
showing the last code sent, and the tuner's IR sensor lighting up on each press.
To install it, copy the file to `/config/www/` and add it under
Settings > Dashboards > three dots > Resources as `/local/technics-stack-card.js`
(type: JavaScript module). The card takes two optional options:

```yaml
type: custom:technics-stack-card
prefix: button.technics_remote_                  # button entity id prefix
last_code: sensor.technics_remote_last_code_sent # sensor shown on the display
```

### Apple Home

The stack can also appear in Apple Home as a TV accessory, with the iPhone
Control Center Remote and the volume buttons working on it. The setup (template
media player, transport script, Remote key automation, HomeKit accessory mode)
is in [`homeassistant/apple-home.md`](homeassistant/apple-home.md).

## Development

```bash
python3 -m pytest tests -q    # tests the Panasonic encoding
```
