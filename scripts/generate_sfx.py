"""
使用純標準庫合成免版權高品質 UI 音效（44.1kHz, 16-bit WAV）：
- public/sfx/pop.wav    : 卡片與膠囊彈出聲
- public/sfx/whoosh.wav : 章節與大場景切換柔和風聲
- public/sfx/click.wav  : 開關切換清脆點擊聲
- public/sfx/chime.wav  : 重點總結雙音和弦提示音
"""

import math
import os
import random
import struct
import wave

SAMPLE_RATE = 44100


def save_wav(filepath: str, samples: list[float]) -> None:
    os.makedirs(os.path.dirname(filepath), exist_ok=True)
    with wave.open(filepath, "w") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SAMPLE_RATE)
        frames = bytearray()
        for s in samples:
            clamped = max(-0.98, min(0.98, s))
            frames.extend(struct.pack("<h", int(clamped * 32767)))
        wf.writeframes(frames)


def gen_pop() -> list[float]:
    duration = 0.09
    n = int(SAMPLE_RATE * duration)
    out = []
    phase = 0.0
    for i in range(n):
        t = i / duration / SAMPLE_RATE
        # 頻率快速上揚營造清脆氣泡彈出感
        freq = 240 + 460 * (t ** 0.7)
        phase += 2 * math.pi * freq / SAMPLE_RATE
        env = math.sin(math.pi * min(1.0, t * 4.0)) * math.exp(-t * 5.2)
        out.append(math.sin(phase) * env * 0.42)
    return out


def gen_click() -> list[float]:
    duration = 0.045
    n = int(SAMPLE_RATE * duration)
    out = []
    for i in range(n):
        t = i / n
        env = math.exp(-t * 14.0)
        val = (
            math.sin(2 * math.pi * 1350 * (i / SAMPLE_RATE)) * 0.65
            + math.sin(2 * math.pi * 2700 * (i / SAMPLE_RATE)) * 0.35
        )
        out.append(val * env * 0.38)
    return out


def gen_whoosh() -> list[float]:
    duration = 0.28
    n = int(SAMPLE_RATE * duration)
    rng = random.Random(42)
    raw = [rng.uniform(-1.0, 1.0) for _ in range(n)]
    # 簡易低通濾波器掃頻模擬空氣滑過聲
    out = []
    prev = 0.0
    for i in range(n):
        t = i / n
        env = math.sin(math.pi * t) ** 1.8
        alpha = 0.04 + 0.22 * math.sin(math.pi * t)
        prev = prev + alpha * (raw[i] - prev)
        tone = math.sin(2 * math.pi * (140 + 180 * t) * (i / SAMPLE_RATE)) * 0.18
        out.append((prev * 0.85 + tone) * env * 0.36)
    return out


def gen_chime() -> list[float]:
    duration = 0.55
    n = int(SAMPLE_RATE * duration)
    out = []
    for i in range(n):
        sec = i / SAMPLE_RATE
        # 溫暖的五度雙音提示（C5 + G5）
        env1 = math.exp(-sec * 6.0)
        env2 = math.exp(-max(0.0, sec - 0.07) * 5.2) if sec >= 0.07 else 0.0
        c5 = math.sin(2 * math.pi * 523.25 * sec) * env1
        g5 = math.sin(2 * math.pi * 783.99 * (sec - 0.07)) * env2
        out.append((c5 * 0.45 + g5 * 0.55) * 0.32)
    return out


def main() -> None:
    base_dir = os.path.join(os.path.dirname(os.path.dirname(__file__)), "public", "sfx")
    save_wav(os.path.join(base_dir, "pop.wav"), gen_pop())
    save_wav(os.path.join(base_dir, "click.wav"), gen_click())
    save_wav(os.path.join(base_dir, "whoosh.wav"), gen_whoosh())
    save_wav(os.path.join(base_dir, "chime.wav"), gen_chime())
    print(f"已生成 4 組 UI 音效至: {base_dir}")


if __name__ == "__main__":
    main()
