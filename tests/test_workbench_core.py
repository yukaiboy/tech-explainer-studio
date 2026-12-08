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


if __name__ == "__main__":
    unittest.main()
