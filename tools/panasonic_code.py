"""Convert IRDB "Panasonic" codes (device, subdevice, function) to the
address/command pair used by ESPHome's ``remote_transmitter.transmit_panasonic``.

IRDB lists the bytes as they are sent on the wire (LSB first); ESPHome expects
them MSB first, so each byte is bit-reversed. The last byte is the XOR checksum.

Run directly to print the candidate code table (Markdown) for the README.
"""

PANASONIC_ADDRESS = 0x4004

# (label, device, subdevice, function, IRDB source)
CANDIDATES = [
    ("RX309 Power", 160, 194, 191, "Panasonic/Unknown_RAK-RX309W"),
    ("RX309 Volume up", 160, 194, 176, "Panasonic/Unknown_RAK-RX309W"),
    ("RX309 Volume down", 160, 194, 177, "Panasonic/Unknown_RAK-RX309W"),
    ("RX309 CD", 160, 194, 182, "Panasonic/Unknown_RAK-RX309W"),
    ("RX309 Deck", 160, 194, 173, "Panasonic/Unknown_RAK-RX309W"),
    ("RX309 Tuner band", 160, 194, 184, "Panasonic/Unknown_RAK-RX309W"),
    ("RX309 CD Play", 160, 194, 135, "Panasonic/Unknown_RAK-RX309W"),
    ("RX309 CD Stop", 160, 194, 128, "Panasonic/Unknown_RAK-RX309W"),
    ("Receiver Volume up", 160, 0, 32, "Panasonic/Receiver"),
    ("Receiver Volume down", 160, 0, 33, "Panasonic/Receiver"),
    ("Receiver Mute", 160, 0, 50, "Panasonic/Receiver"),
    ("Receiver Aux", 160, 0, 154, "Panasonic/Receiver"),
    ("Receiver Tuner", 160, 4, 164, "Panasonic/Receiver"),
    ("Receiver Power off", 160, 28, 61, "Panasonic/Receiver"),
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
        "| Button | Device | Subdevice | Function | ESPHome command | IRDB source | Confirmed |",
        "|---|---|---|---|---|---|---|",
    ]
    for label, d, s, f, src in CANDIDATES:
        lines.append(
            f"| {label} | {d} | {s} | {f} | `0x{panasonic_command(d, s, f):08X}` | {src} | ❔ |"
        )
    return "\n".join(lines)


if __name__ == "__main__":
    print(markdown_table())
