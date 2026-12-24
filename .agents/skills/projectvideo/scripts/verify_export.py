"""Verify a narrated or wordless Foley MP4 using Python and FFmpeg."""

import argparse
from array import array
import math
import json
from pathlib import Path
import re
import subprocess
import sys


SAMPLE_RATE = 12000
AUDIO_TOLERANCE = 0.050
MIN_CORRELATION = 0.95


def ffmpeg_run(executable, *args):
    result = subprocess.run(
        [executable, "-hide_banner", "-nostdin", *args],
        capture_output=True,
        check=False,
    )
    if result.returncode:
        tail = result.stderr.decode(errors="replace").strip().splitlines()[-5:]
        raise ValueError("\n".join(tail) or f"FFmpeg exited with code {result.returncode}")
    return result


def read_audio(executable, source):
    result = ffmpeg_run(
        executable, "-v", "error", "-i", str(source), "-map", "0:a:0",
        "-ac", "1", "-ar", str(SAMPLE_RATE), "-f", "s16le", "pipe:1",
    )
    samples = array("h")
    samples.frombytes(result.stdout)
    if sys.byteorder != "little":
        samples.byteswap()
    if not samples:
        raise ValueError(f"No audio samples found in {source}")
    return samples


def inspect_video(executable, source):
    result = ffmpeg_run(
        executable, "-nostats", "-i", str(source), "-map", "0:v:0", "-an",
        "-vf", "scale=270:480,blackdetect=d=0.10:pix_th=0.10,freezedetect=n=-60dB:d=0.4,showinfo",
        "-fps_mode", "passthrough", "-f", "null", "-",
    )
    log = result.stderr.decode(errors="replace")
    inputs = log.split("Stream mapping:", 1)[0]
    video = re.search(r"Stream #0:[^\r\n]*?Video: (\w+)([^\r\n]*)", inputs)
    audio = re.search(r"Stream #0:[^\r\n]*?Audio: (\w+)", inputs)
    if video is None:
        raise ValueError("FFmpeg reported no video stream.")
    dimensions = re.search(r"\b(\d{2,})x(\d{2,})(?=[ ,\[])", video[2])
    if dimensions is None:
        raise ValueError("FFmpeg did not report the video dimensions.")
    timestamps = [
        (int(frame), float(seconds))
        for frame, seconds in re.findall(r"\bn:\s*(\d+)\s+pts:\s*-?\d+\s+pts_time:([-\d.eE+]+)", log)
    ]
    if not timestamps:
        raise ValueError("FFmpeg did not report decoded frame timestamps.")
    spans = [
        line.split("] ", 1)[-1]
        for line in log.splitlines()
        if "black_start:" in line or "lavfi.freezedetect.freeze_start:" in line
    ]
    return video[1], audio[1] if audio else None, tuple(map(int, dimensions.groups())), timestamps, spans


