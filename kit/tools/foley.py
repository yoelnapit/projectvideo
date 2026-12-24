"""Quiet surface contact when a suitable recorded footstep is unavailable."""
import numpy as np


def step(rate, surface, rng, weight=0.5):
    """Mono heel-to-sole contact. Place the first sample at the heel frame."""
    specs = {"earth": (76, 305, .23, .24), "wood": (112, 480, .17, .09)}
    body, cutoff, length, texture = specs[surface]
    weight = float(np.clip(weight, 0, 1))
    t = np.arange(round(rate * length)) / rate
    body *= rng.uniform(.86, 1.14)
    raw = np.fft.rfft(rng.standard_normal(len(t)))
    hz = np.fft.rfftfreq(len(t), 1 / rate)
    grain = np.fft.irfft(raw / (1 + (hz / cutoff) ** 5), len(t))
    grain *= np.exp(-((t - .046) / .040) ** 2)
    phase = 2 * np.pi * body * t
    attack = (1 - np.exp(-t / .012)) ** 2
    heel = np.sin(phase) * np.exp(-t / .031) * attack
    sole = .24 * np.sin(phase * .73) * np.exp(-((t - .064) / .035) ** 2)
    release = np.clip((length - t) / .028, 0, 1)
    return (heel + sole + texture * grain) * release * (.30 + .55 * weight)
