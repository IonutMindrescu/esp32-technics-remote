import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))
from panasonic_code import panasonic_command  # noqa: E402


def test_known_panasonic_tv_power():
    # IRDB Panasonic TV power 128/0/61 is the well-known 0x4004 / 0x0100BCBD
    assert panasonic_command(128, 0, 61) == 0x0100BCBD


def test_audio_candidate_power():
    assert panasonic_command(160, 194, 191) == 0x0543FDBB


@pytest.mark.parametrize("args", [(256, 0, 0), (0, -1, 0), (0, 0, 300)])
def test_out_of_range(args):
    with pytest.raises(ValueError):
        panasonic_command(*args)
