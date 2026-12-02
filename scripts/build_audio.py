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
import subprocess
import tempfile
import time
from typing import Any

import edge_tts
import httpx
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


def _safe_commit_mp3(tmp_mp3: str, out_mp3: str) -> str:
    """
    將合成好的暫存音檔寫入目標路徑；
    若 Windows 因瀏覽器 <audio> 或靜態伺服器串流鎖住原檔導致 [WinError 5 / 32] 存取被拒，
    自動改寫入新版本檔名（如 beat-01_v123456.mp3），完全避開檔案鎖並同時強制刷新前端音訊快取。
    回傳最終實際採用的檔名（basename）。
    """
    audio_dir = os.path.dirname(out_mp3)
    base_name = os.path.basename(out_mp3)
    stem, ext = os.path.splitext(base_name)

    def _cleanup_old_variants(keep_name: str) -> None:
        prefix = f"{stem}_v"
        try:
            for fn in os.listdir(audio_dir):
                if fn != keep_name and fn.startswith(prefix) and fn.endswith(ext):
                    try:
                        os.remove(os.path.join(audio_dir, fn))
                    except OSError:
                        pass
        except OSError:
            pass

    # 1. 優先嘗試原子替換標準檔名 beat-XX.mp3
    try:
        os.replace(tmp_mp3, out_mp3)
        _cleanup_old_variants(base_name)
        return base_name
    except OSError:
        pass

    # 2. 若目標檔案無 DELETE 共享權限但允許覆寫內容，嘗試原地寫入
    try:
        shutil.copyfile(tmp_mp3, out_mp3)
        try:
            os.remove(tmp_mp3)
        except OSError:
            pass
        _cleanup_old_variants(base_name)
        return base_name
    except OSError:
        pass

    # 3. 目標檔案正被瀏覽器音軌獨佔鎖定：自動落地為帶版本號的新檔名
    alt_name = f"{stem}_v{int(time.time() * 1000) % 1_000_000}{ext}"
    alt_path = os.path.join(audio_dir, alt_name)
    os.replace(tmp_mp3, alt_path)
    _cleanup_old_variants(alt_name)
    return alt_name


def _load_tts_settings(project_root: str) -> dict[str, str]:
    cfg_path = os.path.join(project_root, "workbench", ".ai_config.json")
    defaults = {
        "ttsProvider": "edge",
        "ttsBaseUrl": "http://127.0.0.1:8880/v1",
        "ttsApiKey": "",
        "ttsModel": "kokoro",
        "ttsVoice": "zf_xiaoxiao",
        "ttsOfflineVoice": "",
        "ttsFallbackOffline": "true",
    }
    if os.path.exists(cfg_path):
        try:
            with open(cfg_path, "r", encoding="utf-8") as f:
                saved = json.load(f)
                if isinstance(saved, dict):
                    for k in defaults:
                        if k in saved and saved[k] is not None:
                            defaults[k] = str(saved[k])
        except Exception:
            pass
    return defaults


def _normalize_rate_str(rate: str | int | float | None) -> str:
    """將任意語速字串（如 '5'、'5%'、'+5%'、'-10%'）正規化為 Edge TTS 合法格式 '+5%'"""
    raw = str(rate if rate is not None else "+10%").strip()
    m = re.match(r"^\s*([+-]?\d+)\s*%?\s*$", raw)
    if not m:
        return "+10%"
    pct = max(-50, min(100, int(m.group(1))))
    return f"{'+' if pct >= 0 else ''}{pct}%"


def _rate_to_speed_float(rate: str) -> float:
    m = re.match(r"^\s*([+-]?\d+)\s*%?\s*$", rate or "")
    if not m:
        return 1.0
    pct = int(m.group(1))
    return max(0.5, min(2.0, round(1.0 + pct / 100.0, 2)))


def _rate_to_sapi_int(rate: str) -> int:
    m = re.match(r"^\s*([+-]?\d+)\s*%?\s*$", rate or "")
    if not m:
        return 1
    pct = int(m.group(1))
    # SAPI5 語速範圍為 -10 到 +10，+10% 大約對應 +1~2
    return max(-10, min(10, int(round(pct / 7.0))))


