"""Regenerates the np-*.npz fixtures (needs numpy; tests themselves do not)."""
import pathlib

import numpy as np

out = pathlib.Path(__file__).parent
arrays = dict(
    f8=np.arange(6, dtype=np.float64).reshape(2, 3) / 4,
    f4=np.array([1.5, -2.5], dtype=np.float32),
    i4=np.array([-1, 0, 1], dtype=np.int32),
    u1=np.arange(200, dtype=np.uint8),
    flag=np.array([True, False, True]),
    fortran=np.asfortranarray(np.arange(6, dtype=np.int16).reshape(2, 3)),
    scalar=np.float64(7.5),
    empty=np.zeros((0,), dtype=np.float64),
)
np.savez(out / 'np-stored.npz', **arrays)
np.savez_compressed(out / 'np-deflated.npz', **arrays)
