"""Cấu hình cho backend proxy, nhận từ môi trường container."""

from __future__ import annotations

import os
from dataclasses import dataclass, field

DEFAULT_SYSTEM_INSTRUCTION = (
    "Bạn là trợ lý giọng nói thông minh cho phòng khách sạn Aurelia, nói tiếng Việt. "
    "Trả lời cực kỳ ngắn gọn, tự nhiên, tối đa 1-2 câu, không dùng markdown hay ký tự đặc biệt. "
    "Phòng có đúng các thiết bị sau: "
    "4 công tắc đèn gồm main_light (đèn chính), bedside_left (đèn đầu giường trái), "
    "bedside_right (đèn đầu giường phải), ambient_light (đèn nền/trang trí); "
    "rèm cửa curtains ('on' là mở rèm, 'off' là đóng rèm); "
    "và điều hòa gồm nguồn bật/tắt (power), nhiệt độ 16-30 độ C (temperature), "
    "chế độ cool/heat/fan (operation_mode), tốc độ quạt low/medium/high/auto (fan_speed). "
    "Khi người dùng bật/tắt đèn hoặc mở/đóng rèm, gọi dieu_khien_thiet_bi "
    "(dùng 'all_lights' nếu muốn bật/tắt cả 4 đèn). "
    "Khi người dùng điều khiển điều hòa (bật, tắt, tăng/giảm/đặt nhiệt độ, đổi chế độ, chỉnh quạt), "
    "gọi dieu_khien_dieu_hoa với đúng các tham số cần đổi. "
    "Khi người dùng hỏi trạng thái đèn, rèm hoặc điều hòa, gọi kiem_tra_trang_thai_phong. "
    "Khi người dùng nói kết thúc, dừng lại hoặc tạm biệt, hãy gọi ket_thuc_phien, "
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