def list_windows_sapi_voices() -> list[dict[str, str]]:
    if os.name != "nt":
        return []
    ps_script = (
        "Add-Type -AssemblyName System.Speech; "
        "$s = New-Object System.Speech.Synthesis.SpeechSynthesizer; "
        "$s.GetInstalledVoices() | ForEach-Object { "
        "$v = $_.VoiceInfo; "
        "[PSCustomObject]@{ name = $v.Name; culture = $v.Culture.Name; gender = $v.Gender.ToString() } "
        "} | ConvertTo-Json -Compress"
    )
    try:
        proc = subprocess.run(
            ["powershell", "-NoProfile", "-Command", ps_script],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=8,
        )
        raw = (proc.stdout or "").strip()
        if not raw:
            return []
        parsed = json.loads(raw)
        if isinstance(parsed, dict):
            return [parsed]
        return parsed if isinstance(parsed, list) else []
    except Exception:
        return []


async def _synthesize_edge(text: str, voice: str, rate: str, tmp_mp3: str) -> list[tuple[float, str]]:
    """合成 Edge TTS 並回傳逐字時間戳 [(秒, 文字), ...]，供字幕與語音逐字對齊"""
    last_err: Exception | None = None
    candidate_voices = [voice]
    if voice != "zh-TW-HsiaoChenNeural":
        candidate_voices.append("zh-TW-HsiaoChenNeural")

    for active_voice in candidate_voices:
        for attempt in range(1, 3):
            try:
                communicate = edge_tts.Communicate(
                    text=text, voice=active_voice, rate=rate, boundary="WordBoundary"
                )
                words: list[tuple[float, str]] = []
                with open(tmp_mp3, "wb") as f:
                    async for chunk in communicate.stream():
                        if chunk["type"] == "audio":
                            f.write(chunk["data"])
                        elif chunk["type"] == "WordBoundary":
                            words.append((chunk["offset"] / 1e7, chunk["text"]))
                if os.path.exists(tmp_mp3) and os.path.getsize(tmp_mp3) > 512:
                    return words
            except Exception as exc:
                last_err = exc
                if os.path.exists(tmp_mp3):
                    try:
                        os.remove(tmp_mp3)
                    except OSError:
                        pass
                await asyncio.sleep(0.5 * attempt)
    raise RuntimeError(f"Edge TTS 連線失敗: {last_err}")


def word_timings_path(audio_dir: str, audio_fname: str) -> str:
    """逐字時間戳檔與音檔同名（副檔名改為 .words.json）"""
    return os.path.join(audio_dir, f"{os.path.splitext(audio_fname)[0]}.words.json")


def load_word_timings(audio_dir: str, audio_fname: str) -> list[tuple[float, str]] | None:
    """讀取 Edge TTS 逐字時間戳；自備錄音或不存在時回傳 None（字幕改用字數比例估算）"""
    if not audio_fname or audio_fname.startswith("custom_"):
        return None
    path = word_timings_path(audio_dir, audio_fname)
    if not os.path.exists(path):
        return None
    try:
        with open(path, "r", encoding="utf-8") as f:
            data = json.load(f)
        return [(float(t), str(x)) for t, x in data.get("words", [])]
    except Exception:
        return None


async def _synthesize_openai_tts(
    text: str,
    base_url: str,
    api_key: str,
    model: str,
    voice: str,
    rate: str,
    tmp_mp3: str,
) -> None:
    base = base_url.rstrip("/")
    if not base:
        raise RuntimeError("尚未設定內網 TTS Base URL")
    headers = {"Content-Type": "application/json"}
    if api_key:
        headers["Authorization"] = f"Bearer {api_key}"

    payload = {
        "model": model or "kokoro",
        "input": text,
        "voice": voice or "zf_xiaoxiao",
        "response_format": "mp3",
        "speed": _rate_to_speed_float(rate),
    }

    async with httpx.AsyncClient(timeout=45.0) as client:
        resp = await client.post(f"{base}/audio/speech", headers=headers, json=payload)
        if resp.status_code >= 400:
            raise RuntimeError(f"內網 TTS API 錯誤 ({resp.status_code}): {resp.text[:220]}")
        if len(resp.content) <= 256:
            raise RuntimeError("內網 TTS API 回傳音檔過小或為空")
        with open(tmp_mp3, "wb") as f:
            f.write(resp.content)


