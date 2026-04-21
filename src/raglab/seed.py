from __future__ import annotations

import os
import random

import numpy as np


def set_global_seed(seed_value: int = 42) -> None:
    random.seed(seed_value)
    np.random.seed(seed_value)
    os.environ["PYTHONHASHSEED"] = str(seed_value)
