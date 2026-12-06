"""
程式化合成 8 首無版權、首尾無縫循環（16 秒）之多風格背景音樂（WAV 44.1kHz）：
1. tech-ambient.wav      — 柔和科技氛圍（溫暖和弦墊音）
2. upbeat-pulse.wav      — 輕快節奏脈動（明快分解和弦與輕低音）
3. lofi-chill.wav        — Lo-Fi 輕鬆微醺（電鋼琴七和弦＋微弱黑膠暖感）
4. corporate-clean.wav   — 企業簡報穩重（明亮大調弦樂與鋼琴分解）
5. cinematic-tension.wav — 電影懸疑張力（低沉 Sub-Bass 脈衝與小調氛圍）
6. synthwave-drive.wav   — 極客合成器（復古未來感 Arpeggio ＋ 四拍底鼓）
7. minimal-piano.wav     — 極簡專注鋼琴（純淨單音鋼琴小品＋柔和延音）
8. arcade-chiptune.wav   — 輕快 8-bit 晶片（活潑遊戲感方波／三角波旋律）
"""

import math
import os
import struct
import wave

SAMPLE_RATE = 44100
DURATION_SEC = 16.0
NUM_SAMPLES = int(SAMPLE_RATE * DURATION_SEC)


def _pseudo_noise(idx: int) -> float:
    """決定論偽隨機雜訊 (-1 ~ 1)，用於 Lo-Fi 黑膠質感或輕微打擊音"""
    x = math.sin(idx * 12.9898 + 78.233) * 43758.5453
    return (x - math.floor(x)) * 2.0 - 1.0


def _apply_loop_crossfade(samples: list[float], fade_sec: float = 0.03) -> list[float]:
    fade_len = min(NUM_SAMPLES // 4, int(SAMPLE_RATE * fade_sec))
    for k in range(fade_len):
        w = k / fade_len
        samples[k] *= w
        samples[NUM_SAMPLES - 1 - k] *= w
    return samples


def write_wav(path: str, samples: list[float]) -> None:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    peak = max((abs(s) for s in samples), default=1.0) or 1.0
    scale = 0.70 / peak
    with wave.open(path, "w") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SAMPLE_RATE)
        buf = bytearray()
        for s in samples:
            val = max(-32767, min(32767, int(s * scale * 32767)))
            buf.extend(struct.pack("<h", val))
        wf.writeframes(bytes(buf))