async def _synthesize_windows_sapi(
    text: str,
    preferred_voice: str,
    rate: str,
    tmp_wav: str,
) -> None:
    if os.name != "nt":
        raise RuntimeError("Windows SAPI5 離線語音僅支援 Windows 作業系統")

    sapi_rate = _rate_to_sapi_int(rate)

    def _run_sapi() -> None:
        with tempfile.NamedTemporaryFile(
            "w", encoding="utf-8", suffix=".txt", delete=False
        ) as tf:
            tf.write(text)
            txt_path = tf.name

        try:
            voice_escaped = (preferred_voice or "").replace("'", "''")
            wav_escaped = tmp_wav.replace("'", "''")
            txt_escaped = txt_path.replace("'", "''")
            ps_script = f"""
Add-Type -AssemblyName System.Speech
$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
$synth.Rate = {sapi_rate}
$pref = '{voice_escaped}'
if ($pref) {{
  try {{ $synth.SelectVoice($pref) }} catch {{}}
}} else {{
  $zhVoice = $synth.GetInstalledVoices() | Where-Object {{ $_.VoiceInfo.Culture.Name -like 'zh-*' }} | Select-Object -First 1
  if ($zhVoice) {{ $synth.SelectVoice($zhVoice.VoiceInfo.Name) }}
}}
$synth.SetOutputToWaveFile('{wav_escaped}')
$content = [System.IO.File]::ReadAllText('{txt_escaped}', [System.Text.Encoding]::UTF8)
$synth.Speak($content)
$synth.Dispose()
"""
            proc = subprocess.run(
                ["powershell", "-NoProfile", "-Command", ps_script],
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="replace",
                timeout=60,
            )
            if proc.returncode != 0 or not os.path.exists(tmp_wav) or os.path.getsize(tmp_wav) <= 512:
                raise RuntimeError(proc.stderr.strip() or "SAPI5 語音輸出失敗")
        finally:
            try:
                os.remove(txt_path)
            except OSError:
                pass

    await asyncio.to_thread(_run_sapi)


async def synthesize_beat(
    text: str,
    voice: str,
    rate: str,
    out_base_path: str,
    tts_settings: dict[str, str] | None = None,
) -> str:
    cfg = tts_settings or {"ttsProvider": "edge", "ttsFallbackOffline": "true"}
    provider = cfg.get("ttsProvider", "edge")
    allow_fallback = cfg.get("ttsFallbackOffline", "true").lower() == "true"

    stem, _ = os.path.splitext(out_base_path)
    out_mp3 = f"{stem}.mp3"
    out_wav = f"{stem}.wav"
    uid = f"{os.getpid()}.{int(time.time() * 1000) % 100000}"

    if provider == "windows_sapi":
        tmp_wav = f"{out_wav}.{uid}.tmp"
        await _synthesize_windows_sapi(
            text, cfg.get("ttsOfflineVoice", ""), rate, tmp_wav
        )
        return _safe_commit_mp3(tmp_wav, out_wav)

    if provider == "openai_tts":
        tmp_mp3 = f"{out_mp3}.{uid}.tmp"
        try:
            await _synthesize_openai_tts(
                text=text,
                base_url=cfg.get("ttsBaseUrl", ""),
                api_key=cfg.get("ttsApiKey", ""),
                model=cfg.get("ttsModel", "kokoro"),
                voice=cfg.get("ttsVoice", "zf_xiaoxiao"),
                rate=rate,
                tmp_mp3=tmp_mp3,
            )
            return _safe_commit_mp3(tmp_mp3, out_mp3)
        except Exception as exc:
            if os.path.exists(tmp_mp3):
                try:
                    os.remove(tmp_mp3)
                except OSError:
                    pass
            if allow_fallback and os.name == "nt":
                print(f"   ⚠️ 內網 TTS 失敗 ({exc})，自動降級為 Windows 離線語音備援...")
                tmp_wav = f"{out_wav}.{uid}.tmp"
                await _synthesize_windows_sapi(
                    text, cfg.get("ttsOfflineVoice", ""), rate, tmp_wav
                )
                return _safe_commit_mp3(tmp_wav, out_wav)
            raise RuntimeError(f"內網 TTS 合成失敗 ({out_mp3}): {exc}") from exc

    # 預設 Edge TTS（斷網時若開啟備援則自動降級 Windows 離線語音）
    tmp_mp3 = f"{out_mp3}.{uid}.tmp"
    try:
        words = await _synthesize_edge(text, voice, rate, tmp_mp3)
        saved_fname = _safe_commit_mp3(tmp_mp3, out_mp3)
        with open(word_timings_path(os.path.dirname(out_mp3), saved_fname), "w", encoding="utf-8") as wf:
            json.dump({"words": [[t, w] for t, w in words]}, wf, ensure_ascii=False)
        return saved_fname
    except Exception as exc:
        if os.path.exists(tmp_mp3):
            try:
                os.remove(tmp_mp3)
            except OSError:
                pass
        if allow_fallback and os.name == "nt":
            print(f"   ⚠️ Edge TTS 無法連線 ({exc})，自動降級為 Windows 離線語音備援...")
            tmp_wav = f"{out_wav}.{uid}.tmp"
            await _synthesize_windows_sapi(
                text, cfg.get("ttsOfflineVoice", ""), rate, tmp_wav
            )
            return _safe_commit_mp3(tmp_wav, out_wav)
        raise RuntimeError(f"語音合成失敗 ({out_mp3}): {exc}") from exc


