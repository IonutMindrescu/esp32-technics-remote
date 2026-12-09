"""Convert IRDB "Panasonic" codes (device, subdevice, function) to the
address/command pair used by ESPHome's ``remote_transmitter.transmit_panasonic``.

IRDB lists the bytes as they are sent on the wire (LSB first); ESPHome expects
them MSB first, so each byte is bit-reversed. The last byte is the XOR checksum.

Run directly to print the candidate code table (Markdown) for the README.
"""

PANASONIC_ADDRESS = 0x4004

# (label, device, subdevice, function, source)
# Technics remotes of the 1990s share one code family (device 160):
#   160/28 system (power, sleep, 10-key), 160/0 amplifier/input selector,
#   160/4 tuner, 160/8 cassette deck, 160/10 CD.
# Main source: LIRC RAK-CH144WH (sibling of the SC-CA1060's RAK-CH143WH),
# cross-checked with LIRC RAK-CH115WH/CH215WH/CH220WH/CH745WH, RAK-SC304W,
# RAK-SC510W, RAK-SU301W, RAK_SU129WH, EUR642100 (CD) and Flipper-IRDB
# Technics_EUR646496.
_CH144 = "LIRC technics/RAK-CH144WH"
_CH745 = "LIRC technics/RAK-CH745WH"
_SU301 = "LIRC technics/RAK-SU301W"
_CD = "LIRC technics/EUR642100"
CANDIDATES = [
    # System
    ("Power", 160, 28, 61, _CH144),
    ("Sleep", 160, 28, 150, _CH144),
    *[(f"Key {n}", 160, 28, 15 + n, _CH144) for n in range(1, 10)],
    ("Key 0", 160, 28, 25, _CH144),
    ("Key >10", 160, 28, 132, _CH144),
    # SE-CA1060 amplifier / input selector
    # On the SC-CA1060 the volume codes are swapped compared to the LIRC
    # labels (LIRC: 32 = up, 33 = down); verified on the real system.
    ("Volume up", 160, 0, 33, _CH144),
    ("Volume down", 160, 0, 32, _CH144),
    ("Mute", 160, 0, 50, _CH144),
    ("Balance left", 160, 0, 38, _CH144),
    ("Balance right", 160, 0, 39, _CH144),
    ("Input CD", 160, 0, 148, _CH144),
    ("Input Tuner", 160, 0, 146, _SU301),
    ("Input Tape", 160, 0, 150, "LIRC technics/RAK-CH215WH"),
    ("Input Phono", 160, 0, 144, _CH745),
    # ST-CA1060 tuner (presets are selected with the Key buttons)
    ("Tuner band", 160, 4, 164, _CH144),
    ("Tuner auto/mono", 160, 4, 51, _CH144),
    ("Tuner preset up", 160, 4, 52, _SU301),
    ("Tuner preset down", 160, 4, 53, _SU301),
    # SL-CA1060 CD player (tracks are selected with the Key buttons)
    ("CD play", 160, 10, 10, _CH144),
    ("CD pause", 160, 10, 6, _CH144),
    ("CD stop", 160, 10, 0, _CH144),
    ("CD previous", 160, 10, 73, _CH144),
    ("CD next", 160, 10, 74, _CH144),
    ("CD search back", 160, 10, 2, _CD),
    ("CD search forward", 160, 10, 3, _CD),
    ("CD open/close", 160, 10, 1, _CH745),
    ("CD repeat", 160, 10, 71, _CH745),
    ("CD A-B repeat", 160, 10, 72, _CD),
    ("CD random", 160, 10, 77, _CD),
    ("CD program", 160, 10, 138, _CH144),
    ("CD recall", 160, 10, 129, _CD),
    ("CD clear", 160, 10, 128, _CD),
    ("CD cancel", 160, 10, 163, _CH144),
    ("CD time mode", 160, 10, 85, _CD),
    # RS-CA1060 double cassette deck
    ("Deck play", 160, 8, 10, _CH144),
    ("Deck play reverse", 160, 8, 11, _CH144),
    ("Deck stop", 160, 8, 0, _CH144),
    ("Deck pause", 160, 8, 6, "LIRC technics/RAK_SU129WH"),
    ("Deck rewind", 160, 8, 2, _CH144),
    ("Deck fast forward", 160, 8, 3, _CH144),
    ("Deck 1/2", 160, 8, 149, _CH144),
    ("Deck open/close", 160, 8, 1, _CH745),
]

# Codes that could alter inserted media (record / record-mute on the deck).
# Never offered as buttons, and blocked by the firmware's send_code script.
BLOCKED = {(160, 8, 8), (160, 8, 130)}

# Confirmed on the real SC-CA1060 (2026-12-09).
CONFIRMED = {"Power", "Volume up", "Volume down", "Mute", "Tuner band"}


def _rev8(value: int) -> int:
    return int(f"{value:08b}"[::-1], 2)


def panasonic_command(device: int, subdevice: int, function: int) -> int:
    for name, value in (("device", device), ("subdevice", subdevice), ("function", function)):
        if not 0 <= value <= 255:
            raise ValueError(f"{name} must be 0-255, got {value}")
    d, s, f = _rev8(device), _rev8(subdevice), _rev8(function)
    return (d << 24) | (s << 16) | (f << 8) | (d ^ s ^ f)


def markdown_table() -> str:
    lines = [
        "| Button | Device | Subdevice | Function | ESPHome command | Source | Confirmed |",
        "|---|---|---|---|---|---|---|",
    ]
    for label, d, s, f, src in CANDIDATES:
        lines.append(
            f"| {label} | {d} | {s} | {f} | `0x{panasonic_command(d, s, f):08X}` | {src} "
            f"| {'✅' if label in CONFIRMED else '❔'} |"
        )
    return "\n".join(lines)


def yaml_buttons() -> str:
    """ESPHome `button:` entries for the candidates (pasted into the YAML)."""
    out = []
    for label, d, s, f, _ in CANDIDATES:
        out.append(
            f"""  - platform: template
    name: "{label}"
    icon: mdi:remote
    on_press:
      - script.execute: {{id: send_code, label: "{label}", device: {d}, subdevice: {s}, function: {f}}}
"""
        )
    return "".join(out)


if __name__ == "__main__":
    import sys

    print(yaml_buttons() if "--yaml" in sys.argv else markdown_table())
