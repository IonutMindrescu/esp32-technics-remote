# ESP32 Technics Remote

An infrared remote for the **Technics SC-CA1060** hi-fi system (1994:
SE-CA1060 amplifier, ST-CA1060 tuner, RS-CA1060 cassette deck, SL-CA1060 CD
player), built with an **ESP32-C3 SuperMini** and a **KY-005** IR transmitter
on **ESPHome**, controlled from **Home Assistant** or straight from a browser.

The original remote (probably RAK-CH143WH or RAK-CH729WH) is missing, and its
codes are not published anywhere. That is why the firmware has two parts:

1. **Candidate buttons**: Panasonic codes from
   [IRDB](https://github.com/probonopd/irdb/tree/master/codes/Panasonic) for
   audio systems of the same era (Technics is a Panasonic brand and uses the
   same protocol).
2. **Research mode**: send any code (Device / Subdevice / Function), or scan
   all functions 0–255 automatically and watch what the system reacts to.

## Parts

| Part | Notes |
|---|---|
| ESP32-C3 SuperMini | USB-C |
| KY-005 (940 nm IR transmitter) | ~1–3 m range when driven directly from a GPIO |
| 3D-printed case | [`hardware/case/case_v4.stl`](hardware/case/case_v4.stl) |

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

![Case v4](hardware/case/case_v4.png)

[`hardware/case/case_v4.stl`](hardware/case/case_v4.stl) contains both printed
parts in one file: the enclosure, whose round opening on top holds the IR
LED, and the base plate, whose slot gives access to the USB-C port. The whole layout fits in about 23 × 46 × 25.5 mm.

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

1. Put the system in standby, with the ESP 1–2 m from the sensor.
2. Try the candidate buttons first (**RX309 …**, **Receiver …**).
3. If nothing reacts, set **Research Device** = 160, **Research Subdevice** =
   194, **Research Function** = 0, **Research Scan interval** = 2 s and turn
   on **Research Scan**. Watch the system; when it reacts, stop the scan.
   **Last code sent** shows the code (because of the interval it may be the
   one before it). Confirm it with **Research Send code**.
4. Also try other subdevices (0, 4, 28, then the rest of 0–255) and other
   devices (e.g. 160–170).
5. Record the codes you find in the table below and add them as fixed buttons
   in `technics-remote.yaml`.

## Codes

Encoding: `address 0x4004`; the command is computed from
device/subdevice/function by `tools/panasonic_code.py` (the same logic runs
in a lambda in the `send_current` script of `technics-remote.yaml`).

| Button | Device | Subdevice | Function | ESPHome command | IRDB source | Confirmed |
|---|---|---|---|---|---|---|
| RX309 Power | 160 | 194 | 191 | `0x0543FDBB` | Panasonic/Unknown_RAK-RX309W | ❔ |
| RX309 Volume up | 160 | 194 | 176 | `0x05430D4B` | Panasonic/Unknown_RAK-RX309W | ❔ |
| RX309 Volume down | 160 | 194 | 177 | `0x05438DCB` | Panasonic/Unknown_RAK-RX309W | ❔ |
| RX309 CD | 160 | 194 | 182 | `0x05436D2B` | Panasonic/Unknown_RAK-RX309W | ❔ |
| RX309 Deck | 160 | 194 | 173 | `0x0543B5F3` | Panasonic/Unknown_RAK-RX309W | ❔ |
| RX309 Tuner band | 160 | 194 | 184 | `0x05431D5B` | Panasonic/Unknown_RAK-RX309W | ❔ |
| RX309 CD Play | 160 | 194 | 135 | `0x0543E1A7` | Panasonic/Unknown_RAK-RX309W | ❔ |
| RX309 CD Stop | 160 | 194 | 128 | `0x05430147` | Panasonic/Unknown_RAK-RX309W | ❔ |
| Receiver Volume up | 160 | 0 | 32 | `0x05000401` | Panasonic/Receiver | ❔ |
| Receiver Volume down | 160 | 0 | 33 | `0x05008481` | Panasonic/Receiver | ❔ |
| Receiver Mute | 160 | 0 | 50 | `0x05004C49` | Panasonic/Receiver | ❔ |
| Receiver Aux | 160 | 0 | 154 | `0x0500595C` | Panasonic/Receiver | ❔ |
| Receiver Tuner | 160 | 4 | 164 | `0x05202500` | Panasonic/Receiver | ❔ |
| Receiver Power off | 160 | 28 | 61 | `0x0538BC81` | Panasonic/Receiver | ❔ |

## Home Assistant

Once the codes are confirmed, add the device in HA (ESPHome devices are
discovered automatically). An example card is in
[`homeassistant/dashboard-card.yaml`](homeassistant/dashboard-card.yaml).

## Development

```bash
python3 -m pytest tests -q    # tests the Panasonic encoding
```