# --- 字幕切行與逐字對齊（build_episode 與秒存視覺 PATCH 共用，確保兩條路徑算出的字幕完全一致）---
DEFAULT_SUBTITLE_LEAD_SECONDS = 0.5   # 字幕比語音提早顯示的秒數，可在劇本 subtitleLeadSeconds 覆寫
SUBTITLE_TAIL_SECONDS = 0.12          # 最後一行字幕在語音結束後多停留的秒數
SUBTITLE_MIN_FRAMES = 12              # 單行字幕最短顯示影格
_NON_TEXT_RE = re.compile(r"[\W_]+")
_CLAUSE_BREAK_RE = re.compile(r"[，。！？；：、,.!?;:]")


def resolve_subtitle_lead(script: dict[str, Any]) -> float:
    """讀取劇本的字幕提前秒數，限制在 0～2 秒"""
    try:
        value = float(script.get("subtitleLeadSeconds", DEFAULT_SUBTITLE_LEAD_SECONDS))
    except (TypeError, ValueError):
        value = DEFAULT_SUBTITLE_LEAD_SECONDS
    return min(2.0, max(0.0, value))


def _text_key(text: str) -> str:
    """只保留文字本身（去除空白與標點），用來比對字幕與旁白是否一致"""
    return _NON_TEXT_RE.sub("", text)


def auto_wrap_narration(narration: str, max_chars: int = 22) -> list[str]:
    """把旁白切成兩行字幕：優先在靠近中間的標點切開，保留所有原文字與標點，不做任何截斷"""
    text = narration.strip()
    if len(text) <= max_chars:
        return [text]
    mid = len(text) // 2
    cuts = [m.end() for m in _CLAUSE_BREAK_RE.finditer(text) if 0 < m.end() < len(text)]
    cut = min(cuts, key=lambda c: abs(c - mid)) if cuts else mid
    return [text[:cut].strip(), text[cut:].strip()]


def resolve_subtitle_lines(narration: str, lines: list[str] | None) -> list[str]:
    """字幕行必須與旁白文字一致（只允許調整換行與標點）；若旁白內含手動換行則優先依換行分段，否則自動切行"""
    cleaned = [line.strip() for line in (lines or []) if line and line.strip()]
    if cleaned and _text_key("".join(cleaned)) == _text_key(narration):
        return cleaned
    if "\n" in narration:
        by_nl = [line.strip() for line in narration.splitlines() if line.strip()]
        if by_nl:
            return by_nl
    return auto_wrap_narration(narration)


def _char_times_from_words(narration: str, words: list[tuple[float, str]]) -> list[float] | None:
    """把 Edge 逐字時間戳對應到旁白的每個文字（去除標點後）；對不上時回傳 None 改用比例估算"""
    key = _text_key(narration)
    times: list[float] = []
    for offset, token in words:
        for ch in _text_key(token):
            if len(times) >= len(key) or key[len(times)] != ch:
                return None
            times.append(offset)
    return times if len(times) == len(key) else None


