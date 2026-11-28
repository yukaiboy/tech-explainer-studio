"""
「聲音先行（Audio-First）」配音與精準影格時間軸建置腳本：
1. 讀取劇本設定檔（預設 src/episodes/demo-agent-script.json）
2. 若 public/audio/<episodeId>/custom_<beatId>.mp3 存在則優先使用真人錄音；
   否則呼叫免費免金鑰的 Microsoft Edge TTS 生成台灣繁中自然語音 MP3
3. 使用 mutagen 讀取每個音檔的精確毫秒長度，自動計算 Remotion 影格（Frames）
4. 將每個段落的台詞依字數比例切分為舒適易讀的動態字幕時間軸
5. 同時輸出：
   - src/episodes/<episodeId>-timeline.json（供 Remotion 直接載入渲染）
   - out/<episodeId>.srt（標準字幕檔，方便匯入剪映 / Premiere Pro 精修）
   - 自動同步 src/episodes/registry.ts（供 Root.tsx 與製片工作台自動掛載）
"""

import argparse
import asyncio
import json
import math
import os
import re
import shutil
from typing import Any

import edge_tts
from mutagen import File as MutagenFile


def to_composition_id(episode_id: str) -> str:
    if episode_id == "demo-agent":
        return "DemoEpisode"
    if episode_id == "slides-rescue":
        return "SlidesRescueEpisode"
    parts = [p for p in re.split(r"[^a-zA-Z0-9]+", episode_id) if p]
    pascal = "".join(p[0].upper() + p[1:] for p in parts) or "Custom"
    return pascal if pascal.endswith("Episode") else f"{pascal}Episode"


def to_identifier(episode_id: str, index: int) -> str:
    parts = [p for p in re.split(r"[^a-zA-Z0-9]+", episode_id) if p]
    if not parts:
        return f"ep{index}TimelineJson"
    camel = parts[0] + "".join(p[0].upper() + p[1:] for p in parts[1:])
    camel = re.sub(r"^[^a-zA-Z_]+", "", camel)
    return f"{camel or f'ep{index}'}TimelineJson"


def sync_episode_registry(project_root: str) -> None:
    episodes_dir = os.path.join(project_root, "src", "episodes")
    if not os.path.isdir(episodes_dir):
        return
    files = sorted(
        f for f in os.listdir(episodes_dir) if f.endswith("-timeline.json")
    )
    imports = ["import { CompiledEpisodeTimeline } from '../types/episode';"]
    items = []
    for idx, fname in enumerate(files):
        ep_id = fname[: -len("-timeline.json")]
        var_name = to_identifier(ep_id, idx)
        comp_id = to_composition_id(ep_id)
        imports.append(f"import {var_name} from './{fname}';")
        items.append(
            f"""  {{
    episodeId: '{ep_id}',
    compositionId: '{comp_id}',
    timeline: {var_name} as CompiledEpisodeTimeline,
  }},"""
        )

    registry_content = (
        "// 此檔案由 scripts/sync_registry.mjs 與 scripts/build_audio.py 自動維護，請勿手動硬編碼\n"
        + "\n".join(imports)
        + "\n\nexport interface RegisteredEpisode {\n"
        + "  episodeId: string;\n"
        + "  compositionId: string;\n"
        + "  timeline: CompiledEpisodeTimeline;\n"
        + "}\n\nexport const EPISODE_REGISTRY: RegisteredEpisode[] = [\n"
        + "\n".join(items)
        + "\n];\n"
    )
    registry_path = os.path.join(episodes_dir, "registry.ts")
    with open(registry_path, "w", encoding="utf-8") as f:
        f.write(registry_content)


def format_srt_time(seconds: float) -> str:
    ms = int(round(seconds * 1000))
    hrs = ms // 3_600_000
    ms %= 3_600_000
    mins = ms // 60_000
    ms %= 60_000
    secs = ms // 1000
    ms %= 1000
    return f"{hrs:02d}:{mins:02d}:{secs:02d},{ms:03d}"


