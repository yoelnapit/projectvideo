"""Generate 10.0-second warm coastal anime soundtrack for senja-anime."""
from pathlib import Path
import wave
import numpy as np

SR = 48000
DUR = 10.0
N = int(SR * DUR)
t = np.arange(N, dtype=np.float64) / SR
rng = np.random.default_rng(77)

# 1. Soft sunset sea breeze
raw = rng.normal(0, 1, N)
breeze = np.convolve(raw, np.ones(150) / 150, mode="same")
breeze = np.convolve(breeze, np.ones(95) / 95, mode="same") * 0.36
sig = breeze * (0.45 + 0.32 * np.sin(2 * np.pi * 0.14 * t) + 0.14 * np.cos(2 * np.pi * 0.32 * t))


def add_chime(t0, dur, freq, amp):
    i0 = max(0, int(t0 * SR))
    i1 = min(N, int((t0 + dur) * SR))
    if i1 <= i0:
        return
    lt = t[i0:i1] - t0
    u = np.clip(lt / dur, 0.0, 1.0)
    env = np.minimum(1.0, lt / 0.04) * np.exp(-2.1 * u)
    tone = (
        0.72 * np.sin(2 * np.pi * freq * lt)
        + 0.20 * np.sin(2 * np.pi * freq * 2.0 * lt) * np.exp(-3.8 * u)
        + 0.08 * np.sin(2 * np.pi * freq * 3.0 * lt) * np.exp(-5.8 * u)
    )
    sig[i0:i1] += amp * env * tone


def add_step(t0, amp=0.045, pitch=150.0):
    i0 = max(0, int(t0 * SR))
    i1 = min(N, i0 + int(0.08 * SR))
    if i1 <= i0:
        return
    lt = t[i0:i1] - t0
    sig[i0:i1] += amp * np.exp(-52.0 * lt) * np.sin(2 * np.pi * (pitch - 40 * lt) * lt)


for t0, f, amp in [
    (0.20, 392.00, 0.095), (0.42, 493.88, 0.075), (0.65, 587.33, 0.065), (0.95, 739.99, 0.055),
    (2.80, 440.00, 0.085), (3.05, 554.37, 0.065), (3.32, 659.25, 0.055),
    (5.20, 493.88, 0.085), (5.46, 587.33, 0.065), (5.75, 783.99, 0.055),
    (7.35, 392.00, 0.095), (7.62, 493.88, 0.075), (7.92, 659.25, 0.065), (8.30, 783.99, 0.050),
]:
    add_chime(t0, 2.4, f, amp)

# Wooden-deck footsteps synced to Sora's approach walk (frames 12..104 -> 0.50..4.33s)
for k, st in enumerate(np.linspace(0.75, 4.10, 6)):
    add_step(float(st), amp=0.042 + 0.008 * (k % 2), pitch=148.0 + 16.0 * (k % 2))

fade_in = np.minimum(1.0, t / 0.25)
fade_out = np.minimum(1.0, (DUR - t) / 0.50)
sig = np.clip(sig * fade_in * fade_out, -0.92, 0.92)
pcm = (sig * 32767.0).astype("<i2")

out = Path(__file__).resolve().parent / "work/master.wav"
out.parent.mkdir(parents=True, exist_ok=True)
with wave.open(str(out), "wb") as wf:
    wf.setnchannels(2)
    wf.setsampwidth(2)
    wf.setframerate(SR)
    stereo = np.repeat(pcm[:, None], 2, axis=1).ravel()
    wf.writeframes(stereo.tobytes())
print("Generated", out, out.stat().st_size)