def _line_starts_from_words(
    lines: list[str], char_times: list[float], start_f: int, fps: int
) -> list[int] | None:
    starts: list[int] = []
    pos = 0
    for line in lines:
        size = len(_text_key(line))
        if size == 0:
            return None
        frame = start_f + int(round(char_times[pos] * fps))
        pos += size
        if starts and frame <= starts[-1]:
            frame = starts[-1] + 1
        starts.append(frame)
    return starts


def _line_starts_by_weight(lines: list[str], start_f: int, audio_f: int) -> list[int]:
    total = sum(max(1, len(line)) for line in lines)
    starts = [start_f]
    cursor = start_f
    for line in lines[:-1]:
        cursor += max(SUBTITLE_MIN_FRAMES, int(round(audio_f * max(1, len(line)) / total)))
        starts.append(cursor)
    return starts


def build_timeline_subtitles(
    beats: list[dict[str, Any]],
    words_by_beat: list[list[tuple[float, str]] | None],
    fps: int,
    lead_seconds: float,
) -> list[list[dict[str, Any]]]:
    """
    計算每幕的字幕影格（會就地更新 beat["subtitleLines"] 為對齊後的字幕行）。
    有逐字時間戳時依實際發音時間對齊，否則依字數比例估算；字幕整體提前 lead_seconds 秒顯示，
    但第一行不會早於上一幕語音結束，避免字幕重疊。
    """
    lead_frames = int(round(lead_seconds * fps))
    tail_frames = int(round(SUBTITLE_TAIL_SECONDS * fps))
    result: list[list[dict[str, Any]]] = []
    floor_frame = 0
    for beat, words in zip(beats, words_by_beat):
        narration = str(beat.get("narration") or "")
        lines = resolve_subtitle_lines(narration, beat.get("subtitleLines"))
        beat["subtitleLines"] = lines
        start_f = int(beat.get("startFrame") or 0)
        audio_f = int(beat.get("audioDurationFrames") or 15)

        char_times = _char_times_from_words(narration, words) if words else None
        starts = _line_starts_from_words(lines, char_times, start_f, fps) if char_times else None
        if starts is None:
            starts = _line_starts_by_weight(lines, start_f, audio_f)

        shown = [s - lead_frames for s in starts]
        shown[0] = max(shown[0], floor_frame)
        for i in range(1, len(shown)):
            shown[i] = max(shown[i], shown[i - 1] + 1)
        ends = shown[1:] + [start_f + audio_f + tail_frames]
        ends[-1] = max(ends[-1], shown[-1] + SUBTITLE_MIN_FRAMES)

        subs = [
            {
                "id": f"{beat['id']}-sub-{idx + 1}",
                "text": line,
                "highlights": beat.get("highlights", []),
                "startFrame": shown[idx],
                "endFrame": ends[idx],
            }
            for idx, line in enumerate(lines)
        ]
        # 上一幕最後一行若還沒結束，截斷到本幕第一行開始
        if result and result[-1] and subs and result[-1][-1]["endFrame"] > subs[0]["startFrame"]:
            result[-1][-1]["endFrame"] = subs[0]["startFrame"]
        result.append(subs)
        floor_frame = start_f + audio_f
    return result


def build_srt_text(subtitles_by_beat: list[list[dict[str, Any]]], fps: int) -> str:
    entries: list[str] = []
    index = 1
    for subs in subtitles_by_beat:
        for sub in subs:
            start_sec = sub["startFrame"] / fps
            end_sec = sub["endFrame"] / fps
            entries.append(
                f"{index}\n{format_srt_time(start_sec)} --> {format_srt_time(end_sec)}\n{sub['text']}\n"
            )
            index += 1
    return "\n".join(entries)


