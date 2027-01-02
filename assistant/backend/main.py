"""Backend Proxy (FastAPI) cho trợ lý giọng nói realtime.

Nhiệm vụ:
    1. Nhận audio PCM 16 kHz từ App qua WebSocket /ws/live.
    2. Chuyển tiếp lên Gemini Live API (native audio), nhận audio PCM 24 kHz về.
    3. Giữ bí mật API key (chỉ backend nắm giữ, App không bao giờ thấy).
    4. Thực thi Function Calling (bật/tắt thiết bị) trên server.
    5. Đẩy sự kiện JSON về App: cập nhật UI công tắc, trạng thái Orb, ngắt lời.

Giao thức WebSocket (App <-> Backend):
    App -> Backend:
        Binary frame : PCM 16 kHz, 16-bit, mono (được chuyển tiếp nguyên vẹn lên Gemini).
        Text frame   : JSON điều khiển, ví dụ {"type":"text","text":"..."} hoặc {"type":"interrupt"}.
    Backend -> App:
        Binary frame : PCM 24 kHz, 16-bit, mono (đầu ra giọng nói của Gemini).
        Text frame   : JSON sự kiện (xem các kiểu "type" bên dưới).

Cách chạy:
    cd realtime
    uvicorn backend.main:app --host 0.0.0.0 --port 8080
"""

from __future__ import annotations

import asyncio
import json
import logging
from pathlib import Path

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from google import genai
from google.genai import types

from backend.config import load_settings
from backend.gemini_live import GeminiSession, build_config
from backend.tools import FUNCTION_DECLARATIONS, execute_tool, get_room_state, get_states, sync_room_state

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s [live] %(message)s",
)
logger = logging.getLogger("live")

settings = load_settings()
CLIENT_DIR = Path(__file__).resolve().parent.parent / "client"

app = FastAPI(title="Realtime Voice Assistant Proxy")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/devices")
async def list_devices():
    """Trả trạng thái hiện tại của 4 đèn và rèm cửa."""
    return await get_states()


@app.get("/api/room")
async def get_room():
    """Trả toàn bộ trạng thái phòng (4 đèn, rèm cửa, điều hòa)."""
    return await get_room_state()


@app.websocket("/ws/live")
async def ws_live(ws: WebSocket):
    await ws.accept()

    if not settings.gemini_api_key:
        await ws.send_json({"type": "error", "message": "Thiếu GEMINI_API_KEY ở server."})
        await ws.close()
        return

    client = genai.Client(
        api_key=settings.gemini_api_key,
        http_options={"api_version": settings.api_version},
    )
    config = build_config(settings, FUNCTION_DECLARATIONS)

    try:
        async with GeminiSession(client, settings.model, config) as session:
            await ws.send_json({"type": "ready", "model": settings.model})
            await _run_pumps(ws, session)
    except WebSocketDisconnect:
        # App đóng kết nối -> kết thúc bình thường.
        pass
    except Exception as exc:  # noqa: BLE001
        try:
            await ws.send_json({"type": "error", "message": str(exc)})
        except Exception:  # noqa: BLE001
            pass
    finally:
        try:
            await ws.close()
        except Exception:  # noqa: BLE001
            pass


async def _run_pumps(ws: WebSocket, session: GeminiSession) -> None:
    """Chạy 2 luồng dữ liệu song song và dừng khi một bên kết thúc/lỗi."""
    tasks = [
        asyncio.create_task(_client_to_gemini(ws, session)),
        asyncio.create_task(_gemini_to_client(ws, session)),
    ]
    done, pending = await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)

    for t in pending:
        t.cancel()
    for t in pending:
        try:
            await t
        except (asyncio.CancelledError, Exception):  # noqa: BLE001
            pass

    for t in done:
        exc = t.exception()
        if exc is None or isinstance(exc, WebSocketDisconnect):
            continue
        raise exc


async def _client_to_gemini(ws: WebSocket, session: GeminiSession) -> None:
    """Nhận dữ liệu từ App và chuyển tiếp lên Gemini."""
    import time

    last_heartbeat = 0.0
    while True:
        msg = await ws.receive()
        kind = msg.get("type")

        if kind == "websocket.disconnect":
            raise WebSocketDisconnect()

        if kind == "websocket.receive":
            data = msg.get("bytes")
            if data is not None:
                # Binary frame = PCM 16 kHz -> chuyển tiếp thẳng lên Gemini.
                await session.send_audio(bytes(data))
                # Heartbeat: log 1 lần/giây để biết mic vẫn đang truyền dữ liệu.
                now = time.monotonic()
                if now - last_heartbeat >= 1.0:
                    last_heartbeat = now
                    logger.info("mic đang truyền audio (frame %d bytes)", len(data))
                continue

            text = msg.get("text")
            if text is not None:
                logger.info("App -> điều khiển: %s", text)
                await _handle_control(ws, session, text)


