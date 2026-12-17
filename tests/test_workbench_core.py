"""
Tech Explainer Studio 核心迴歸測試（同時相容 unittest 與 pytest）：
1. 102 種視覺積木清洗契約與安全／座標邊界
2. 單集不重複去重器 (deduplicate_script_visuals)
3. FastAPI 核心路由 (TestClient)
"""

from __future__ import annotations

import os
import sys
import unittest

PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

from fastapi.testclient import TestClient

from workbench.server.app import app
from workbench.server.llm_runner import (
    ALL_VISUAL_TYPES,
    ALLOWED_VISUAL_TYPES,
    VALID_ICONS,
    _sanitize_visual,
    deduplicate_script_visuals,
)


class TestVisualSanitizerAndDedup(unittest.TestCase):
    def test_all_102_visual_types_sanitize_from_empty_dict(self) -> None:
        self.assertEqual(len(ALL_VISUAL_TYPES), 101)
        self.assertEqual(len(ALLOWED_VISUAL_TYPES), 102)
        for vtype in sorted(ALLOWED_VISUAL_TYPES):
            with self.subTest(visual_type=vtype):
                res = _sanitize_visual({"type": vtype, "icon": "nonexistent-icon"}, "測試口播台詞內容")
                self.assertIsInstance(res, dict)
                self.assertEqual(res.get("type"), vtype)
                if "icon" in res:
                    self.assertIn(res["icon"], VALID_ICONS)

    def test_custom_svg_xss_sanitization(self) -> None:
        res = _sanitize_visual(
            {
                "type": "custom-svg",
                "title": "測試圖",
                "svgLayers": [
                    '<rect x="0" y="0" width="10" height="10" onclick="alert(1)"/>',
                    '<script>alert("xss")</script><text x="10" y="20">OK</text>',
                    '<image href="https://evil.example/a.png" />',
                ],
            },
            "測試",
        )
        joined = "\n".join(res.get("svgLayers", []))
        self.assertNotIn("<script", joined.lower())
        self.assertNotIn("onclick", joined.lower())
        self.assertNotIn("https://evil.example", joined)
        self.assertIn("OK", joined)

    def test_image_coordinates_clamped(self) -> None:
        spot = _sanitize_visual(
            {
                "type": "image-spotlight",
                "imagePath": "media/ep/1.png",
                "focuses": [{"label": "A", "desc": "B", "x": -25, "y": 150, "width": 200, "height": 1}],
            },
            "測試",
        )
        f0 = spot["focuses"][0]
        self.assertGreaterEqual(f0["x"], 0)
        self.assertLessEqual(f0["y"], 100)
        self.assertLessEqual(f0["width"], 100)
        self.assertGreaterEqual(f0["height"], 5)

        pins = _sanitize_visual(
            {
                "type": "image-callout-pins",
                "imagePath": "media/ep/1.png",
                "pins": [{"label": "P1", "desc": "D1", "x": -10, "y": 120}],
            },
            "測試",
        )
        self.assertGreaterEqual(pins["pins"][0]["x"], 0)
        self.assertLessEqual(pins["pins"][0]["y"], 100)

    def test_deduplicate_script_visuals(self) -> None:
        script = {
            "episodeId": "test-ep",
            "beats": [
                {"id": f"beat-{i:02d}", "narration": f"第 {i} 幕內容", "visual": {"type": "hero-orbit", "headline": "A"}}
                for i in range(1, 11)
            ],
        }
        deduped = deduplicate_script_visuals(script)
        types = [b["visual"]["type"] for b in deduped["beats"]]
        self.assertEqual(len(types), 10)
        self.assertEqual(len(set(types)), 10)
        for t in types:
            self.assertIn(t, ALLOWED_VISUAL_TYPES)


