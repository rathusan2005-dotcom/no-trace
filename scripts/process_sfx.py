#!/usr/bin/env python3
"""Convert raw downloaded SFX into trimmed, normalized web-ready MP3s in public/audio/.

Usage:
  python3 scripts/process_sfx.py /Users/rath/Downloads/sfx
"""
from __future__ import annotations

import math
import os
import struct
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "public" / "audio"


def run(cmd: list[str]) -> None:
    res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    if res.returncode != 0:
        raise RuntimeError(f"Command failed: {' '.join(cmd)}\n{res.stderr}")


def decode_mono_pcm(src: Path, tmp_wav: Path, sr: int = 22050) -> tuple[list[float], int]:
    run([
        "ffmpeg", "-y", "-i", str(src),
        "-ac", "1", "-ar", str(sr), "-f", "wav", str(tmp_wav),
    ])
    with wave.open(str(tmp_wav), "rb") as w:
        n = w.getnframes()
        raw = w.readframes(n)
    samples = [s / 32768.0 for (s,) in struct.iter_unpack("<h", raw)]
    return samples, sr


def find_onsets(
    samples: list[float],
    sr: int,
    *,
    win_ms: float = 12.0,
    min_gap_s: float = 0.28,
    threshold_ratio: float = 0.28,
    max_count: int = 4,
) -> list[float]:
    win = max(1, int(sr * win_ms / 1000.0))
    rms: list[float] = []
    for i in range(0, len(samples), win):
        chunk = samples[i : i + win]
        if not chunk:
            break
        energy = math.sqrt(sum(x * x for x in chunk) / len(chunk))
        rms.append(energy)
    if not rms:
        return []
    peak = max(rms)
    if peak < 1e-4:
        return []
    thresh = peak * threshold_ratio

    min_gap_bins = max(1, int(min_gap_s / (win_ms / 1000.0)))
    candidates: list[tuple[float, int]] = []
    last_idx = -min_gap_bins
    for i in range(1, len(rms)):
        if rms[i] >= thresh and rms[i - 1] < thresh and (i - last_idx) >= min_gap_bins:
            # Find local peak within the next ~120ms to rank strongest clean hits
            look_end = min(len(rms), i + 10)
            loc_peak = max(rms[i:look_end])
            candidates.append((loc_peak, i))
            last_idx = i

    # Pick strongest well-spaced hits, then keep chronological order
    candidates.sort(key=lambda pair: pair[0], reverse=True)
    chosen = sorted(idx for _, idx in candidates[:max_count])
    return [max(0.0, (idx * win_ms / 1000.0) - 0.015) for idx in chosen]


def encode_mp3(
    src: Path,
    dst: Path,
    *,
    start: float | None = None,
    duration: float | None = None,
    af: str = "",
    channels: int = 1,
    bitrate: str = "96k",
    sr: int = 44100,
) -> None:
    cmd = ["ffmpeg", "-y"]
    if start is not None:
        cmd += ["-ss", f"{start:.3f}"]
    cmd += ["-i", str(src)]
    if duration is not None:
        cmd += ["-t", f"{duration:.3f}"]
    filters = [f for f in [af] if f]
    if filters:
        cmd += ["-af", ",".join(filters)]
    cmd += [
        "-ac", str(channels),
        "-ar", str(sr),
        "-codec:a", "libmp3lame",
        "-b:a", bitrate,
        str(dst),
    ]
    run(cmd)


def process_sliced_hits(
    src: Path,
    prefix: str,
    *,
    hit_dur: float,
    min_gap_s: float = 0.35,
    threshold_ratio: float = 0.25,
    max_count: int = 3,
    extra_af: str = "",
) -> list[str]:
    if not src.exists():
        print(f"SKIP (missing): {src.name}")
        return []
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tf:
        tmp_wav = Path(tf.name)
    try:
        samples, sr = decode_mono_pcm(src, tmp_wav)
        onsets = find_onsets(
            samples, sr,
            min_gap_s=min_gap_s,
            threshold_ratio=threshold_ratio,
            max_count=max_count,
        )
    finally:
        if tmp_wav.exists():
            tmp_wav.unlink()

    if not onsets:
        onsets = [0.0]

    written: list[str] = []
    for idx, t in enumerate(onsets, start=1):
        out_name = f"{prefix}_{idx}.mp3"
        out_path = OUT_DIR / out_name
        fade_out_start = max(0.05, hit_dur - 0.05)
        af_parts = [
            f"afade=t=in:st=0:d=0.008",
            f"afade=t=out:st={fade_out_start:.3f}:d=0.05",
            "loudnorm=I=-16:TP=-1.5:LRA=11",
        ]
        if extra_af:
            af_parts.insert(0, extra_af)
        encode_mp3(
            src, out_path,
            start=t, duration=hit_dur,
            af=",".join(af_parts),
            channels=1, bitrate="96k",
        )
        written.append(out_name)
    return written


