"""Định nghĩa công cụ (Function Calling) và bộ điều khiển phòng khách sạn thông minh.

Đồng bộ 1-1 với màn hình Smart room control trên mobile app:
    - 4 đèn: main_light, bedside_left, bedside_right, ambient_light
    - Rèm cửa: curtains ('on' = mở, 'off' = đóng)
    - Điều hòa: power (bool), temperature (16.0..30.0°C, bước 0.5),
                operationMode ('cool'|'heat'|'fan'), fanSpeed ('low'|'medium'|'high'|'auto')
"""

from __future__ import annotations

import asyncio
from typing import Any, Dict, Optional

# 4 công tắc đèn + rèm cửa (đồng bộ với Smart room control trên mobile và client/app.js).
LIGHTS: Dict[str, str] = {
    "main_light": "Đèn chính",
    "bedside_left": "Đèn đầu giường trái",
    "bedside_right": "Đèn đầu giường phải",
    "ambient_light": "Đèn nền",
}

DEVICES: Dict[str, str] = {
    **LIGHTS,
    "curtains": "Rèm cửa",
}

VALID_MODES = ("cool", "heat", "fan")
VALID_FAN_SPEEDS = ("low", "medium", "high", "auto")

MODE_LABELS = {
    "cool": "làm lạnh",
    "heat": "sưởi ấm",
    "fan": "quạt gió",
}

FAN_LABELS = {
    "low": "nhẹ",
    "medium": "vừa",
    "high": "mạnh",
    "auto": "tự động",
}

# Trạng thái phòng (chia sẻ giữa các phiên, bảo vệ bằng lock).
_states: Dict[str, str] = {name: "off" for name in DEVICES}
_ac_state: Dict[str, Any] = {
    "power": True,
    "temperature": 21.0,
    "operationMode": "cool",
    "fanSpeed": "medium",
}
_lock = asyncio.Lock()

