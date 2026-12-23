"""
Tech Explainer Studio Workbench — Pydantic 請求模型定義
"""

from __future__ import annotations

from typing import Any

from pydantic import BaseModel, Field


class BridgeRegisterBody(BaseModel):
    lsAddress: str
    csrfToken: str
    projectId: str = ""


class UrlIngestBody(BaseModel):
    url: str


class TextIngestBody(BaseModel):
    title: str = ""
    content: str


class SourcePatchBody(BaseModel):
    title: str | None = None
    content: str | None = None
    enabled: bool | None = None


class CreateJobBody(BaseModel):
    prompt: str = ""
    episodeId: str = ""
    sourceIds: list[str] = Field(default_factory=list)
    sourceMode: str = "rewrite"
    durationPreset: str = "auto"
    customDurationSec: int | None = None
    tonePreset: str = "popular"
    visualStylePreset: str = "mixed"
    model: str = "flash"
    themeName: str = "innoluxDark"
    voice: str = "zh-TW-HsiaoChenNeural"
    rate: str = "+10%"
    channelName: str = "YuKai AI影片"
    autoRenderMp4: bool = False
    clearStagedAfterSubmit: bool = True
    overwriteExisting: bool = False
    requireStoryboardReview: bool = True


class StoryboardSaveBody(BaseModel):
    title: str = ""
    beats: list[dict[str, Any]] = Field(default_factory=list)


class StoryboardRegenerateBody(BaseModel):
    feedback: str = ""
    storyboard: StoryboardSaveBody | None = None


class StoryboardRegenerateBeatBody(BaseModel):
    beatIndex: int
    instruction: str = ""
    storyboard: StoryboardSaveBody | None = None


class StoryboardApproveBody(BaseModel):
    storyboard: StoryboardSaveBody | None = None


class UpdateScriptBody(BaseModel):
    script: dict[str, Any]
    forceAllVoices: bool = False
    onlyBeats: list[str] | None = None


class PatchVisualsBody(BaseModel):
    title: str | None = None
    beats: list[dict[str, Any]]


class RegenerateBeatVisualBody(BaseModel):
    targetType: str
    narration: str
    visualBrief: str = ""
    episodeTitle: str = ""


class RegenerateBeatVisualBriefBody(BaseModel):
    narration: str
    visualType: str = ""
    episodeTitle: str = ""


class RegenerateBeatNarrationBody(BaseModel):
    visual: dict[str, Any]
    instruction: str = ""
    currentNarration: str = ""
    prevNarration: str = ""
    nextNarration: str = ""
    chapterTitle: str = ""
    episodeTitle: str = ""


class ReviseEpisodeBody(BaseModel):
    instruction: str
    model: str = "flash"


class RenderEpisodeBody(BaseModel):
    variant: str = "full"
    qualityPreset: str = "high"
    concurrencyMode: str = "auto"
    themeName: str = "innoluxDark"
    channelName: str = "YuKai AI影片"
    showProgressBar: bool = True
    enableVoiceover: bool = True
    enableSfx: bool = True
    bgmTrack: str = "none"
    bgmVolume: float = 0.1


class StillFrameBody(BaseModel):
    frame: int = 0
    variant: str = "full"
    themeName: str = "innoluxDark"
    channelName: str = "YuKai AI影片"
    showProgressBar: bool = True


class ExportPptxBody(BaseModel):
    mode: str = "screenshot"  # screenshot | agent_innolux
    includeSubtitles: bool = False
    includeBeatStills: bool = False
    themeName: str = "innoluxDark"
    channelName: str = "YuKai AI影片"
    showProgressBar: bool = True


class FromTemplateBody(BaseModel):
    title: str = "功能教學示範"
    episodeId: str = ""
    themeName: str = "innoluxDark"
    channelName: str = "YuKai AI影片"
    voice: str = "zh-TW-HsiaoChenNeural"
    rate: str = "+10%"
    script: dict[str, Any]


class OpenPathBody(BaseModel):
    target: str = "out"


class AiConfigBody(BaseModel):
    provider: str = "antigravity"
    localBaseUrl: str = "http://127.0.0.1:11434/v1"
    localModel: str = "qwen2.5:14b"
    localApiKey: str = "ollama"
    innoluxApiKey: str = ""
    innoluxModel: str = "gemini-3-flash-preview"
    openaiBaseUrl: str = "https://api.openai.com/v1"
    openaiApiKey: str = ""
    openaiModel: str = "gpt-4o-mini"
    ttsProvider: str = "edge"
    ttsBaseUrl: str = "http://127.0.0.1:8880/v1"
    ttsApiKey: str = ""
    ttsModel: str = "kokoro"
    ttsVoice: str = "zf_xiaoxiao"
    innoluxTtsEndpoint: str = "http://innoai.cminl.oa/agency/proxy/google/v1beta/models/gemini-3.1-flash-tts-preview:generateContent"
    innoluxTtsApiKey: str = ""
    innoluxTtsVoice: str = "Kore"
    ttsOfflineVoice: str = ""
    ttsFallbackOffline: str = "true"
    defaultChannelName: str = "YuKai AI影片"
    outputDir: str = "out"