class TestWorkbenchApiRoutes(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.client = TestClient(app)

    def test_core_read_routes(self) -> None:
        for path in ("/api/health", "/api/changelog", "/api/ai-config", "/api/sources", "/api/episodes", "/favicon.ico"):
            with self.subTest(path=path):
                resp = self.client.get(path)
                self.assertEqual(resp.status_code, 200)

        import json
        from workbench.server.store import PROJECT_ROOT
        with open(os.path.join(PROJECT_ROOT, "package.json"), "r", encoding="utf-8") as pf:
            pkg_version = json.load(pf).get("version")

        health = self.client.get("/api/health").json()
        self.assertTrue(health.get("ok"))
        self.assertEqual(health.get("version"), pkg_version)

        changelog = self.client.get("/api/changelog").json()
        self.assertEqual(changelog.get("version"), pkg_version)
        self.assertTrue(len(changelog.get("releases", [])) >= 1)
        self.assertEqual(changelog["releases"][0]["version"], pkg_version)

    def test_media_upload_and_cleanup(self) -> None:
        import shutil
        from workbench.server.store import PUBLIC_DIR

        test_ep = "__test_media_ep__"
        resp = self.client.post(
            f"/api/episodes/{test_ep}/media",
            files={"file": ("paste_test.png", b"\x89PNG\r\n\x1a\n" + b"0" * 128, "image/png")},
        )
        self.assertEqual(resp.status_code, 200)
        body = resp.json()
        self.assertTrue(body.get("ok"))
        self.assertTrue(str(body.get("imagePath", "")).startswith(f"media/{test_ep}/"))
        shutil.rmtree(os.path.join(PUBLIC_DIR, "media", test_ep), ignore_errors=True)

    def test_sources_and_renders_routes(self) -> None:
        resp_renders = self.client.get("/api/renders")
        self.assertEqual(resp_renders.status_code, 200)
        self.assertIn("renders", resp_renders.json())

        add_resp = self.client.post(
            "/api/sources/text",
            json={"title": "單元測試來源", "content": "這是一段足夠長度的測試來源文字內容，用來驗證路由拆分後的正常運作。"},
        )
        self.assertEqual(add_resp.status_code, 200)
        added = add_resp.json().get("added", [])
        self.assertEqual(len(added), 1)
        sid = added[0]["id"]

        del_resp = self.client.delete(f"/api/sources/{sid}")
        self.assertEqual(del_resp.status_code, 200)
        kept_ids = {s["id"] for s in del_resp.json().get("sources", [])}
        self.assertNotIn(sid, kept_ids)

    def test_patch_visuals_route(self) -> None:
        import json
        from workbench.server.store import EPISODES_DIR, OUT_DIR

        ep_id = "__test_patch_ep__"
        script_path = os.path.join(EPISODES_DIR, f"{ep_id}-script.json")
        timeline_path = os.path.join(EPISODES_DIR, f"{ep_id}-timeline.json")
        srt_path = os.path.join(OUT_DIR, f"{ep_id}.srt")
        try:
            sample_beat = {
                "id": "beat-01",
                "narration": "測試第一幕旁白內容。",
                "subtitleLines": ["測試第一幕旁白內容。"],
                "highlights": ["第一幕"],
                "sfx": "pop",
                "visual": {"type": "hero-orbit", "headline": "舊標題"},
            }
            with open(script_path, "w", encoding="utf-8") as f:
                json.dump({"episodeId": ep_id, "title": "舊標題", "beats": [sample_beat]}, f)
            with open(timeline_path, "w", encoding="utf-8") as f:
                json.dump(
                    {
                        "episodeId": ep_id,
                        "title": "舊標題",
                        "fps": 30,
                        "totalFrames": 90,
                        "beats": [{**sample_beat, "startFrame": 0, "durationInFrames": 90, "audioDurationFrames": 80, "audioFile": "beat-01.mp3", "subtitles": []}],
                    },
                    f,
                )

            resp = self.client.patch(
                f"/api/episodes/{ep_id}/visuals",
                json={
                    "title": "新標題",
                    "beats": [
                        {
                            "id": "beat-01",
                            "visual": {"type": "lower-third-card", "title": "測試名牌"},
                            "highlights": ["測試"],
                        }
                    ],
                },
            )
            self.assertEqual(resp.status_code, 200)
            with open(timeline_path, "r", encoding="utf-8") as f:
                updated_tl = json.load(f)
            self.assertEqual(updated_tl["title"], "新標題")
            self.assertEqual(updated_tl["beats"][0]["visual"]["type"], "lower-third-card")
        finally:
            for fp in (script_path, timeline_path, srt_path):
                if os.path.exists(fp):
                    os.remove(fp)

        eps = self.client.get("/api/episodes").json()
        self.assertIn("episodes", eps)
        self.assertIsInstance(eps["episodes"], list)

    def test_patch_visuals_reorder_recomputes_start_frames(self) -> None:
        import json
        from workbench.server.store import EPISODES_DIR, OUT_DIR

        ep_id = "__test_reorder_ep__"
        script_path = os.path.join(EPISODES_DIR, f"{ep_id}-script.json")
        timeline_path = os.path.join(EPISODES_DIR, f"{ep_id}-timeline.json")
        srt_path = os.path.join(OUT_DIR, f"{ep_id}.srt")
        try:
            beat_a = {
                "id": "beat-01",
                "narration": "第一幕原始內容。",
                "subtitleLines": ["第一幕原始內容。"],
                "highlights": [],
                "sfx": "pop",
                "visual": {"type": "hero-orbit", "headline": "第一幕"},
            }
            beat_b = {
                "id": "beat-02",
                "narration": "第二幕原始內容。",
                "subtitleLines": ["第二幕原始內容。"],
                "highlights": [],
                "sfx": "pop",
                "visual": {"type": "tldr-banner", "statement": "第二幕"},
            }
            with open(script_path, "w", encoding="utf-8") as f:
                json.dump({"episodeId": ep_id, "title": "重排測試", "beats": [beat_a, beat_b]}, f)
            with open(timeline_path, "w", encoding="utf-8") as f:
                json.dump(
                    {
                        "episodeId": ep_id,
                        "title": "重排測試",
                        "fps": 30,
                        "totalFrames": 240,
                        "beats": [
                            {**beat_a, "startFrame": 8, "durationInFrames": 90, "audioDurationFrames": 80, "audioFile": "beat-01.mp3", "subtitles": []},
                            {**beat_b, "startFrame": 98, "durationInFrames": 120, "audioDurationFrames": 110, "audioFile": "beat-02.mp3", "subtitles": []},
                        ],
                    },
                    f,
                )

            resp = self.client.patch(
                f"/api/episodes/{ep_id}/visuals",
                json={
                    "title": "重排測試",
                    "beats": [
                        {**beat_b, "chapter": {"badgeText": "1", "title": "章節一"}},
                        {**beat_a, "chapter": None},
                    ],
                },
            )
            self.assertEqual(resp.status_code, 200)
            body = resp.json()
            self.assertEqual([b["id"] for b in body["script"]["beats"]], ["beat-02", "beat-01"])
            tl_beats = body["timeline"]["beats"]
            self.assertEqual([b["id"] for b in tl_beats], ["beat-02", "beat-01"])
            self.assertEqual(tl_beats[0]["startFrame"], 8)
            self.assertEqual(tl_beats[1]["startFrame"], 128)
            self.assertEqual(tl_beats[0]["chapter"]["title"], "章節一")
            self.assertNotIn("chapter", tl_beats[1])
        finally:
            for fp in (script_path, timeline_path, srt_path):
                if os.path.exists(fp):
                    os.remove(fp)

    def test_sync_media_sha256_and_slugify_collision(self) -> None:
        import shutil
        import tempfile
        from workbench.server.app import (
            MEDIA_DIR,
            _reset_episode_media,
            _sync_media_for_episode,
            slugify_episode_id,
        )
        from workbench.server.store import BRIEFS_DIR

        ep_id = "__test_sync_hash_ep__"
        slug_base = "test-brief-collision-xyz"
        brief_dir = os.path.join(BRIEFS_DIR, slug_base)
        tmp_dir = tempfile.mkdtemp(prefix="tes_sync_")
        try:
            _reset_episode_media(ep_id)
            img_a_dir = os.path.join(tmp_dir, "a")
            img_b_dir = os.path.join(tmp_dir, "b")
            img_c_dir = os.path.join(tmp_dir, "c")
            os.makedirs(img_a_dir, exist_ok=True)
            os.makedirs(img_b_dir, exist_ok=True)
            os.makedirs(img_c_dir, exist_ok=True)

            img_a = os.path.join(img_a_dir, "image.png")
            img_b = os.path.join(img_b_dir, "image.png")
            img_c = os.path.join(img_c_dir, "image.png")
            # 等長但內容不同的兩張圖，以及一張內容與 img_a 完全相同的圖
            with open(img_a, "wb") as fa:
                fa.write(b"\x89PNG\r\n\x1a\n" + b"AAAA" * 32)
            with open(img_b, "wb") as fb:
                fb.write(b"\x89PNG\r\n\x1a\n" + b"BBBB" * 32)
            with open(img_c, "wb") as fc:
                fc.write(b"\x89PNG\r\n\x1a\n" + b"AAAA" * 32)

            mapping = _sync_media_for_episode(ep_id, [img_a, img_b, img_c])
            self.assertNotEqual(mapping[img_a], mapping[img_b])
            self.assertEqual(mapping[img_a], mapping[img_c])

            _reset_episode_media(ep_id)
            self.assertFalse(os.path.exists(os.path.join(MEDIA_DIR, ep_id)))

            os.makedirs(brief_dir, exist_ok=True)
            next_slug = slugify_episode_id(slug_base)
            self.assertEqual(next_slug, f"{slug_base}-2")
        finally:
            _reset_episode_media(ep_id)
            shutil.rmtree(brief_dir, ignore_errors=True)
            shutil.rmtree(tmp_dir, ignore_errors=True)

    def test_custom_svg_keeps_up_to_16_layers(self) -> None:
        raw = {
            "type": "custom-svg",
            "title": "分層架構圖",
            "svgLayers": [
                f'<g id="layer-{i}"><rect x="{i*10}" y="10" width="20" height="20"/></g>'
                for i in range(18)
            ],
        }
        sanitized = _sanitize_visual(raw, "完整架構圖分層解說")
        self.assertEqual(sanitized["type"], "custom-svg")
        self.assertEqual(len(sanitized["svgLayers"]), 16)
        self.assertIn('id="layer-0"', sanitized["svgLayers"][0])
        self.assertIn('id="layer-15"', sanitized["svgLayers"][15])

    def test_patch_visuals_hold_sec_recalculates_duration_and_clears(self) -> None:
        import json
        from workbench.server.app import EPISODES_DIR, get_active_out_dir

        ep_id = "__test-hold-sec__"
        script_path = os.path.join(EPISODES_DIR, f"{ep_id}-script.json")
        timeline_path = os.path.join(EPISODES_DIR, f"{ep_id}-timeline.json")
        srt_path = os.path.join(get_active_out_dir(), f"{ep_id}.srt")
        os.makedirs(EPISODES_DIR, exist_ok=True)
        try:
            beat_a = {
                "id": "beat-01",
                "narration": "第一幕旁白",
                "visual": {"type": "hero-title", "title": "A"},
            }
            beat_b = {
                "id": "beat-02",
                "narration": "第二幕旁白",
                "visual": {"type": "key-takeaway", "title": "B", "summary": "C"},
            }
            with open(script_path, "w", encoding="utf-8") as f:
                json.dump({"episodeId": ep_id, "title": "停頓測試", "beats": [beat_a, beat_b]}, f)
            with open(timeline_path, "w", encoding="utf-8") as f:
                json.dump(
                    {
                        "episodeId": ep_id,
                        "title": "停頓測試",
                        "fps": 30,
                        "totalFrames": 245,
                        "totalSeconds": 8.167,
                        "beats": [
                            {**beat_a, "startFrame": 8, "durationInFrames": 107, "audioDurationFrames": 90, "audioFile": "beat-01.mp3", "subtitles": []},
                            {**beat_b, "startFrame": 115, "durationInFrames": 117, "audioDurationFrames": 100, "audioFile": "beat-02.mp3", "subtitles": []},
                        ],
                    },
                    f,
                )

            # 1) 設定 beat-01 額外停留 2.0 秒，beat-02 維持原樣
            resp = self.client.patch(
                f"/api/episodes/{ep_id}/visuals",
                json={
                    "title": "停頓測試",
                    "beats": [
                        {**beat_a, "holdSec": 2.0},
                        {**beat_b, "holdSec": None},
                    ],
                },
            )
            self.assertEqual(resp.status_code, 200)
            body = resp.json()
            self.assertEqual(body["script"]["beats"][0]["holdSec"], 2.0)
            self.assertNotIn("holdSec", body["script"]["beats"][1])
            tl_beats = body["timeline"]["beats"]
            self.assertEqual(tl_beats[0]["holdSec"], 2.0)
            self.assertEqual(tl_beats[0]["durationInFrames"], 150)  # 90 + round(2.0 * 30)
            self.assertEqual(tl_beats[0]["startFrame"], 8)
            self.assertEqual(tl_beats[1]["startFrame"], 158)
            self.assertEqual(tl_beats[1]["durationInFrames"], 117)
            self.assertEqual(body["timeline"]["totalFrames"], 295)  # 8 + 150 + 117 + 20

            # 2) 清空 beat-01 的 holdSec，應回復預設 0.55 秒 (17 frames)
            resp_clear = self.client.patch(
                f"/api/episodes/{ep_id}/visuals",
                json={
                    "title": "停頓測試",
                    "beats": [
                        {**beat_a, "holdSec": None},
                        {**beat_b, "holdSec": None},
                    ],
                },
            )
            self.assertEqual(resp_clear.status_code, 200)
            body2 = resp_clear.json()
            self.assertNotIn("holdSec", body2["script"]["beats"][0])
            tl2 = body2["timeline"]["beats"]
            self.assertNotIn("holdSec", tl2[0])
            self.assertEqual(tl2[0]["durationInFrames"], 107)  # 90 + round(0.55 * 30)
            self.assertEqual(tl2[1]["startFrame"], 115)
            self.assertEqual(body2["timeline"]["totalFrames"], 252)  # 8 + 107 + 117 + 20
        finally:
            for fp in (script_path, timeline_path, srt_path):
                if os.path.exists(fp):
                    os.remove(fp)

    def test_extract_visual_image_paths_and_regenerate_narration_route(self) -> None:
        import shutil
        import tempfile
        from unittest.mock import AsyncMock, patch
        from workbench.server.app import MEDIA_DIR
        from workbench.server.llm_runner import extract_visual_image_paths

        tmp_pub = tempfile.mkdtemp(prefix="pub_vis_")
        ep_id = "__test-regen-narration__"
        ep_media = os.path.join(MEDIA_DIR, ep_id)
        try:
            real_media = os.path.join(tmp_pub, "media", ep_id)
            os.makedirs(real_media, exist_ok=True)
            img1 = os.path.join(real_media, "diag.png")
            img2 = os.path.join(real_media, "step2.jpg")
            with open(img1, "wb") as f1:
                f1.write(b"\x89PNG\r\n\x1a\n" + b"0" * 16)
            with open(img2, "wb") as f2:
                f2.write(b"\xff\xd8\xff\xe0" + b"0" * 16)

            found = extract_visual_image_paths(
                {
                    "type": "image-sequence-steps",
                    "imagePath": f"/media/{ep_id}/diag.png",
                    "steps": [
                        {"imagePath": f"media/{ep_id}/diag.png"},
                        {"imagePath": f"media/{ep_id}/step2.jpg"},
                        {"imagePath": "media/__missing__/nope.png"},
                        {"imagePath": "../../secret.png"},
                    ],
                },
                tmp_pub,
            )
            self.assertEqual(found, [os.path.realpath(img1), os.path.realpath(img2)])

            os.makedirs(ep_media, exist_ok=True)
            route_img = os.path.join(ep_media, "chart.png")
            with open(route_img, "wb") as rf:
                rf.write(b"\x89PNG\r\n\x1a\n" + b"0" * 16)

            mock_regen = AsyncMock(
                return_value={
                    "narration": "從畫面架構圖可以看出系統分成三大階段處理資料。",
                    "subtitleLines": ["從畫面架構圖可以看出", "系統分成三大階段處理資料。"],
                    "highlights": ["三大階段"],
                }
            )
            with patch("workbench.server.app.regenerate_single_beat_narration", mock_regen):
                resp = self.client.post(
                    f"/api/episodes/{ep_id}/beats/beat-01/regenerate-narration",
                    json={
                        "visual": {"type": "image-spotlight", "imagePath": f"media/{ep_id}/chart.png"},
                        "instruction": "講精簡一點",
                        "currentNarration": "舊旁白",
                        "prevNarration": "上一幕",
                        "nextNarration": "下一幕",
                        "chapterTitle": "核心架構",
                        "episodeTitle": "測試單集",
                    },
                )
            self.assertEqual(resp.status_code, 200)
            body = resp.json()
            self.assertTrue(body["ok"])
            self.assertEqual(body["beatId"], "beat-01")
            self.assertIn("三大階段", body["narration"])
            self.assertEqual(len(body["subtitleLines"]), 2)
            kwargs = mock_regen.call_args.kwargs
            self.assertEqual(kwargs["instruction"], "講精簡一點")
            self.assertEqual(kwargs["multimodal_paths"], [os.path.realpath(route_img)])
        finally:
            shutil.rmtree(tmp_pub, ignore_errors=True)
            shutil.rmtree(ep_media, ignore_errors=True)

    def test_custom_svg_fallback_and_schema_use_theme_vars(self) -> None:
        from workbench.server.llm_runner import build_pass2_system_prompt
        from workbench.server.visual_registry import ALL_SCHEMA_EXAMPLES

        fallback = _sanitize_visual({"type": "custom-svg", "svgLayers": []}, "圖解")
        joined = "\n".join(fallback["svgLayers"])
        self.assertIn("var(--bg-card)", joined)
        self.assertIn("var(--text-primary)", joined)
        self.assertIn("var(--bg-card)", ALL_SCHEMA_EXAMPLES["custom-svg"])
        p2 = build_pass2_system_prompt(["custom-svg"])
        self.assertIn("var(--bg-card)", p2)

    def test_build_innolux_tts_prompt_and_update_script_only_beats(self) -> None:
        from unittest.mock import AsyncMock, patch
        from scripts.build_audio import build_innolux_tts_prompt
        from workbench.server.app import EPISODES_DIR

        male_prompt = build_innolux_tts_prompt("測試男聲台詞", "Puck")
        self.assertIn("male narrator voice", male_prompt)
        self.assertIn("#### TRANSCRIPT\n測試男聲台詞", male_prompt)

        female_prompt = build_innolux_tts_prompt("測試女聲台詞", "Kore")
        self.assertIn("female narrator voice", female_prompt)
        self.assertIn("#### TRANSCRIPT\n測試女聲台詞", female_prompt)

        ep_id = "__test-only-beats__"
        script_path = os.path.join(EPISODES_DIR, f"{ep_id}-script.json")
        mock_build = AsyncMock(return_value=None)
        mock_get = AsyncMock(return_value={"episodeId": ep_id, "script": None, "timeline": None})
        try:
            with patch("workbench.server.app.build_episode", mock_build), patch(
                "workbench.server.app.api_get_episode", mock_get
            ):
                resp = self.client.put(
                    f"/api/episodes/{ep_id}/script",
                    json={
                        "script": {
                            "episodeId": ep_id,
                            "title": "單幕重配測試",
                            "voice": "Puck",
                            "beats": [
                                {"id": "beat-01", "narration": "第一幕", "visual": {"type": "hero-title", "title": "A"}},
                                {"id": "beat-02", "narration": "第二幕", "visual": {"type": "key-takeaway", "title": "B", "summary": "C"}},
                            ],
                        },
                        "forceAllVoices": False,
                        "onlyBeats": ["beat-02"],
                    },
                )
            self.assertEqual(resp.status_code, 200)
            kwargs = mock_build.call_args.kwargs
            self.assertFalse(kwargs["force_regen"])
            self.assertEqual(kwargs["only_beats"], {"beat-02"})
        finally:
            if os.path.exists(script_path):
                os.remove(script_path)


if __name__ == "__main__":
    unittest.main()