def process_single(
    src: Path,
    out_name: str,
    *,
    start: float | None = None,
    duration: float | None = None,
    trim_silence: bool = True,
    fade_out: float | None = None,
    target_lufs: float = -16.0,
    channels: int = 1,
    bitrate: str = "96k",
    extra_af: str = "",
) -> bool:
    if not src.exists():
        print(f"SKIP (missing): {src.name}")
        return False
    af_parts: list[str] = []
    if trim_silence:
        af_parts.append(
            "silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.01"
        )
    if extra_af:
        af_parts.append(extra_af)
    if fade_out is not None and duration is not None:
        st = max(0.02, duration - fade_out)
        af_parts.append(f"afade=t=out:st={st:.3f}:d={fade_out:.3f}")
    af_parts.append(f"loudnorm=I={target_lufs:.1f}:TP=-1.5:LRA=11")
    encode_mp3(
        src, OUT_DIR / out_name,
        start=start, duration=duration,
        af=",".join(af_parts),
        channels=channels, bitrate=bitrate,
    )
    return True


def build_silenced_pistol(shot_src: Path, click_src: Path, out_name: str) -> bool:
    """Layer a tightened low-passed real 9mm transient + mechanical action click."""
    if not shot_src.exists() or not click_src.exists():
        return False
    out_path = OUT_DIR / out_name
    filter_complex = (
        "[0:a]atrim=0:0.24,asetpts=PTS-STARTPTS,"
        "highpass=f=140,lowpass=f=2400,"
        "aecho=0.6:0.25:22:0.15,"
        "afade=t=out:st=0.07:d=0.16,volume=1.15[thwip];"
        "[1:a]atrim=0:0.14,asetpts=PTS-STARTPTS,"
        "highpass=f=900,lowpass=f=6500,"
        "afade=t=out:st=0.05:d=0.09,volume=0.8[bolt];"
        "[thwip][bolt]amix=inputs=2:duration=longest:normalize=0,"
        "loudnorm=I=-15:TP=-1.5:LRA=11[out]"
    )
    run([
        "ffmpeg", "-y",
        "-i", str(shot_src),
        "-i", str(click_src),
        "-filter_complex", filter_complex,
        "-map", "[out]",
        "-ac", "1", "-ar", "44100",
        "-codec:a", "libmp3lame", "-b:a", "96k",
        str(out_path),
    ])
    return True


