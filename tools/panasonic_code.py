"""Convert IRDB "Panasonic" codes (device, subdevice, function) to the
address/command pair used by ESPHome's ``remote_transmitter.transmit_panasonic``.

IRDB lists the bytes as they are sent on the wire (LSB first); ESPHome expects
them MSB first, so each byte is bit-reversed. The last byte is the XOR checksum.

Run directly to print the candidate code table (Markdown) for the README.
"""

PANASONIC_ADDRESS = 0x4004

# (label, device, subdevice, function, source)
# Technics remotes of the 1990s share one code family (device 160):
#   160/0 amplifier, 160/28 system power, 160/4 tuner, 160/8 deck, 160/10 CD.
# Main source: LIRC RAK-CH144WH (sibling of the SC-CA1060's RAK-CH143WH),
# cross-checked with LIRC RAK-CH115WH, RAK-CH215WH, RAK-SC304W, RAK-SC510W,
# RAK-SU301W, RAK_SU129WH and Flipper-IRDB Technics_EUR646496.
_LIRC = "LIRC technics/RAK-CH144WH"
CANDIDATES = [
    ("Power", 160, 28, 61, _LIRC),
    ("Power alt SC", 160, 4, 61, "LIRC technics/RAK-SC304W"),
    ("Power alt SU", 160, 0, 61, "LIRC technics/RAK_SU129WH"),
    ("Sleep", 160, 28, 150, _LIRC),
    ("Volume up", 160, 0, 32, _LIRC),
    ("Volume down", 160, 0, 33, _LIRC),
    ("Mute", 160, 0, 50, _LIRC),
    ("Balance left", 160, 0, 38, _LIRC),
    ("Balance right", 160, 0, 39, _LIRC),
    ("Input CD", 160, 0, 148, _LIRC),
    ("Input Tuner", 160, 0, 146, "LIRC technics/RAK-SU301W"),
    ("Input Tape", 160, 0, 150, "LIRC technics/RAK-CH215WH"),
    ("Input Aux", 160, 0, 154, "LIRC technics/RAK_SU129WH"),
    ("Input Phono", 160, 0, 144, "LIRC technics/RAK_SU129WH"),
    ("Tuner band", 160, 4, 164, _LIRC),
    ("Tuner auto/mono", 160, 4, 51, _LIRC),
    ("Tuner preset up", 160, 4, 52, "LIRC technics/RAK-SU301W"),
    ("Tuner preset down", 160, 4, 53, "LIRC technics/RAK-SU301W"),
    ("CD play", 160, 10, 10, _LIRC),
    ("CD pause", 160, 10, 6, _LIRC),
    ("CD stop", 160, 10, 0, _LIRC),
    ("CD previous", 160, 10, 73, _LIRC),
    ("CD next", 160, 10, 74, _LIRC),
    ("CD open/close", 160, 10, 1, "LIRC technics/RAK-SC510W"),
    ("Deck play", 160, 8, 10, _LIRC),
    ("Deck play reverse", 160, 8, 11, _LIRC),
    ("Deck stop", 160, 8, 0, _LIRC),
    ("Deck rewind", 160, 8, 2, _LIRC),
    ("Deck fast forward", 160, 8, 3, _LIRC),
    ("Deck 1/2", 160, 8, 149, _LIRC),
    ("EQ flat", 160, 16, 143, _LIRC),
    # Panasonic mini systems (device 160, subdevice 194), kept as a fallback
    ("Alt 160-194 Power", 160, 194, 191, "IRDB Panasonic/Unknown_RAK-RX309W"),
    ("Alt 160-194 Volume up", 160, 194, 176, "IRDB Panasonic/Unknown_RAK-RX309W"),
    ("Alt 160-194 Volume down", 160, 194, 177, "IRDB Panasonic/Unknown_RAK-RX309W"),
]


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
            f"| {label} | {d} | {s} | {f} | `0x{panasonic_command(d, s, f):08X}` | {src} | ❔ |"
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
