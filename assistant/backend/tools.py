"""Định nghĩa công cụ (Function Calling) và bộ điều khiển thiết bị nhà thông minh.

Luồng xử lý:
    Gemini gửi tool_call  ->  execute_tool() chạy trên backend (giữ an toàn, không lộ API key
    của Home Assistant/MQTT ra client)  ->  trả "result" cho Gemini + "event" để đẩy JSON về App.

Muốn điều khiển thiết bị THẬT (ESP32, Home Assistant, MQTT, REST...), chỉ cần bổ sung
logic gọi API trong hàm execute_tool() tại khối TODO bên dưới.
"""

from __future__ import annotations

import asyncio
from typing import Any, Dict

# Danh mục thiết bị hỗ trợ (đồng bộ với danh sách ở client/app.js).
DEVICES: Dict[str, str] = {
    "den_phong_khach": "Đèn phòng khách",
    "den_ngu": "Đèn phòng ngủ",
    "dieu_hoa": "Điều hòa",
    "quat": "Quạt",
}

# Trạng thái thiết bị (chia sẻ giữa các phiên, bảo vệ bằng lock).
_states: Dict[str, str] = {name: "off" for name in DEVICES}
_lock = asyncio.Lock()

# Khai báo hàm cho Gemini (định dạng function_declarations).
FUNCTION_DECLARATIONS = [
    {
        "name": "dieu_khien_thiet_bi",
        "description": (
            "Bật hoặc tắt một thiết bị thông minh trong nhà. "
            "Dùng khi người dùng yêu cầu điều khiển đèn, điều hòa, quạt..."
        ),
        "behavior": "BLOCKING",
        "parameters_json_schema": {
            "type": "object",
            "properties": {
                "ten_thiet_bi": {
                    "type": "string",
                    "enum": sorted(DEVICES.keys()),
                    "description": "Tên định danh của thiết bị cần điều khiển.",
                },
                "trang_thai": {
                    "type": "string",
                    "enum": ["on", "off"],
                    "description": "Trạng thái mong muốn: 'on' (bật) hoặc 'off' (tắt).",
                },
            },
            "required": ["ten_thiet_bi", "trang_thai"],
        },
    },
    {
        "name": "kiem_tra_trang_thai_thiet_bi",
        "description": "Kiểm tra thiết bị đang bật hay tắt khi người dùng hỏi trạng thái.",
        "behavior": "BLOCKING",
        "parameters_json_schema": {
            "type": "object",
            "properties": {
                "ten_thiet_bi": {
                    "type": "string",
                    "enum": sorted(DEVICES.keys()),
                    "description": "Tên định danh thiết bị cần kiểm tra.",
                }
            },
            "required": ["ten_thiet_bi"],
        },
    },
    {
        "name": "ket_thuc_phien",
        "description": (
            "Kết thúc phiên trợ lý khi người dùng nói muốn dừng, kết thúc, tạm biệt "
            "hoặc không muốn tiếp tục trò chuyện."
        ),
        "behavior": "BLOCKING",
        "parameters_json_schema": {"type": "object", "properties": {}},
    },
]


async def get_states() -> Dict[str, str]:
    """Trả về bản sao trạng thái hiện tại của tất cả thiết bị."""
    async with _lock:
        return dict(_states)


async def execute_tool(name: str, args: Dict[str, Any]) -> Dict[str, Any]:
    """Thực thi một công cụ.

    Trả về dict gồm:
        "result": chuỗi phản hồi gửi lại cho Gemini,
        "event":  dict (hoặc None) sẽ được đẩy JSON về App để cập nhật UI.
    """
    if name == "kiem_tra_trang_thai_thiet_bi":
        device = (args or {}).get("ten_thiet_bi")
        if device not in DEVICES:
            return {"result": f"Không tìm thấy thiết bị '{device}'.", "event": None}
        async with _lock:
            state = _states[device]
        return {"result": f"{DEVICES[device]} hiện đang {'bật' if state == 'on' else 'tắt'}.", "event": None}

    if name == "ket_thuc_phien":
        return {"result": "Đã yêu cầu kết thúc phiên.", "event": None}

    if name != "dieu_khien_thiet_bi":
        return {"result": f"Không hỗ trợ công cụ: {name}", "event": None}

    args = args or {}
    device = args.get("ten_thiet_bi")
    state = args.get("trang_thai")

    if device not in DEVICES:
        return {"result": f"Không tìm thấy thiết bị '{device}'.", "event": None}
    if state not in ("on", "off"):
        return {"result": "Trạng thái phải là 'on' hoặc 'off'.", "event": None}

    async with _lock:
        _states[device] = state

    # TODO: gọi thiết bị thật ở đây.
    #   Ví dụ MQTT:   await mqtt.publish(f"home/{device}/set", state)
    #   Ví dụ REST:   await httpx.post(f"http://esp32.local/{device}", json={"state": state})

    label = DEVICES[device]
    message = f"Đã {'bật' if state == 'on' else 'tắt'} {label}."
    event = {"device": device, "label": label, "state": state}
    return {"result": message, "event": event}