def main() -> None:
    if len(sys.argv) < 2:
        print("Usage: python3 scripts/process_sfx.py <raw_sfx_dir>")
        sys.exit(1)
    src_dir = Path(sys.argv[1]).expanduser().resolve()
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    # Clear old generated mp3s so manifest stays clean
    for old in OUT_DIR.glob("*.mp3"):
        old.unlink()

    print(f"Processing SFX from {src_dir} -> {OUT_DIR}")

    # Core gunshots (real recordings)
    process_single(
        src_dir / "427592__michorvath__9mm-pistol-shot.wav",
        "guard_shot_1.mp3", duration=0.95, fade_out=0.22, target_lufs=-14.0,
    )
    process_single(
        src_dir / "699790__smillandwelson__p38-shot-7.ogg",
        "guard_shot_2.mp3", duration=0.95, fade_out=0.22, target_lufs=-14.0,
    )
    process_single(
        src_dir / "universfield-gunshot-352466.mp3",
        "guard_shot_3.mp3", duration=0.90, fade_out=0.20, target_lufs=-14.0,
    )
    build_silenced_pistol(
        src_dir / "427592__michorvath__9mm-pistol-shot.wav",
        src_dir / "154934__klawykogut__empty-gun-shot.wav",
        "silenced_pistol_1.mp3",
    )
    build_silenced_pistol(
        src_dir / "699790__smillandwelson__p38-shot-7.ogg",
        src_dir / "154934__klawykogut__empty-gun-shot.wav",
        "silenced_pistol_2.mp3",
    )
    process_single(
        src_dir / "154934__klawykogut__empty-gun-shot.wav",
        "dry_fire.mp3", duration=0.28, target_lufs=-16.0,
    )

    # Impacts & brass
    process_single(
        src_dir / "150838__toxicwafflezz__bullet_impact_2.wav",
        "bullet_impact.mp3", duration=0.55, fade_out=0.12, target_lufs=-15.0,
    )
    process_single(
        src_dir / "90784__kmoon__bullet_flyby_4.wav",
        "bullet_flyby.mp3", duration=0.15, trim_silence=False, target_lufs=-17.0,
    )
    process_sliced_hits(
        src_dir / "41607__noisecollector__shell.wav",
        "brass_clink", hit_dur=0.28, min_gap_s=0.6, threshold_ratio=0.22, max_count=3,
        extra_af="highpass=f=600",
    )

    # Footsteps (sliced crisp single hits)
    process_sliced_hits(
        src_dir / "777606__yannsauvin__footsteps-boots-run-on-asphalt.wav",
        "footstep_asphalt", hit_dur=0.24, min_gap_s=0.26, threshold_ratio=0.28, max_count=4,
    )
    process_sliced_hits(
        src_dir / "31368__freqman__footsteps-concrete-od-b.wav",
        "footstep_concrete", hit_dur=0.24, min_gap_s=0.32, threshold_ratio=0.28, max_count=4,
    )
    process_sliced_hits(
        src_dir / "95733__makemebad__footsteps.aiff",
        "footstep_metal", hit_dur=0.22, min_gap_s=0.30, threshold_ratio=0.24, max_count=4,
        extra_af="highpass=f=110,equalizer=f=280:t=q:w=1.8:g=4.5,lowpass=f=3200",
    )
    process_sliced_hits(
        src_dir / "421022__inspectorj__running-snow-a.wav",
        "footstep_snow", hit_dur=0.26, min_gap_s=0.28, threshold_ratio=0.28, max_count=3,
    )

    # Bodies, melee, locker, cloth
    process_single(
        src_dir / "160742__cosmicembers__body-fall-5.wav",
        "body_fall.mp3", duration=0.80, fade_out=0.15, target_lufs=-15.0,
    )
    process_single(
        src_dir / "264062__paul368__melee-weapon-hit-with-male-moan-body-fall.wav",
        "takedown.mp3", duration=0.95, fade_out=0.20, target_lufs=-15.0,
    )
    process_single(
        src_dir / "44406__bennychico11__bodydrag1.aiff",
        "body_drag_1.mp3", start=1.5, duration=0.75, trim_silence=False, fade_out=0.18, target_lufs=-17.0,
        extra_af="afade=t=in:st=0:d=0.05",
    )
    process_single(
        src_dir / "44406__bennychico11__bodydrag1.aiff",
        "body_drag_2.mp3", start=5.0, duration=0.75, trim_silence=False, fade_out=0.18, target_lufs=-17.0,
        extra_af="afade=t=in:st=0:d=0.05",
    )
    process_single(
        src_dir / "317334__peacewaves__metal_locker.wav",
        "hide_locker.mp3", duration=1.15, fade_out=0.22, target_lufs=-15.0,
    )
    process_single(
        src_dir / "495468__toiledejouy84__clothing-rustling1.mp3",
        "cloth_rustle.mp3", duration=0.55, fade_out=0.12, target_lufs=-18.0,
    )

    # Gadgets & Alarm & Rain
    process_single(
        src_dir / "dragon-studio-bullet-metal-impact-653001.mp3",
        "bullet_impact_metal.mp3", duration=0.75, fade_out=0.18, target_lufs=-15.0,
    )
    process_single(
        src_dir / "dev_guy-bullet-gunshot-impact-390253.mp3",
        "bullet_impact_2.mp3", duration=0.65, fade_out=0.15, target_lufs=-15.0,
    )
    process_single(
        src_dir / "universfield-body-hit-ground-250958.mp3",
        "body_fall_2.mp3", duration=0.85, fade_out=0.18, target_lufs=-15.0,
    )
    process_single(
        src_dir / "freesound_community-paper-bag-crunching-38637.mp3",
        "bag_crinkle.mp3", start=0.5, duration=3.2, trim_silence=False, fade_out=0.25, target_lufs=-16.0,
    )
    process_single(
        src_dir / "lenspulse-80s-crt-tv-static-noise-amp-glitch-sound-effect-597768.mp3",
        "crt_static.mp3", start=0.0, duration=2.6, trim_silence=False, fade_out=0.25, target_lufs=-18.0,
    )
    process_single(
        src_dir / "freesound_community-paper-rustle-81855.mp3",
        "paper_rustle_1.mp3", duration=0.9, fade_out=0.15, target_lufs=-17.0,
    )
    process_single(
        src_dir / "freesound_community-rustling-paper-46380.mp3",
        "paper_rustle_2.mp3", start=0.2, duration=1.0, fade_out=0.15, target_lufs=-17.0,
    )
    process_single(
        src_dir / "freesound_community-old-radio-button-click-97549.mp3",
        "radio_click.mp3", duration=0.35, target_lufs=-15.0,
    )
    process_single(
        src_dir / "zenowaves-radio-static-break-627673.mp3",
        "radio_static.mp3", duration=0.65, fade_out=0.12, target_lufs=-17.0,
    )
    process_single(
        src_dir / "freesound_community-long-distant-foghorn-40915.mp3",
        "foghorn.mp3", duration=6.5, trim_silence=False, fade_out=1.2, target_lufs=-19.0,
        extra_af="afade=t=in:st=0:d=0.6,lowpass=f=600",
    )
    process_single(
        src_dir / "freesound_community-generator-large-01-31429.mp3",
        "generator_hum.mp3", start=2.0, duration=10.0, trim_silence=False, fade_out=0.25, target_lufs=-20.0,
        channels=1, bitrate="64k",
        extra_af="afade=t=in:st=0:d=0.25,lowpass=f=420",
    )
    process_single(
        src_dir / "dragon-studio-heartbeat-sound-372448.mp3",
        "heartbeat.mp3", start=0.0, duration=0.95, trim_silence=True, fade_out=0.12, target_lufs=-16.0,
    )
    process_single(
        src_dir / "315918__bevibeldesign__electric-zap.aiff",
        "emp_zap.mp3", duration=0.55, fade_out=0.14, target_lufs=-15.0,
    )
    process_single(
        src_dir / "52906__vlammenos__police-siren.wav",
        "alarm_siren.mp3", start=2.0, duration=6.0, trim_silence=False, fade_out=0.25, target_lufs=-18.0,
        extra_af="afade=t=in:st=0:d=0.15,lowpass=f=3200",
    )
    process_single(
        src_dir / "671409__victormaa__forest-heavy-rain-loop.wav",
        "rain_loop.mp3", start=0.0, duration=14.0, trim_silence=False, fade_out=0.15, target_lufs=-20.0,
        channels=1, bitrate="64k",
        extra_af="afade=t=in:st=0:d=0.15",
    )

    # Saltgate Annex (M3): compact propane breach explosion + distant firing range loop
    process_single(
        src_dir / "182429__qubodup__explosion.flac",
        "explosion_small.mp3", duration=1.15, fade_out=0.28, target_lufs=-13.5,
        extra_af="lowpass=f=4800",
    )
    shot_a = src_dir / "427592__michorvath__9mm-pistol-shot.wav"
    shot_b = src_dir / "699790__smillandwelson__p38-shot-7.ogg"
    if shot_a.exists() and shot_b.exists():
        fc_range = (
            "[0:a]atrim=0:0.45,asetpts=PTS-STARTPTS,lowpass=f=950,highpass=f=120,volume=0.55[s1];"
            "[1:a]atrim=0:0.45,asetpts=PTS-STARTPTS,lowpass=f=880,highpass=f=120,volume=0.50[s2];"
            "[0:a]atrim=0:0.45,asetpts=PTS-STARTPTS,lowpass=f=920,highpass=f=120,volume=0.48[s3];"
            "[1:a]atrim=0:0.45,asetpts=PTS-STARTPTS,lowpass=f=860,highpass=f=120,volume=0.52[s4];"
            "[s1]adelay=400|400[d1];"
            "[s2]adelay=1100|1100[d2];"
            "[s3]adelay=1650|1650[d3];"
            "[s4]adelay=3200|3200[d4];"
            "[d1][d2][d3][d4]amix=inputs=4:duration=longest:normalize=0,"
            "apad=pad_dur=1.4,atrim=0:5.0,"
            "loudnorm=I=-22:TP=-2:LRA=11[out]"
        )
        run([
            "ffmpeg", "-y",
            "-i", str(shot_a),
            "-i", str(shot_b),
            "-filter_complex", fc_range,
            "-map", "[out]",
            "-ac", "1", "-ar", "44100",
            "-codec:a", "libmp3lame", "-b:a", "64k",
            str(OUT_DIR / "firing_range_loop.mp3"),
        ])
    else:
        print("SKIP (missing): firing_range_loop.mp3 sources")

    files = sorted(OUT_DIR.glob("*.mp3"))
    total_kb = sum(f.stat().st_size for f in files) / 1024
    print(f"\nGenerated {len(files)} files ({total_kb:.1f} KB total):")
    for f in files:
        print(f"  {f.name:28s} {f.stat().st_size/1024:6.1f} KB")


if __name__ == "__main__":
    main()
