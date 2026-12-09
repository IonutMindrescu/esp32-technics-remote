import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))
from panasonic_code import CANDIDATES, CONFIRMED, markdown_table, panasonic_command  # noqa: E402


def test_known_panasonic_tv_power():
    # IRDB Panasonic TV power 128/0/61 is the well-known 0x4004 / 0x0100BCBD
    assert panasonic_command(128, 0, 61) == 0x0100BCBD


def test_audio_candidate_power():
    assert panasonic_command(160, 194, 191) == 0x0543FDBB


@pytest.mark.parametrize("args", [(256, 0, 0), (0, -1, 0), (0, 0, 300)])
def test_out_of_range(args):
    with pytest.raises(ValueError):
        panasonic_command(*args)


@pytest.mark.parametrize(
    "dsf, lirc_command",
    [
        # LIRC technics/RAK-CH144WH: pre_data 0x80080A (25 bits) + 23-bit code;
        # the low 32 bits of the 48-bit frame are the ESPHome command.
        ((160, 28, 61), 0x0538BC81),  # KEY_POWER   0x38BC81
        ((160, 0, 32), 0x05000401),  # KEY_VOLUMEUP 0x000401
        ((160, 0, 50), 0x05004C49),  # MUTING      0x004C49
        ((160, 10, 10), 0x05505005),  # CD->        0x505005
    ],
)
def test_matches_lirc_technics_codes(dsf, lirc_command):
    assert panasonic_command(*dsf) == lirc_command


def test_no_candidate_button_can_alter_media():
    from panasonic_code import BLOCKED, CANDIDATES

    assert not [c for c in CANDIDATES if tuple(c[1:4]) in BLOCKED]


def test_firmware_blocks_record_codes():
    yaml = (Path(__file__).resolve().parent.parent / "technics-remote.yaml").read_text()
    assert "device == 160 && subdevice == 8 && (function == 8 || function == 130)" in yaml


def test_every_button_is_confirmed():
    assert {label for label, *_ in CANDIDATES} == CONFIRMED
    assert "❔" not in markdown_table()
