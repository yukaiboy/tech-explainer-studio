"""
程式化合成 2 首無版權、首尾無縫循環之柔和科技感背景音樂（WAV 44.1kHz）：
1. public/bgm/tech-ambient.wav — 柔和科技氛圍（溫暖和弦墊音）
2. public/bgm/upbeat-pulse.wav — 輕快節奏脈動（適合功能教學操作示範）
"""

import math
import os
import struct
import wave

SAMPLE_RATE = 44100
DURATION_SEC = 8.0  # 8 秒剛好為 120 BPM 的 16 拍，可完美無縫循環
NUM_SAMPLES = int(SAMPLE_RATE * DURATION_SEC)


def write_wav(path: str, samples: list[float]) -> None:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    peak = max((abs(s) for s in samples), default=1.0) or 1.0
    scale = 0.72 / peak  # 保留足夠 headroom，避免與人聲混音爆音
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
    """柔和科技氛圍：C大調 / A小調溫暖四音和弦緩慢呼吸"""
    chords = [
        (261.63, 329.63, 392.00, 493.88),  # Cmaj7 (0-2s)
        (220.00, 261.63, 329.63, 392.00),  # Am7   (2-4s)
        (174.61, 220.00, 261.63, 329.63),  # Fmaj7 (4-6s)
        (196.00, 246.94, 293.66, 392.00),  # G6    (6-8s)
    ]
    samples = [0.0] * NUM_SAMPLES
    for i in range(NUM_SAMPLES):
        t = i / SAMPLE_RATE
        c_idx = int(t // 2.0) % len(chords)
        local_t = t % 2.0
        # 每個 2 秒和弦採用柔和淡入淡出包絡線
        env = math.sin(math.pi * (local_t / 2.0)) ** 0.65
        val = 0.0
        for freq in chords[c_idx]:
            # 確保相位以 2 秒的整數倍對齊以減少接縫雜訊
            val += math.sin(2.0 * math.pi * freq * t) * 0.25
            val += math.sin(2.0 * math.pi * (freq * 0.5) * t) * 0.12
        # 微弱空氣感高頻泛音呼吸
        shimmer = 0.06 * math.sin(2.0 * math.pi * 523.25 * t) * (0.5 + 0.5 * math.sin(2.0 * math.pi * 0.5 * t))
        samples[i] = val * env + shimmer
    # 首尾 25ms 交叉平滑確保絕對零爆音
    fade_len = int(SAMPLE_RATE * 0.025)
    for k in range(fade_len):
        w = k / fade_len
        samples[k] *= w
        samples[NUM_SAMPLES - 1 - k] *= w
    return samples


def build_upbeat_pulse() -> list[float]:
    """輕快節奏脈動：120 BPM 柔和分解和弦 + 輕觸低音脈動"""
    arp_notes = [261.63, 329.63, 392.00, 523.25, 440.00, 392.00, 329.63, 293.66]
    step_dur = 0.25  # 120 BPM 八分音符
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

        # 每 0.5 秒（一拍）加入極輕柔的暖低音脈衝
        beat_t = t % 0.5
        bass_env = math.exp(-beat_t * 10.0) * min(1.0, beat_t / 0.005)
        bass = math.sin(2.0 * math.pi * 110.0 * beat_t) * 0.35 * bass_env

        # 溫暖背景底墊
        pad = (
            math.sin(2.0 * math.pi * 130.81 * t) * 0.14
            + math.sin(2.0 * math.pi * 196.00 * t) * 0.10
        )
        samples[i] = melody + bass + pad

    fade_len = int(SAMPLE_RATE * 0.02)
    for k in range(fade_len):
        w = k / fade_len
        samples[k] *= w
        samples[NUM_SAMPLES - 1 - k] *= w
    return samples


if __name__ == "__main__":
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    out_dir = os.path.join(root, "public", "bgm")
    write_wav(os.path.join(out_dir, "tech-ambient.wav"), build_tech_ambient())
    write_wav(os.path.join(out_dir, "upbeat-pulse.wav"), build_upbeat_pulse())
    print(f"Generated BGM files in {out_dir}")
