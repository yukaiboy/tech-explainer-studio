"""
來源暫存區 API 路由（URL / YouTube / 文字 / 文件上傳 / 來源編輯與圖片存取）
"""

from __future__ import annotations

import os
import re
import shutil
import uuid
from typing import Any

from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse

from workbench.server.ingest import (
    ingest_plain_text,
    ingest_uploaded_file,
    ingest_webpage,
    ingest_youtube,
    is_youtube_url,
    make_source_record,
)
from workbench.server.models import SourcePatchBody, TextIngestBody, UrlIngestBody
from workbench.server.store import STAGING_DIR, load_staged_sources, save_staged_sources

router = APIRouter(tags=["sources"])


@router.get("/api/sources")
async def api_list_sources() -> dict[str, Any]:
    return {"sources": load_staged_sources()}


@router.post("/api/sources/url")
async def api_ingest_url(body: UrlIngestBody) -> dict[str, Any]:
    raw_urls = [
        u.strip()
        for u in re.split(r"[\r\n]+", body.url.strip())
        if u.strip() and u.strip().startswith(("http://", "https://"))
    ]
    if not raw_urls:
        raise HTTPException(status_code=400, detail="請輸入有效的 http:// 或 https:// 網址")

    staged = load_staged_sources()
    added: list[dict[str, Any]] = []

    for u in raw_urls:
        sid = f"src-{uuid.uuid4().hex[:8]}"
        sdir = os.path.join(STAGING_DIR, sid)
        if is_youtube_url(u):
            parsed = await ingest_youtube(u, sdir)
        else:
            parsed = await ingest_webpage(u, sdir)
        rec = make_source_record(parsed, sid)
        staged.append(rec)
        added.append(rec)

    save_staged_sources(staged)
    return {"added": added, "sources": staged}


@router.post("/api/sources/text")
async def api_ingest_text(body: TextIngestBody) -> dict[str, Any]:
    if not body.content.strip():
        raise HTTPException(status_code=400, detail="文字內容不可為空")
    sid = f"src-{uuid.uuid4().hex[:8]}"
    sdir = os.path.join(STAGING_DIR, sid)
    parsed = ingest_plain_text(body.title, body.content, sdir)
    rec = make_source_record(parsed, sid)
    staged = load_staged_sources()
    staged.append(rec)
    save_staged_sources(staged)
    return {"added": [rec], "sources": staged}


@router.post("/api/sources/upload")
async def api_ingest_upload(
    file: UploadFile = File(...),
    note: str = Form(""),
) -> dict[str, Any]:
    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="上傳檔案內容為空")
    sid = f"src-{uuid.uuid4().hex[:8]}"
    sdir = os.path.join(STAGING_DIR, sid)
    parsed = await ingest_uploaded_file(
        file.filename or "upload.bin", raw_bytes, sdir, note=note
    )
    rec = make_source_record(parsed, sid)
    staged = load_staged_sources()
    staged.append(rec)
    save_staged_sources(staged)
    return {"added": [rec], "sources": staged}


@router.patch("/api/sources/{source_id}")
async def api_patch_source(source_id: str, body: SourcePatchBody) -> dict[str, Any]:
    staged = load_staged_sources()
    target = next((s for s in staged if s["id"] == source_id), None)
    if not target:
        raise HTTPException(status_code=404, detail="找不到指定來源")

    if body.title is not None:
        target["title"] = body.title.strip() or target["title"]
    if body.enabled is not None:
        target["enabled"] = body.enabled
    if body.content is not None:
        target["content"] = body.content
        target["charCount"] = len(body.content)
        target["estimatedSec"] = max(1, round(len(body.content) / 4.3))
        if target.get("status") == "partial" and len(body.content.strip()) >= 100:
            target["status"] = "ready"
            target["warning"] = ""
        ext_path = target.get("extractedPath")
        if ext_path:
            os.makedirs(os.path.dirname(ext_path), exist_ok=True)
            with open(ext_path, "w", encoding="utf-8") as mf:
                mf.write(body.content)

    save_staged_sources(staged)
    return {"source": target, "sources": staged}


@router.delete("/api/sources/{source_id}")
async def api_delete_source(source_id: str) -> dict[str, Any]:
    staged = load_staged_sources()
    kept = []
    for s in staged:
        if s["id"] == source_id:
            sdir = os.path.join(STAGING_DIR, source_id)
            if os.path.isdir(sdir):
                shutil.rmtree(sdir, ignore_errors=True)
        else:
            kept.append(s)
    save_staged_sources(kept)
    return {"sources": kept}


@router.delete("/api/sources")
async def api_clear_sources() -> dict[str, Any]:
    for s in load_staged_sources():
        sdir = os.path.join(STAGING_DIR, s["id"])
        if os.path.isdir(sdir):
            shutil.rmtree(sdir, ignore_errors=True)
    save_staged_sources([])
    return {"sources": []}


@router.get("/api/sources/{source_id}/raw")
async def api_source_raw(source_id: str) -> FileResponse:
    staged = load_staged_sources()
    target = next((s for s in staged if s["id"] == source_id), None)
    if not target or not target.get("originalPath") or not os.path.exists(target["originalPath"]):
        raise HTTPException(status_code=404, detail="找不到原始檔案")
    return FileResponse(target["originalPath"])


@router.get("/api/sources/{source_id}/media/{filename}")
async def api_source_media(source_id: str, filename: str) -> FileResponse:
    safe_name = os.path.basename(filename)
    if not safe_name or safe_name != filename or ".." in safe_name:
        raise HTTPException(status_code=400, detail="無效的圖片檔名")
    staged = load_staged_sources()
    target = next((s for s in staged if s["id"] == source_id), None)
    if not target:
        raise HTTPException(status_code=404, detail="找不到指定來源")
    imgs = target.get("extractedImages") or []
    hit = next((img for img in imgs if img.get("filename") == safe_name), None)
    img_path = hit.get("path") if hit else os.path.join(STAGING_DIR, source_id, "media", safe_name)
    if not img_path or not os.path.isfile(img_path):
        raise HTTPException(status_code=404, detail="找不到萃取出的圖片檔案")
    return FileResponse(img_path)