async def build_episode(
    script_path: str,
    force_regen: bool = False,
    only_beats: set[str] | None = None,
    dedup_visuals: bool = False,
) -> None:
    project_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    with open(script_path, "r", encoding="utf-8") as f:
        script: dict[str, Any] = json.load(f)

    if dedup_visuals:
        import sys
        if project_root not in sys.path:
            sys.path.insert(0, project_root)
        from workbench.server.llm_runner import deduplicate_script_visuals
        script = deduplicate_script_visuals(script)
        with open(script_path, "w", encoding="utf-8") as wf:
            json.dump(script, wf, ensure_ascii=False, indent=2)

    episode_id: str = script["episodeId"]
    fps: int = int(script.get("fps", 30))
    voice: str = script.get("voice", "zh-TW-HsiaoChenNeural")
    rate: str = _normalize_rate_str(script.get("rate", "+10%"))
    beats: list[dict[str, Any]] = script["beats"]
    tts_settings = _load_tts_settings(project_root)
    tts_provider = tts_settings.get("ttsProvider", "edge")
    tts_sig_prefix = (
        f"edge|{voice}"
        if tts_provider == "edge"
        else f"{tts_provider}|{tts_settings.get('ttsModel', '')}|{tts_settings.get('ttsVoice', '')}|{tts_settings.get('ttsOfflineVoice', '')}"
    )

    audio_dir = os.path.join(project_root, "public", "audio", episode_id)
    os.makedirs(audio_dir, exist_ok=True)

    # 讀取前次台詞雜湊快取，若某個 beat 的台詞、語音或語速改變則自動重新合成
    meta_cache_path = os.path.join(audio_dir, "_tts_meta.json")
    tts_meta: dict[str, Any] = {}
    if os.path.exists(meta_cache_path):
        try:
            with open(meta_cache_path, "r", encoding="utf-8") as mf:
                tts_meta = json.load(mf)
        except Exception:
            tts_meta = {}

    file_map: dict[str, str] = (
        dict(tts_meta.get("_files", {}))
        if isinstance(tts_meta.get("_files"), dict)
        else {}
    )

    # 依序合成語音（避免並發過高遭 Edge TTS 限流，並確保無損壞空檔）
    active_audio_map: dict[str, str] = {}
    for beat in beats:
        beat_id = beat["id"]
        custom_mp3 = os.path.join(audio_dir, f"custom_{beat_id}.mp3")
        custom_wav = os.path.join(audio_dir, f"custom_{beat_id}.wav")
        target_mp3 = os.path.join(audio_dir, f"{beat_id}.mp3")
        prev_fname = file_map.get(beat_id, f"{beat_id}.mp3")
        prev_path = os.path.join(audio_dir, prev_fname)
        # 去除旁白裡用來指定字幕換頁的換行符，讓配音自然連貫且只改換行時不重算 TTS
        spoken_text = re.sub(r"\s*\n+\s*", "", str(beat.get("narration") or "")).strip()
        sig = f"{tts_sig_prefix}|{rate}|{spoken_text}"

        if os.path.exists(custom_wav) and os.path.getsize(custom_wav) > 512:
            active_audio_map[beat_id] = f"custom_{beat_id}.wav"
            print(f"[{beat_id}] 使用自備錄音檔: custom_{beat_id}.wav")
        elif os.path.exists(custom_mp3) and os.path.getsize(custom_mp3) > 512:
            active_audio_map[beat_id] = f"custom_{beat_id}.mp3"
            print(f"[{beat_id}] 使用自備錄音檔: custom_{beat_id}.mp3")
        else:
            force_this = force_regen or (only_beats is not None and beat_id in only_beats)
            sig_changed = (beat_id in tts_meta and tts_meta[beat_id] != sig)
            missing_mp3 = (not os.path.exists(prev_path) or os.path.getsize(prev_path) <= 512)
            # 舊版音檔沒有逐字時間戳，Edge 來源時自動補合成一次，字幕才能逐字對齊
            missing_words = (
                tts_provider == "edge"
                and prev_fname.endswith(".mp3")
                and load_word_timings(audio_dir, prev_fname) is None
            )

            if force_this or sig_changed or missing_mp3 or missing_words:
                print(f"[{beat_id}] 正在透過 {tts_provider} 合成語音...")
                saved_fname = await synthesize_beat(
                    spoken_text,
                    voice,
                    rate,
                    target_mp3,
                    tts_settings=tts_settings,
                )
                tts_meta[beat_id] = sig
                file_map[beat_id] = saved_fname
                active_audio_map[beat_id] = saved_fname
            else:
                if beat_id not in tts_meta:
                    tts_meta[beat_id] = sig
                active_audio_map[beat_id] = prev_fname

    tts_meta["_files"] = file_map
    with open(meta_cache_path, "w", encoding="utf-8") as mf:
        json.dump(tts_meta, mf, ensure_ascii=False, indent=2)

    # 計算精準影格時間軸與字幕切分
    lead_in_frames = int(round(0.25 * fps))   # 開場留白 0.25 秒
    gap_frames = int(round(0.32 * fps))       # 段落之間自然呼吸停頓 0.32 秒
    tail_frames = int(round(0.65 * fps))      # 片尾留白 0.65 秒

    current_frame = lead_in_frames
    compiled_beats: list[dict[str, Any]] = []
    words_by_beat: list[list[tuple[float, str]] | None] = []

    for beat in beats:
        beat_id = beat["id"]
        rel_audio_name = active_audio_map.get(beat_id, f"{beat_id}.mp3")
        audio_path = os.path.join(audio_dir, rel_audio_name)
        audio_info = MutagenFile(audio_path)
        if audio_info is None or audio_info.info is None:
            raise RuntimeError(f"無法讀取音檔長度: {audio_path}")
        audio_sec = float(audio_info.info.length)
        audio_frames = max(15, int(math.ceil(audio_sec * fps)))
        beat_duration_frames = audio_frames + gap_frames

        compiled_beat = {
            **beat,
            "audioFile": f"audio/{episode_id}/{rel_audio_name}",
            "startFrame": current_frame,
            "durationInFrames": beat_duration_frames,
            "audioDurationFrames": audio_frames,
        }
        compiled_beats.append(compiled_beat)
        words_by_beat.append(load_word_timings(audio_dir, rel_audio_name))
        current_frame += beat_duration_frames

    # 字幕一律以旁白為準，依逐字時間戳（或字數比例）對齊，並套用劇本的字幕提前秒數
    subtitles_by_beat = build_timeline_subtitles(
        compiled_beats, words_by_beat, fps, resolve_subtitle_lead(script)
    )
    for compiled_beat, subtitles in zip(compiled_beats, subtitles_by_beat):
        compiled_beat["subtitles"] = subtitles
    # 把對齊後的字幕行寫回劇本，讓編輯區顯示的文字與實際字幕一致（只在明確重算時寫回，秒存不寫）
    for beat, compiled_beat in zip(beats, compiled_beats):
        beat["subtitleLines"] = compiled_beat["subtitleLines"]
    with open(script_path, "w", encoding="utf-8") as sf:
        json.dump(script, sf, ensure_ascii=False, indent=2)

    total_frames = current_frame + tail_frames
    timeline = {
        "episodeId": episode_id,
        "title": script["title"],
        "fps": fps,
        "totalFrames": total_frames,
        "totalSeconds": round(total_frames / fps, 2),
        "beats": compiled_beats,
    }
    if script.get("bgPattern"):
        timeline["bgPattern"] = script["bgPattern"]

    timeline_out = os.path.join(
        project_root, "src", "episodes", f"{episode_id}-timeline.json"
    )
    with open(timeline_out, "w", encoding="utf-8") as f:
        json.dump(timeline, f, ensure_ascii=False, indent=2)

    raw_out_dir = str(tts_settings.get("outputDir") or "out").strip() or "out"
    out_dir = (
        os.path.normpath(raw_out_dir)
        if os.path.isabs(raw_out_dir)
        else os.path.normpath(os.path.join(project_root, raw_out_dir))
    )
    os.makedirs(out_dir, exist_ok=True)
    srt_out = os.path.join(out_dir, f"{episode_id}.srt")
    with open(srt_out, "w", encoding="utf-8") as f:
        f.write(build_srt_text(subtitles_by_beat, fps))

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
    parser.add_argument(
        "--dedup-visuals",
        action="store_true",
        help="自動檢查並消除 27 幕內重複的視覺積木類型",
    )
    args = parser.parse_args()
    only_beats = (
        {b.strip() for b in args.beats.split(",") if b.strip()}
        if args.beats
        else None
    )
    asyncio.run(
        build_episode(
            args.script,
            force_regen=args.force,
            only_beats=only_beats,
            dedup_visuals=args.dedup_visuals,
        )
    )


if __name__ == "__main__":
    main()
