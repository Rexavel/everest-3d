import numpy as np
import pytest

from everest_terrain.imagery import tone_map


def test_bright_snow_keeps_its_detail():
    shaded, sunlit, glare = tone_map(np.array([0.6, 0.9, 1.3]))
    assert shaded + 10 < sunlit < glare - 10
    assert glare < 255


def test_black_stays_black():
    assert tone_map(np.array([0.0]))[0] == 0


def test_dark_rock_is_much_darker_than_snow():
    rock, snow = tone_map(np.array([0.08, 0.9]))
    assert int(snow) - int(rock) > 100
