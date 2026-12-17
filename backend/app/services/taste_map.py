"""A flat map of the tastes: who is close in 32 dimensions is close on it. Pure functions, without the database.

This is t-SNE (van der Maaten and Hinton, 2008), written out: everyone attracts the few people closest to them, and
pushes everybody else away a little, until it settles. Only neighbours mean something: neither the axes nor the
distance between two far groups do. It compares everyone with everyone, so it draws a sample; the others then take
place among those they resemble, which costs the same for each of them however many they are.
"""

from __future__ import annotations

import numpy as np

from app.services.taste_model import Floats

# How many neighbours count for each person.
NEIGHBOURS = 20
STEPS = 350
# At first, groups are pulled tighter than they are, so that they can cross each other.
EARLY_STEPS, EARLY_PULL = 100, 8.0
# A map drawn again from the one of the day before only needs to adjust.
ADJUSTING_STEPS = 80


def draw(vectors: Floats, start: Floats | None = None) -> Floats:
    """`vectors`: unit. `start`: the places on the previous map, so that nobody has to look for themselves each day."""
    count = len(vectors)
    pull = _pull(vectors)
    if start is None:
        # The two directions along which people differ most: the map is the same each time, large groups well apart.
        centred = vectors - vectors.mean(0)
        axes = np.linalg.svd(centred, full_matrices=False)[2][:2]
        spots, steps = centred @ axes.T, STEPS
        spots = spots / max(float(spots.std()), 1e-9)
    else:
        spots, steps = start * _typical_size(count), ADJUSTING_STEPS
    spots = spots.astype(np.float32)
    speed, gain = np.zeros_like(spots), np.ones_like(spots)
    rate = max(count / EARLY_PULL, 10.0)
    for step in range(steps):
        early = start is None and step < EARLY_STEPS
        squares = (spots**2).sum(1)
        near = 1 / (1 + np.maximum(squares[:, None] + squares - 2 * spots @ spots.T, 0))
        np.fill_diagonal(near, 0)
        force = (pull * (EARLY_PULL if early else 1) - near / near.sum()) * near
        slope = 4 * (force.sum(1)[:, None] * spots - force @ spots)
        gain = np.where(np.sign(slope) == np.sign(speed), np.maximum(gain * 0.8, 0.01), gain + 0.2)
        speed = (0.5 if early else 0.8) * speed - rate * gain * slope
        spots = spots + speed
        spots -= spots.mean(0)
    return (spots / np.abs(spots).max()).astype(np.float32)


def settle(vectors: Floats, among: Floats, spots: Floats, *, nearest: int = 6) -> Floats:
    """The place of each vector on a map already drawn: between those it resembles most."""
    places = np.empty((len(vectors), 2), np.float32)
    for start in range(0, len(vectors), 5000):
        close = vectors[start : start + 5000] @ among.T
        best = np.argpartition(-close, min(nearest, len(among)) - 1, axis=1)[:, :nearest]
        weight = np.exp(25 * np.take_along_axis(close, best, 1))
        weight /= weight.sum(1, keepdims=True)
        places[start : start + 5000] = (weight[:, :, None] * spots[best]).sum(1)
    return places


def _typical_size(count: int) -> float:
    """About half the width of a map of this many people, before it is brought back between -1 and 1."""
    return 2.1 * count**0.5 if count < 100 else 6.5 * np.log(count) - 8


def _pull(vectors: Floats) -> Floats:
    """How much two people attract each other: as a share of all, the same both ways."""
    count = len(vectors)
    far = np.maximum(2 - 2 * vectors @ vectors.T, 0).astype(np.float64)
    np.fill_diagonal(far, np.inf)
    wanted = np.log(min(NEIGHBOURS, max(2, (count - 1) / 3)))
    nearest = far.min(1, keepdims=True)
    # How far each person looks, found by halving: those in a crowd look close by, the isolated ones far away.
    low, high = np.full((count, 1), 1e-4), np.full((count, 1), 1e6)
    for _ in range(40):
        reach = np.sqrt(low * high)
        share = np.exp(-(far - nearest) * reach)
        share /= share.sum(1, keepdims=True)
        entropy = -(share * np.log(np.maximum(share, 1e-300))).sum(1, keepdims=True)
        low, high = np.where(entropy > wanted, reach, low), np.where(entropy > wanted, high, reach)
    return ((share + share.T) / (2 * count)).astype(np.float32)