# Khai báo hàm cho Gemini Live API (định dạng function_declarations).
FUNCTION_DECLARATIONS = [
    {
        "name": "dieu_khien_thiet_bi",
        "description": (
            "Điều khiển 4 công tắc đèn hoặc rèm cửa trong phòng khách sạn. "
            "Dùng 'all_lights' khi người dùng muốn bật/tắt toàn bộ 4 đèn cùng lúc. "
            "Với rèm cửa ('curtains'): 'on' là mở rèm, 'off' là đóng rèm."
        ),
        "behavior": "BLOCKING",
        "parameters_json_schema": {
            "type": "object",
            "properties": {
                "ten_thiet_bi": {
                    "type": "string",
                    "enum": sorted([*DEVICES.keys(), "all_lights"]),
                    "description": (
                        "main_light (đèn chính), bedside_left (đèn đầu giường trái), "
                        "bedside_right (đèn đầu giường phải), ambient_light (đèn nền/trang trí), "
                        "all_lights (cả 4 đèn), curtains (rèm cửa)."
                    ),
                },
                "trang_thai": {
                    "type": "string",
                    "enum": ["on", "off"],
                    "description": "'on' (bật đèn / mở rèm) hoặc 'off' (tắt đèn / đóng rèm).",
                },
            },
            "required": ["ten_thiet_bi", "trang_thai"],
        },
    },
    {
        "name": "dieu_khien_dieu_hoa",
        "description": (
            "Điều khiển điều hòa trong phòng khách sạn: bật/tắt nguồn, đặt nhiệt độ "
            "(16 đến 30 độ C, bước 0.5), chọn chế độ (cool/heat/fan), "
            "và tốc độ quạt (low/medium/high/auto). Có thể truyền 1 hoặc nhiều tham số cùng lúc."
        ),
        "behavior": "BLOCKING",
        "parameters_json_schema": {
            "type": "object",
            "properties": {
                "power": {
                    "type": "boolean",
                    "description": "true để bật điều hòa, false để tắt điều hòa.",
                },
                "temperature": {
                    "type": "number",
                    "description": "Nhiệt độ mục tiêu từ 16 đến 30 (°C, bước 0.5).",
                },
                "operation_mode": {
                    "type": "string",
                    "enum": list(VALID_MODES),
                    "description": "'cool' (làm lạnh), 'heat' (sưởi ấm), 'fan' (quạt gió).",
                },
                "fan_speed": {
                    "type": "string",
                    "enum": list(VALID_FAN_SPEEDS),
                    "description": "'low' (nhẹ), 'medium' (vừa), 'high' (mạnh), 'auto' (tự động).",
                },
            },
        },
    },
    {
        "name": "kiem_tra_trang_thai_phong",
        "description": (
            "Kiểm tra trạng thái hiện tại của toàn bộ phòng: 4 đèn, rèm cửa và điều hòa "
            "(nguồn, nhiệt độ, chế độ, tốc độ quạt)."
        ),
        "behavior": "BLOCKING",
        "parameters_json_schema": {"type": "object", "properties": {}},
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


def _clamp_temperature(value: Any) -> Optional[float]:
    try:
        temp = float(value)
    except (TypeError, ValueError):
        return None
    temp = max(16.0, min(30.0, round(temp * 2) / 2))
    return temp


def _format_temp(value: float) -> str:
    return f"{int(value)}" if float(value).is_integer() else f"{value:.1f}"


def _describe_device_state(device: str, state: str) -> str:
    if device == "curtains":
        return "mở" if state == "on" else "đóng"
    return "bật" if state == "on" else "tắt"


def _describe_ac(ac: Dict[str, Any]) -> str:
    if not ac.get("power"):
        return "Điều hòa đang tắt"
    temp = _format_temp(ac["temperature"])
    mode = MODE_LABELS.get(ac["operationMode"], ac["operationMode"])
    fan = FAN_LABELS.get(ac["fanSpeed"], ac["fanSpeed"])
    return f"Điều hòa đang bật, {temp}°C, chế độ {mode}, quạt {fan}"


async def get_states() -> Dict[str, str]:
    """Trả về bản sao trạng thái 4 đèn và rèm cửa."""
    async with _lock:
        return dict(_states)


async def get_room_state() -> Dict[str, Any]:
    """Trả về toàn bộ trạng thái phòng (4 đèn, rèm cửa, điều hòa)."""
    async with _lock:
        return {
            "devices": dict(_states),
            "ac": dict(_ac_state),
        }


async def sync_room_state(
    devices: Optional[Dict[str, Any]] = None,
    ac: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """Đồng bộ trạng thái phòng khi người dùng thao tác tay trên giao diện mobile."""
    async with _lock:
        if isinstance(devices, dict):
            for key, value in devices.items():
                if key in DEVICES and value in ("on", "off"):
                    _states[key] = value
        if isinstance(ac, dict):
            if isinstance(ac.get("power"), bool):
                _ac_state["power"] = ac["power"]
            temp = _clamp_temperature(ac.get("temperature"))
            if temp is not None:
                _ac_state["temperature"] = temp
            mode = ac.get("operationMode")
            if mode in VALID_MODES:
                _ac_state["operationMode"] = mode
            fan = ac.get("fanSpeed")
            if fan in VALID_FAN_SPEEDS:
                _ac_state["fanSpeed"] = fan
        return {"devices": dict(_states), "ac": dict(_ac_state)}


async def execute_tool(name: str, args: Dict[str, Any]) -> Dict[str, Any]:
    """Thực thi một công cụ.

    Trả về dict gồm:
        "result": chuỗi phản hồi gửi lại cho Gemini,
        "event":  dict (hoặc None) sẽ được đẩy JSON về App để cập nhật UI.
    """
    args = args or {}

    if name == "kiem_tra_trang_thai_phong":
        room = await get_room_state()
        parts = [
            f"{DEVICES[k]} đang {_describe_device_state(k, v)}"
            for k, v in room["devices"].items()
        ]
        parts.append(_describe_ac(room["ac"]))
        return {"result": ". ".join(parts) + ".", "event": None}

    if name == "ket_thuc_phien":
        return {"result": "Đã yêu cầu kết thúc phiên.", "event": None}

    if name == "dieu_khien_dieu_hoa":
        changes = []
        async with _lock:
            if isinstance(args.get("power"), bool):
                _ac_state["power"] = args["power"]
                changes.append("bật điều hòa" if args["power"] else "tắt điều hòa")

            if "temperature" in args and args["temperature"] is not None:
                temp = _clamp_temperature(args["temperature"])
                if temp is None:
                    return {"result": "Nhiệt độ không hợp lệ (16 đến 30 độ C).", "event": None}
                _ac_state["temperature"] = temp
                # Nếu người dùng chỉnh nhiệt độ/chế độ/quạt mà chưa truyền power thì giữ nguyên trạng thái.
                changes.append(f"nhiệt độ {_format_temp(temp)}°C")

            mode = args.get("operation_mode")
            if mode is not None:
                if mode not in VALID_MODES:
                    return {"result": "Chế độ không hợp lệ (cool, heat, fan).", "event": None}
                _ac_state["operationMode"] = mode
                changes.append(f"chế độ {MODE_LABELS[mode]}")

            fan = args.get("fan_speed")
            if fan is not None:
                if fan not in VALID_FAN_SPEEDS:
                    return {"result": "Tốc độ quạt không hợp lệ (low, medium, high, auto).", "event": None}
                _ac_state["fanSpeed"] = fan
                changes.append(f"quạt {FAN_LABELS[fan]}")

            snapshot = dict(_ac_state)

        if not changes:
            return {"result": _describe_ac(snapshot) + ".", "event": None}

        message = "Đã cập nhật: " + ", ".join(changes) + "."
        event = {"kind": "ac", "ac": snapshot, "summary": "Điều hòa · " + ", ".join(changes)}
        return {"result": message, "event": event}

    if name != "dieu_khien_thiet_bi":
        return {"result": f"Không hỗ trợ công cụ: {name}", "event": None}

    device = args.get("ten_thiet_bi")
    state = args.get("trang_thai")

    if state not in ("on", "off"):
        return {"result": "Trạng thái phải là 'on' hoặc 'off'.", "event": None}

    if device == "all_lights":
        async with _lock:
            for key in LIGHTS:
                _states[key] = state
            updated = {key: state for key in LIGHTS}
        action_word = "bật" if state == "on" else "tắt"
        message = f"Đã {action_word} tất cả đèn."
        event = {"kind": "devices", "devices": updated, "label": "Tất cả đèn", "state": state}
        return {"result": message, "event": event}

    if device not in DEVICES:
        return {"result": f"Không tìm thấy thiết bị '{device}'.", "event": None}

    async with _lock:
        _states[device] = state

    # TODO: gọi thiết bị thật ở đây (MQTT / Home Assistant / Smart HVAC REST API...).
    label = DEVICES[device]
    action_word = _describe_device_state(device, state)
    message = f"Đã {action_word} {label}."
    event = {"kind": "device", "device": device, "label": label, "state": state}
    return {"result": message, "event": event}
