"""Kết nối Gemini Live API (native audio) qua google-genai SDK.

Định dạng audio (đã xác nhận theo tài liệu chính thức):
    - Input : raw 16-bit PCM, 16 kHz, little-endian, mono.
    - Output: raw 16-bit PCM, 24 kHz, little-endian, mono.

Backend chỉ chuyển tiếp (proxy) đúng định dạng trên nên không cần resample.
"""

from __future__ import annotations

from typing import Dict, List

from google import genai
from google.genai import types

INPUT_MIME = "audio/pcm;rate=16000"


class GeminiSession:
    """Bọc phiên Live API để dùng trong backend một cách gọn gàng."""

    def __init__(self, client: genai.Client, model: str, config: Dict):
        self._client = client
        self._model = model
        self._config = config
        self._ctx = None
        self._session = None

    async def __aenter__(self) -> "GeminiSession":
        self._ctx = self._client.aio.live.connect(model=self._model, config=self._config)
        self._session = await self._ctx.__aenter__()
        return self

    async def __aexit__(self, exc_type, exc, tb) -> None:
        if self._ctx is not None:
            await self._ctx.__aexit__(exc_type, exc, tb)

    async def send_audio(self, pcm: bytes) -> None:
        """Gửi một khối PCM 16 kHz từ client lên Gemini."""
        await self._session.send_realtime_input(
            audio=types.Blob(data=pcm, mime_type=INPUT_MIME)
        )

    async def send_text(self, text: str) -> None:
        """Gửi văn bản (hữu ích cho việc gỡ lỗi / fallback khi không có micro)."""
        await self._session.send_realtime_input(text=text)

    async def send_tool_response(self, function_responses: List[types.FunctionResponse]) -> None:
        """Gửi kết quả thực thi công cụ về cho Gemini."""
        await self._session.send_tool_response(function_responses=function_responses)

    def receive(self):
        """Trả về async iterator các LiveServerMessage từ Gemini."""
        return self._session.receive()


def build_config(settings, function_declarations: List[Dict]) -> Dict:
    """Tạo cấu hình LiveConnectConfig (dạng dict để SDK tự chuyển đổi)."""
    return {
        # Chỉ nhận audio (native speech-to-speech), không cần text.
        "response_modalities": ["AUDIO"],
        # Giọng đọc + ngôn ngữ (tiếng Việt).
        "speech_config": {
            "voice_config": {
                "prebuilt_voice_config": {"voice_name": settings.voice_name},
            },
            "language_code": settings.language_code,
        },
        # Chỉ dẫn hệ thống cho trợ lý.
        "system_instruction": {
            "parts": [{"text": settings.system_instruction}],
        },
        # Công cụ (function calling) cho điều khiển thiết bị.
        "tools": [{"function_declarations": function_declarations}],
        # Bật transcript 2 chiều để backend đẩy văn bản về App (hiển thị phụ đề).
        "input_audio_transcription": {},
        "output_audio_transcription": {},
    }