def strongest_window(samples, first, last):
    length = min(SAMPLE_RATE // 3, last - first)
    if length < 2:
        return None
    starts = range(first, last - length + 1, max(1, length // 2))
    start = max(starts, key=lambda at: sum(value * value for value in samples[at:at + length]))
    if max(abs(value) for value in samples[start:start + length]) < 16:
        return None
    return start, start + length


def correlation(left, right):
    count = len(left)
    left_mean, right_mean = sum(left) / count, sum(right) / count
    left_energy = sum((value - left_mean) ** 2 for value in left)
    right_energy = sum((value - right_mean) ** 2 for value in right)
    if not left_energy or not right_energy:
        return 0
    product = sum((a - left_mean) * (b - right_mean) for a, b in zip(left, right))
    return product / math.sqrt(left_energy * right_energy)


def verify_master(master, rendered, issues):
    limit = min(len(master), len(rendered))
    if abs(len(master) - len(rendered)) / SAMPLE_RATE > AUDIO_TOLERANCE:
        issues.append("Export audio differs from the supplied master's duration by more than 50 ms.")
    radius = min(3 * SAMPLE_RATE, limit // 3)
    regions = (
        ("beginning", 0, radius),
        ("middle", (limit - radius) // 2, (limit + radius) // 2),
        ("end", limit - radius, limit),
    )
    tested = 0
    for index, (label, first, last) in enumerate(regions):
        window = strongest_window(master, first, last)
        if window is None:
            # Fall back to a larger region when the take begins or ends with a long pause.
            window = strongest_window(master, index * limit // 3, (index + 1) * limit // 3)
        if window is None:
            continue
        start, end = window
        score = correlation(master[start:end], rendered[start:end])
        print(f"Master waveform at {label} ({start / SAMPLE_RATE:.2f}s): {score:.3f}")
        if score < MIN_CORRELATION:
            issues.append(f"Export audio at the {label} differs from, or is offset from, the supplied master.")
        tested += 1
    if not tested:
        issues.append("The supplied master did not contain enough signal for waveform comparison.")


def verify_foley(receipt, master, rendered, frames, fps, issues):
    if not isinstance(receipt, dict) or receipt.get("audioMode") != "foley-only" or (
        receipt.get("frames"), receipt.get("fps")
    ) != (frames, fps):
        raise ValueError("Foley receipt does not match the export timeline.")
    required = receipt.get("required")
    if not isinstance(required, list) or not required:
        raise ValueError("A Foley-only final requires recorded effects.")
    seen = set()
    for item in required:
        if not isinstance(item, dict):
            raise ValueError("Invalid required Foley event.")
        name, kind = item.get("id"), item.get("kind")
        start, duration = item.get("start"), item.get("duration")
        if (not isinstance(name, str) or not name or name in seen or kind != "foley"
            or not all(isinstance(x, (int, float)) and math.isfinite(x) for x in (start, duration))
            or start < 0 or duration < 0.04 or start + duration > frames / fps + 1e-8
        ):
            raise ValueError(f"Invalid required Foley event: {name}")
        seen.add(name)
        a = round(start * SAMPLE_RATE)
        b = min(round((start + duration) * SAMPLE_RATE), len(master), len(rendered))
        window = strongest_window(master, a, b)
        if window is None:
            issues.append(f"Required Foley is silent in the mix: {name}")
            continue
        first, last = window
        quality = correlation(master[first:last], rendered[first:last])
        print(f"Decoded Foley {name} ({start:.3f}s): waveform correlation {quality:.3f}")
        if quality < MIN_CORRELATION:
            issues.append(f"Required Foley differs from, or is offset from, the master: {name}")


def positive_int(value):
    number = int(value)
    if number <= 0:
        raise argparse.ArgumentTypeError("expected a positive integer")
    return number


def input_file(value):
    path = Path(value).resolve()
    if not path.is_file():
        raise argparse.ArgumentTypeError(f"file not found: {value}")
    return path


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("export", type=input_file, help="rendered MP4")
    parser.add_argument("narration", nargs="?", type=input_file, help="original voiceover file in narrated mode")
    parser.add_argument("--audio-mode", choices=("narrated", "foley-only", "silent"), default="narrated")
    parser.add_argument("--frames", type=positive_int, help="expected timeline frames in foley-only or silent mode")
    parser.add_argument("--foley-receipt", type=input_file, help="Foley-only required-event receipt")
    parser.add_argument("--master", type=input_file, help="optional pre-encode audio master")
    parser.add_argument("--ffmpeg", default="ffmpeg", help="FFmpeg executable or full path")
    parser.add_argument("--width", default=1080, type=positive_int)
    parser.add_argument("--height", default=1920, type=positive_int)
    parser.add_argument("--fps", default=30, type=positive_int)
    args = parser.parse_args()
    foley = args.audio_mode == "foley-only"
    silent = args.audio_mode == "silent"
    if silent:
        if args.narration or not args.frames:
            parser.error("Silent mode requires --frames, without narration.")
    elif foley:
        if args.narration or not (args.frames and args.master and args.foley_receipt):
            parser.error("Foley-only requires --frames, --master and --foley-receipt, without narration.")
    elif not args.narration:
        parser.error("Narrated mode requires the original voiceover file.")
    issues = []

    try:
        video, audio, size, timestamps, spans = inspect_video(args.ffmpeg, args.export)
        reference = None if silent else read_audio(args.ffmpeg, args.master if foley else args.narration)
        rendered = None if silent else (read_audio(args.ffmpeg, args.export) if audio else None)
        if not silent and args.master and rendered is not None:
            mix = reference if foley else read_audio(args.ffmpeg, args.master)
            if foley and abs(len(mix) / SAMPLE_RATE - args.frames / args.fps) > AUDIO_TOLERANCE:
                issues.append("Foley master differs from the timeline by more than 50 ms.")
            verify_master(mix, rendered, issues)
            if foley:
                receipt = json.loads(args.foley_receipt.read_text(encoding="utf-8"))
                verify_foley(receipt, mix, rendered, args.frames, args.fps, issues)
    except (OSError, ValueError) as exc:
        parser.exit(2, f"Unable to verify export: {exc}\n")

    reference_duration = args.frames / args.fps if (foley or silent) else len(reference) / SAMPLE_RATE
    expected_frames = args.frames if (foley or silent) else math.floor(reference_duration * args.fps + 0.5)
    label = "Silent timeline" if silent else ("Foley-only timeline" if foley else "Narration")
    print(f"{size[0]}×{size[1]} | {video}/{audio or 'no audio'} | {len(timestamps)} decoded frames")
    print(f"{label} {reference_duration:.3f}s | expected {expected_frames} frames at {args.fps} fps")
    if rendered is not None:
        print(f"Decoded export audio {len(rendered) / SAMPLE_RATE:.3f}s")
    if silent:
        if video != "h264":
            issues.append("Expected H.264 video.")
        if audio is not None:
            issues.append(f"Expected silent export with no audio stream, found {audio}.")
    elif (video, audio) != ("h264", "aac"):
        issues.append("Expected H.264 video and AAC audio.")
    if size != (args.width, args.height):
        issues.append(f"Expected {args.width}×{args.height} video.")
    if len(timestamps) != expected_frames:
        issues.append(f"Decoded {len(timestamps)} frames, expected {expected_frames}.")
    for index, (frame, seconds) in enumerate(timestamps):
        if frame != index or abs(seconds - index / args.fps) > 0.002:
            issues.append(f"Frame {index} is at {seconds:.6f}s, expected {index / args.fps:.6f}s.")
            break
    if rendered is not None and abs(len(rendered) / SAMPLE_RATE - reference_duration) > AUDIO_TOLERANCE:
        issues.append(f"Export audio differs from the {label.lower()} duration by more than 50 ms.")
    issues.extend(spans)
    for issue in issues:
        print(f"Review: {issue}", file=sys.stderr)
    if not issues:
        print("Export checks passed.")
    return int(bool(issues))


if __name__ == "__main__":
    raise SystemExit(main())