async def synthesize_beat(text: str, voice: str, rate: str, out_mp3: str) -> None:
    tmp_mp3 = f"{out_mp3}.tmp"
    last_err: Exception | None = None
    candidate_voices = [voice]
    if voice != "zh-TW-HsiaoChenNeural":
        candidate_voices.append("zh-TW-HsiaoChenNeural")

    for active_voice in candidate_voices:
        for attempt in range(1, 3):
            try:
                communicate = edge_tts.Communicate(
                    text=text, voice=active_voice, rate=rate
                )
                await communicate.save(tmp_mp3)
                if os.path.exists(tmp_mp3) and os.path.getsize(tmp_mp3) > 512:
                    os.replace(tmp_mp3, out_mp3)
                    return
            except Exception as exc:
                last_err = exc
                if os.path.exists(tmp_mp3):
                    os.remove(tmp_mp3)
                await asyncio.sleep(0.5 * attempt)
    raise RuntimeError(f"語音合成失敗 ({out_mp3}): {last_err}")


async def build_episode(
    script_path: str,
    force_regen: bool = False,
    only_beats: set[str] | None = None,
) -> None:
    project_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    with open(script_path, "r", encoding="utf-8") as f:
        script: dict[str, Any] = json.load(f)

    episode_id: str = script["episodeId"]
    fps: int = int(script.get("fps", 30))
    voice: str = script.get("voice", "zh-TW-HsiaoChenNeural")
    rate: str = script.get("rate", "+10%")
    beats: list[dict[str, Any]] = script["beats"]

    audio_dir = os.path.join(project_root, "public", "audio", episode_id)
    os.makedirs(audio_dir, exist_ok=True)

    # 讀取前次台詞雜湊快取，若某個 beat 的台詞、語音或語速改變則自動重新合成
    meta_cache_path = os.path.join(audio_dir, "_tts_meta.json")
    tts_meta: dict[str, str] = {}
    if os.path.exists(meta_cache_path):
        try:
            with open(meta_cache_path, "r", encoding="utf-8") as mf:
                tts_meta = json.load(mf)
        except Exception:
            tts_meta = {}

    # 依序合成語音（避免並發過高遭 Edge TTS 限流，並確保無損壞空檔）
    custom_ext_map: dict[str, str] = {}
    for beat in beats:
        beat_id = beat["id"]
        custom_mp3 = os.path.join(audio_dir, f"custom_{beat_id}.mp3")
        custom_wav = os.path.join(audio_dir, f"custom_{beat_id}.wav")
        target_mp3 = os.path.join(audio_dir, f"{beat_id}.mp3")
        sig = f"{voice}|{rate}|{beat['narration'].strip()}"

        if os.path.exists(custom_wav) and os.path.getsize(custom_wav) > 512:
            custom_ext_map[beat_id] = f"custom_{beat_id}.wav"
            print(f"[{beat_id}] 使用自備錄音檔: custom_{beat_id}.wav")
        elif os.path.exists(custom_mp3) and os.path.getsize(custom_mp3) > 512:
            shutil.copyfile(custom_mp3, target_mp3)
            print(f"[{beat_id}] 使用自備錄音檔: custom_{beat_id}.mp3")
        else:
            force_this = force_regen or (only_beats is not None and beat_id in only_beats)
            sig_changed = (beat_id in tts_meta and tts_meta[beat_id] != sig)
            missing_mp3 = (not os.path.exists(target_mp3) or os.path.getsize(target_mp3) <= 512)

            if force_this or sig_changed or missing_mp3:
                print(f"[{beat_id}] 正在透過 Edge TTS ({voice}) 合成語音...")
                await synthesize_beat(beat["narration"], voice, rate, target_mp3)
                tts_meta[beat_id] = sig
            elif beat_id not in tts_meta:
                tts_meta[beat_id] = sig

    with open(meta_cache_path, "w", encoding="utf-8") as mf:
        json.dump(tts_meta, mf, ensure_ascii=False, indent=2)

    # 計算精準影格時間軸與字幕切分
    lead_in_frames = int(round(0.25 * fps))   # 開場留白 0.25 秒
    gap_frames = int(round(0.32 * fps))       # 段落之間自然呼吸停頓 0.32 秒
    tail_frames = int(round(0.65 * fps))      # 片尾留白 0.65 秒

    current_frame = lead_in_frames
    compiled_beats: list[dict[str, Any]] = []
    srt_entries: list[str] = []
    srt_index = 1

    for beat in beats:
        beat_id = beat["id"]
        rel_audio_name = custom_ext_map.get(beat_id, f"{beat_id}.mp3")
        audio_path = os.path.join(audio_dir, rel_audio_name)
        audio_info = MutagenFile(audio_path)
        if audio_info is None or audio_info.info is None:
            raise RuntimeError(f"無法讀取音檔長度: {audio_path}")
        audio_sec = float(audio_info.info.length)
        audio_frames = max(15, int(math.ceil(audio_sec * fps)))
        beat_duration_frames = audio_frames + gap_frames

        # 處理字幕分行（依每行字數比例分配顯示影格，完全貼合語速）
        lines: list[str] = beat.get("subtitleLines") or [beat["narration"]]
        total_chars = sum(max(1, len(line.strip())) for line in lines)

        subtitles = []
        sub_cursor = current_frame
        for idx, line in enumerate(lines):
            weight = max(1, len(line.strip())) / total_chars
            if idx == len(lines) - 1:
                sub_end = current_frame + audio_frames + int(round(0.12 * fps))
            else:
                sub_end = sub_cursor + max(12, int(round(audio_frames * weight)))

            subtitles.append(
                {
                    "id": f"{beat_id}-sub-{idx + 1}",
                    "text": line,
                    "highlights": beat.get("highlights", []),
                    "startFrame": sub_cursor,
                    "endFrame": sub_end,
                }
            )

            # 同步記錄 SRT 字幕條目
            start_sec = sub_cursor / fps
            end_sec = sub_end / fps
            srt_entries.append(
                f"{srt_index}\n{format_srt_time(start_sec)} --> {format_srt_time(end_sec)}\n{line}\n"
            )
            srt_index += 1
            sub_cursor = sub_end

        compiled_beat = {
            **beat,
            "audioFile": f"audio/{episode_id}/{rel_audio_name}",
            "startFrame": current_frame,
            "durationInFrames": beat_duration_frames,
            "audioDurationFrames": audio_frames,
            "subtitles": subtitles,
        }
        compiled_beats.append(compiled_beat)
        current_frame += beat_duration_frames

    total_frames = current_frame + tail_frames
    timeline = {
        "episodeId": episode_id,
        "title": script["title"],
        "fps": fps,
        "totalFrames": total_frames,
        "totalSeconds": round(total_frames / fps, 2),
        "beats": compiled_beats,
    }

    timeline_out = os.path.join(
        project_root, "src", "episodes", f"{episode_id}-timeline.json"
    )
    with open(timeline_out, "w", encoding="utf-8") as f:
        json.dump(timeline, f, ensure_ascii=False, indent=2)

    out_dir = os.path.join(project_root, "out")
    os.makedirs(out_dir, exist_ok=True)
    srt_out = os.path.join(out_dir, f"{episode_id}.srt")
    with open(srt_out, "w", encoding="utf-8") as f:
        f.write("\n".join(srt_entries))

    sync_episode_registry(project_root)

    print(
        f"✅ 時間軸建置完成！共 {len(compiled_beats)} 個分鏡，總長 {timeline['totalSeconds']} 秒 ({total_frames} frames @ {fps}fps)"
    )
    print(f"   Timeline JSON : {timeline_out}")
    print(f"   SRT 字幕檔    : {srt_out}")


def main() -> None:
    parser = argparse.ArgumentParser(description="建置單集 TTS 配音與 Remotion 時間軸")
    parser.add_argument(
        "--script",
        default=os.path.join("src", "episodes", "demo-agent-script.json"),
        help="劇本設定 JSON 路徑",
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="強制重新合成所有語音檔",
    )
    parser.add_argument(
        "--beats",
        default="",
        help="僅強制重新合成指定的 beat ID（以逗號分隔）",
    )
    args = parser.parse_args()
    only_beats = (
        {b.strip() for b in args.beats.split(",") if b.strip()}
        if args.beats
        else None
    )
    asyncio.run(
        build_episode(args.script, force_regen=args.force, only_beats=only_beats)
    )


if __name__ == "__main__":
    main()
