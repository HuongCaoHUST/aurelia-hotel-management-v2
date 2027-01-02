"""Cấu hình cho backend proxy, nhận từ môi trường container."""

from __future__ import annotations

import os
from dataclasses import dataclass, field

DEFAULT_SYSTEM_INSTRUCTION = (
    "Bạn là trợ lý giọng nói thông minh cho ngôi nhà, nói tiếng Việt. "
    "Trả lời cực kỳ ngắn gọn, tự nhiên, tối đa 1-2 câu, "
    "không dùng markdown hay ký tự đặc biệt. "
    "Khi người dùng yêu cầu bật/tắt thiết bị (đèn, điều hòa, quạt...), "
    "hãy gọi hàm dieu_khien_thiet_bi với đúng tên thiết bị và trạng thái 'on'/'off'. "
    "Khi người dùng hỏi thiết bị đang bật hay tắt, hãy gọi hàm kiem_tra_trang_thai_thiet_bi. "
    "Khi người dùng nói kết thúc, dừng lại hoặc tạm biệt, hãy gọi hàm ket_thuc_phien, "
    "nói lời chào kết thúc thật ngắn rồi kết thúc phiên. "
    "Giữ giọng thân thiện, lịch sự."
)


@dataclass
class Settings:
    gemini_api_key: str = field(default_factory=lambda: os.getenv("GEMINI_API_KEY", ""))
    model: str = field(default_factory=lambda: os.getenv("GEMINI_MODEL", "gemini-live-1"))
    api_version: str = field(default_factory=lambda: os.getenv("GEMINI_API_VERSION", "v1beta"))
    voice_name: str = field(default_factory=lambda: os.getenv("VOICE_NAME", "Zephyr"))
    language_code: str = field(default_factory=lambda: os.getenv("LANGUAGE_CODE", "vi-VN"))
    host: str = field(default_factory=lambda: os.getenv("HOST", "0.0.0.0"))
    port: int = field(default_factory=lambda: int(os.getenv("PORT", "8080")))
    system_instruction: str = field(
        default_factory=lambda: os.getenv("SYSTEM_INSTRUCTION", DEFAULT_SYSTEM_INSTRUCTION)
    )


def load_settings() -> Settings:
    return Settings()