async def _handle_control(ws: WebSocket, session: GeminiSession, text: str) -> None:
    try:
        cmd = json.loads(text)
    except json.JSONDecodeError:
        return

    ctype = cmd.get("type")

    if ctype == "text":
        # Cho phép gửi text (gỡ lỗi hoặc fallback khi không có micro).
        await session.send_text(cmd.get("text", ""))
    elif ctype == "sync_state":
        # Đồng bộ khi người dùng thao tác tay trên Smart room control.
        await sync_room_state(devices=cmd.get("devices"), ac=cmd.get("ac"))
    elif ctype == "interrupt":
        # Ngắt lời "thật" xảy ra tự động khi người dùng nói đè lên Gemini (barge-in).
        # Ở đây chỉ phản hồi để client dọn bộ đệm phát (flush playback).
        await ws.send_json({"type": "interrupted"})


async def _gemini_to_client(ws: WebSocket, session: GeminiSession) -> None:
    """Nhận phản hồi từ Gemini và chuyển tiếp về App."""
    # Live SDK receive() chỉ đọc một model turn rồi kết thúc iterator.
    # Gọi lại để tiếp tục nhận những câu hỏi/lượt nói tiếp theo trong cùng session.
    end_requested = False
    while True:
        async for response in session.receive():
            # Gemini yêu cầu kết thúc phiên (rate limit / hết thời lượng phiên free tier).
            if response.go_away is not None:
                time_left = getattr(response.go_away, "time_left", None)
                logger.warning("Gemini gửi go_away (sắp đóng phiên), time_left=%s", time_left)
                await ws.send_json({"type": "go_away", "time_left": time_left})
                continue

            sc = response.server_content

            if sc is not None:
                # Ngắt lời (barge-in): yêu cầu App dừng phát và xóa hàng đợi.
                if getattr(sc, "interrupted", None) is True:
                    logger.info("bị ngắt lời (interrupted)")
                    await ws.send_json({"type": "interrupted"})

                # Transcript (phụ đề) người dùng và trợ lý.
                it = getattr(sc, "input_transcription", None)
                if it is not None and getattr(it, "text", None):
                    logger.info("USER : %s", it.text)
                    await ws.send_json({"type": "user_transcript", "text": it.text})

                ot = getattr(sc, "output_transcription", None)
                if ot is not None and getattr(ot, "text", None):
                    logger.info("MODEL: %s", ot.text)
                    await ws.send_json({"type": "assistant_transcript", "text": ot.text})

                # Audio đầu ra (PCM 24 kHz) và text (nếu có).
                mt = getattr(sc, "model_turn", None)
                if mt is not None:
                    for part in mt.parts:
                        inline = getattr(part, "inline_data", None)
                        if inline is not None and getattr(inline, "data", None):
                            await ws.send_bytes(inline.data)
                        elif getattr(part, "text", None):
                            await ws.send_json({"type": "assistant_text", "text": part.text})

                # Trạng thái phiên (IDLE = sẵn sàng nghe tiếp).
                ist = getattr(sc, "interaction_status", None)
                if ist is not None:
                    st = getattr(ist, "value", None) or str(ist)
                    logger.info("interaction_status=%s", st)
                    if st == "IDLE":
                        await ws.send_json({"type": "state", "state": "listening"})

                # Hết lượt trả lời -> trở về trạng thái lắng nghe.
                if getattr(sc, "turn_complete", None) is True:
                    logger.info("turn_complete (hết lượt)")
                    if end_requested:
                        await ws.send_json({"type": "session_ended"})
                        return
                    await ws.send_json({"type": "state", "state": "listening"})

            # Function calling: Gemini yêu cầu điều khiển thiết bị.
            if response.tool_call is not None:
                logger.info("TOOL CALL nhận được")
                function_responses = []
                for fc in response.tool_call.function_calls:
                    name = fc.name
                    if name == "ket_thuc_phien":
                        end_requested = True
                    args = dict(fc.args or {})
                    logger.info("  -> gọi %s(%s)", name, args)

                    result = await execute_tool(name, args)

                    # Đẩy sự kiện về App để cập nhật công tắc UI.
                    if result.get("event"):
                        await ws.send_json({"type": "action", **result["event"]})

                    function_responses.append(
                        types.FunctionResponse(
                            name=name,
                            id=getattr(fc, "id", None),
                            response={"result": result["result"]},
                        )
                    )

                await session.send_tool_response(function_responses=function_responses)
                logger.info("  -> đã gửi tool response")


# Phục vụ giao diện web (client/) tại "/".
# Lưu ý: phải mount sau khi đã khai báo route /ws/live.
app.mount("/", StaticFiles(directory=str(CLIENT_DIR), html=True), name="static")


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("backend.main:app", host=settings.host, port=settings.port, reload=True)