def build_tech_ambient() -> list[float]:
    chords = [
        (261.63, 329.63, 392.00, 493.88),
        (220.00, 261.63, 329.63, 392.00),
        (174.61, 220.00, 261.63, 329.63),
        (196.00, 246.94, 293.66, 392.00),
        (293.66, 349.23, 440.00, 523.25),
        (246.94, 293.66, 392.00, 493.88),
        (220.00, 261.63, 329.63, 440.00),
        (196.00, 246.94, 349.23, 392.00),
    ]
    samples = [0.0] * NUM_SAMPLES
    for i in range(NUM_SAMPLES):
        t = i / SAMPLE_RATE
        c_idx = int(t // 2.0) % len(chords)
        local_t = t % 2.0
        env = math.sin(math.pi * (local_t / 2.0)) ** 0.65
        val = 0.0
        for freq in chords[c_idx]:
            val += math.sin(2.0 * math.pi * freq * t) * 0.24
            val += math.sin(2.0 * math.pi * (freq * 0.5) * t) * 0.12
        shimmer = 0.06 * math.sin(2.0 * math.pi * 523.25 * t) * (0.5 + 0.5 * math.sin(2.0 * math.pi * 0.25 * t))
        samples[i] = val * env + shimmer
    return _apply_loop_crossfade(samples)


def build_upbeat_pulse() -> list[float]:
    arp_notes = [
        261.63, 329.63, 392.00, 523.25, 440.00, 392.00, 329.63, 293.66,
        293.66, 349.23, 440.00, 587.33, 523.25, 440.00, 392.00, 329.63,
    ]
    step_dur = 0.25
    samples = [0.0] * NUM_SAMPLES
    for i in range(NUM_SAMPLES):
        t = i / SAMPLE_RATE
        step_idx = int(t / step_dur)
        step_t = t % step_dur
        note_freq = arp_notes[step_idx % len(arp_notes)]
        pluck_env = math.exp(-step_t * 9.5) * min(1.0, step_t / 0.008)
        melody = (
            math.sin(2.0 * math.pi * note_freq * step_t) * 0.55
            + math.sin(2.0 * math.pi * note_freq * 2.0 * step_t) * 0.15
        ) * pluck_env
        beat_t = t % 0.5
        bass_env = math.exp(-beat_t * 10.0) * min(1.0, beat_t / 0.005)
        bass_freq = 110.0 if (int(t // 4.0) % 2 == 0) else 130.81
        bass = math.sin(2.0 * math.pi * bass_freq * beat_t) * 0.35 * bass_env
        pad = math.sin(2.0 * math.pi * 130.81 * t) * 0.12 + math.sin(2.0 * math.pi * 196.00 * t) * 0.09
        samples[i] = melody + bass + pad
    return _apply_loop_crossfade(samples)


def build_lofi_chill() -> list[float]:
    """Lo-Fi 輕鬆微醺：電鋼琴 Rhodes 七和弦＋微弱黑膠沙沙聲＋緩慢晃動音高"""
    chords = [
        (220.00, 261.63, 329.63, 392.00),  # Am7
        (174.61, 220.00, 261.63, 329.63),  # Fmaj7
        (261.63, 329.63, 392.00, 493.88),  # Cmaj7
        (196.00, 246.94, 293.66, 349.23),  # G7
    ]
    samples = [0.0] * NUM_SAMPLES
    for i in range(NUM_SAMPLES):
        t = i / SAMPLE_RATE
        bar_t = t % 4.0
        c_idx = int(t // 4.0) % len(chords)
        # 柔和電鋼琴起音衰減
        env = math.exp(-bar_t * 0.85) * min(1.0, bar_t / 0.04)
        # 模擬黑膠微弱音高飄移 (wow & flutter)
        wobble = 1.0 + 0.0025 * math.sin(2.0 * math.pi * 0.5 * t)
        val = 0.0
        for f in chords[c_idx]:
            val += math.sin(2.0 * math.pi * f * wobble * t) * 0.25
            val += math.sin(2.0 * math.pi * f * 2.0 * wobble * t) * 0.05 * math.exp(-bar_t * 2.5)
        # 輕柔 Lo-Fi 拍點（每 1 秒一次柔和 kick，每 2 秒柔和刷鈸）
        kick_t = t % 1.0
        kick = math.sin(2.0 * math.pi * (65.0 * math.exp(-kick_t * 14.0) + 42.0) * kick_t) * math.exp(-kick_t * 12.0) * 0.28
        vinyl = _pseudo_noise(i) * 0.012
        samples[i] = val * env + kick + vinyl
    return _apply_loop_crossfade(samples)


def build_corporate_clean() -> list[float]:
    """企業簡報穩重：明亮大調分解琶音與溫暖長音"""
    prog = [
        (261.63, 329.63, 392.00, 523.25),  # C
        (196.00, 293.66, 392.00, 493.88),  # G
        (220.00, 329.63, 440.00, 523.25),  # Am
        (174.61, 261.63, 349.23, 440.00),  # F
    ]
    samples = [0.0] * NUM_SAMPLES
    for i in range(NUM_SAMPLES):
        t = i / SAMPLE_RATE
        c_idx = int(t // 4.0) % len(prog)
        chord = prog[c_idx]
        step_t = t % 0.5
        note_idx = int(t / 0.5) % 4
        freq = chord[note_idx]
        pluck = math.exp(-step_t * 4.5) * min(1.0, step_t / 0.012)
        bell = (math.sin(2.0 * math.pi * freq * step_t) * 0.6 + math.sin(2.0 * math.pi * freq * 2.0 * step_t) * 0.14) * pluck
        pad = sum(math.sin(2.0 * math.pi * (f * 0.5) * t) for f in chord[:3]) * 0.09
        samples[i] = bell + pad
    return _apply_loop_crossfade(samples)


def build_cinematic_tension() -> list[float]:
    """電影懸疑張力：深沉 Sub-Bass 脈衝＋小調懸疑長音"""
    samples = [0.0] * NUM_SAMPLES
    roots = [73.42, 65.41, 58.27, 65.41]  # D2 -> C2 -> Bb1 -> C2
    for i in range(NUM_SAMPLES):
        t = i / SAMPLE_RATE
        r_idx = int(t // 4.0) % len(roots)
        root = roots[r_idx]
        # 每 0.5 秒沉穩心跳脈衝
        pulse_t = t % 0.5
        pulse_env = math.exp(-pulse_t * 6.5) * min(1.0, pulse_t / 0.015)
        sub = math.sin(2.0 * math.pi * root * t) * (0.45 + 0.4 * pulse_env)
        # 小三度與增四度張力長音
        pad_env = 0.5 + 0.5 * math.sin(2.0 * math.pi * 0.25 * t)
        pad = (
            math.sin(2.0 * math.pi * (root * 4.0) * t) * 0.14
            + math.sin(2.0 * math.pi * (root * 4.0 * 1.1892) * t) * 0.12  # 小三度
            + math.sin(2.0 * math.pi * (root * 6.0) * t) * 0.08
        ) * pad_env
        samples[i] = sub + pad
    return _apply_loop_crossfade(samples)


def build_synthwave_drive() -> list[float]:
    """極客合成器：80s 復古濾波鋸齒波感覺 Arpeggio + 穩定四拍節奏"""
    notes = [220.00, 261.63, 329.63, 440.00, 392.00, 329.63, 293.66, 329.63]
    step_dur = 0.2
    samples = [0.0] * NUM_SAMPLES
    for i in range(NUM_SAMPLES):
        t = i / SAMPLE_RATE
        step_t = t % step_dur
        n_idx = int(t / step_dur) % len(notes)
        f = notes[n_idx]
        env = math.exp(-step_t * 8.0) * min(1.0, step_t / 0.006)
        # 柔和類鋸齒諧波（只取前 3 個諧波避免刺耳）
        synth = (
            math.sin(2.0 * math.pi * f * t) * 0.55
            + math.sin(2.0 * math.pi * (f * 2.0) * t) * 0.22
            + math.sin(2.0 * math.pi * (f * 3.0) * t) * 0.10
        ) * env * 0.6
        # 四拍低音底鼓
        kick_t = t % 0.5
        kick = math.sin(2.0 * math.pi * (120.0 * math.exp(-kick_t * 22.0) + 48.0) * kick_t) * math.exp(-kick_t * 14.0) * 0.42
        samples[i] = synth + kick
    return _apply_loop_crossfade(samples)


def build_minimal_piano() -> list[float]:
    """極簡專注鋼琴：乾淨留白單音旋律與溫暖共鳴"""
    melody = [
        (0.0, 523.25), (1.0, 493.88), (2.0, 440.00), (3.0, 392.00),
        (4.0, 349.23), (5.0, 392.00), (6.0, 440.00), (7.0, 523.25),
        (8.0, 587.33), (9.0, 523.25), (10.0, 493.88), (11.0, 440.00),
        (12.0, 392.00), (13.0, 440.00), (14.0, 392.00), (15.0, 329.63),
    ]
    samples = [0.0] * NUM_SAMPLES
    for start_sec, freq in melody:
        start_idx = int(start_sec * SAMPLE_RATE)
        note_len = int(2.2 * SAMPLE_RATE)
        for k in range(note_len):
            pos = (start_idx + k) % NUM_SAMPLES
            nt = k / SAMPLE_RATE
            env = math.exp(-nt * 2.4) * min(1.0, nt / 0.01)
            tone = (
                math.sin(2.0 * math.pi * freq * nt) * 0.65
                + math.sin(2.0 * math.pi * (freq * 2.0) * nt) * 0.18 * math.exp(-nt * 4.0)
                + math.sin(2.0 * math.pi * (freq * 0.5) * nt) * 0.25
            ) * env
            samples[pos] += tone
    return _apply_loop_crossfade(samples)


def build_arcade_chiptune() -> list[float]:
    """輕快 8-bit 晶片：活潑方波感主旋律＋三角波低音線"""
    lead_notes = [
        523.25, 659.25, 783.99, 659.25, 880.00, 783.99, 659.25, 587.33,
        523.25, 587.33, 659.25, 783.99, 659.25, 587.33, 523.25, 392.00,
    ]
    step_dur = 0.25
    samples = [0.0] * NUM_SAMPLES
    for i in range(NUM_SAMPLES):
        t = i / SAMPLE_RATE
        step_t = t % step_dur
        idx = int(t / step_dur) % len(lead_notes)
        f = lead_notes[idx]
        env = math.exp(-step_t * 6.5) * min(1.0, step_t / 0.005)
        # 柔和方波近似（奇次諧波）
        sq = (
            math.sin(2.0 * math.pi * f * step_t) * 0.65
            + math.sin(2.0 * math.pi * f * 3.0 * step_t) * 0.18
            + math.sin(2.0 * math.pi * f * 5.0 * step_t) * 0.06
        ) * env * 0.45
        # 三角波感低音
        bf = 130.81 if (int(t // 2.0) % 2 == 0) else 196.00
        bass = math.sin(2.0 * math.pi * bf * t) * 0.28
        samples[i] = sq + bass
    return _apply_loop_crossfade(samples)


if __name__ == "__main__":
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    out_dir = os.path.join(root, "public", "bgm")
    tracks = {
        "tech-ambient.wav": build_tech_ambient,
        "upbeat-pulse.wav": build_upbeat_pulse,
        "lofi-chill.wav": build_lofi_chill,
        "corporate-clean.wav": build_corporate_clean,
        "cinematic-tension.wav": build_cinematic_tension,
        "synthwave-drive.wav": build_synthwave_drive,
        "minimal-piano.wav": build_minimal_piano,
        "arcade-chiptune.wav": build_arcade_chiptune,
    }
    for fname, builder in tracks.items():
        write_wav(os.path.join(out_dir, fname), builder())
        print(f"Generated {fname}")
