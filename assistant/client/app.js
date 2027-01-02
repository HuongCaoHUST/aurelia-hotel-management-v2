// Logic phía client: kết nối WebSocket /ws/live, thu/phát audio realtime,
// cập nhật giao diện (Orb, transcript, công tắc thiết bị).
// Có auto-reconnect khi phiên bị server (Gemini) đóng bất ngờ.

const DEVICES = [
  { id: 'main_light', label: 'Đèn chính' },
  { id: 'bedside_left', label: 'Đèn đầu giường trái' },
  { id: 'bedside_right', label: 'Đèn đầu giường phải' },
  { id: 'ambient_light', label: 'Đèn nền' },
  { id: 'curtains', label: 'Rèm cửa' },
];

const orb = document.getElementById('orb');
const orbLabel = document.getElementById('orbLabel');
const statusText = document.getElementById('statusText');
const userText = document.getElementById('userText');
const assistantText = document.getElementById('assistantText');
const interruptBtn = document.getElementById('interruptBtn');
const deviceList = document.getElementById('deviceList');

let ws = null;
let audioCtx = null;
let micStream = null;
let captureNode = null;
let playbackNode = null;
let running = false;      // người dùng đang trong phiên
let manualStop = false;   // người dùng chủ động dừng (không reconnect)
let retryCount = 0;
let endTimer = null;
let pendingSyncState = null;

// ---- Trạng thái Orb ----
const ORB_LABELS = {
  idle: 'Bấm để bắt đầu',
  listening: 'Đang nghe...',
  thinking: 'Đang nghĩ...',
  speaking: 'Đang nói...',
};

const params = new URLSearchParams(location.search);
const isEmbedded = params.get('embed') === '1';
if (isEmbedded) {
  document.body.classList.add('embedded');
}

function emitToNative(payload) {
  if (!window.ReactNativeWebView || typeof window.ReactNativeWebView.postMessage !== 'function') {
    return;
  }
  try {
    window.ReactNativeWebView.postMessage(JSON.stringify(payload));
  } catch (e) {
    console.warn('Không gửi được sự kiện về app:', e);
  }
}

function setStatus(text) {
  statusText.textContent = text;
  emitToNative({ type: 'status', text });
}

function setState(state) {
  orb.className = 'orb ' + (state || '');
  orbLabel.textContent = ORB_LABELS[state] || ORB_LABELS.idle;
  orb.setAttribute('aria-label', orbLabel.textContent);
  emitToNative({ type: 'state', state: state || 'idle' });
}

// ---- Công tắc thiết bị ----
function renderDevices() {
  deviceList.innerHTML = '';
  for (const d of DEVICES) {
    const row = document.createElement('div');
    row.className = 'device-row';

    const name = document.createElement('span');
    name.className = 'device-name';
    name.textContent = d.label;

    const toggle = document.createElement('label');
    toggle.className = 'switch';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.dataset.device = d.id;
    const slider = document.createElement('span');
    slider.className = 'slider';
    toggle.appendChild(input);
    toggle.appendChild(slider);

    row.appendChild(name);
    row.appendChild(toggle);
    deviceList.appendChild(row);
  }
}

function setDeviceState(deviceId, state) {
  const input = document.querySelector(`input[data-device="${deviceId}"]`);
  if (input) input.checked = state === 'on';
}

async function loadDeviceStates() {
  try {
    const res = await fetch('/assistant/api/room');
    if (res.ok) {
      const room = await res.json();
      const states = room.devices || {};
      for (const [id, state] of Object.entries(states)) setDeviceState(id, state);
      emitToNative({ type: 'room_state', devices: states, ac: room.ac || null });
      return;
    }
    const fallback = await fetch('/assistant/api/devices');
    const states = await fallback.json();
    for (const [id, state] of Object.entries(states)) setDeviceState(id, state);
    emitToNative({ type: 'devices', states });
  } catch (e) {
    console.warn('Không lấy được trạng thái phòng:', e);
  }
}

// ---- Xử lý sự kiện JSON từ backend ----
function handleEvent(evt) {
  console.log('[event]', evt.type, evt);
  switch (evt.type) {
    case 'ready':
      setStatus('Đã kết nối: ' + (evt.model || 'gemini-live-1'));
      retryCount = 0;
      setState('listening');
      emitToNative({ type: 'ready', model: evt.model || 'gemini-live-1' });
      break;
    case 'state':
      if (evt.state === 'listening') setState('listening');
      break;
    case 'user_transcript':
      if (evt.text) {
        userText.textContent = evt.text;
        emitToNative({ type: 'user_transcript', text: evt.text });
      }
      setState('thinking');
      break;
    case 'assistant_transcript':
      if (evt.text) {
        assistantText.textContent = evt.text;
        emitToNative({ type: 'assistant_transcript', text: evt.text });
      }
      setState('speaking');
      break;
    case 'assistant_text':
      if (evt.text) {
        assistantText.textContent = evt.text;
        emitToNative({ type: 'assistant_text', text: evt.text });
      }
      break;
    case 'action':
      // Cập nhật công tắc UI khi backend thực thi function calling.
      if (evt.kind === 'ac' && evt.ac) {
        emitToNative({ type: 'action', kind: 'ac', ac: evt.ac, summary: evt.summary });
      } else if (evt.kind === 'devices' && evt.devices) {
        for (const [id, state] of Object.entries(evt.devices)) setDeviceState(id, state);
        emitToNative({
          type: 'action',
          kind: 'devices',
          devices: evt.devices,
          label: evt.label,
          state: evt.state,
        });
      } else {
        setDeviceState(evt.device, evt.state);
        emitToNative({
          type: 'action',
          kind: 'device',
          device: evt.device,
          label: evt.label,
          state: evt.state,
        });
      }
      break;
    case 'interrupted':
      // Dọn hàng đợi phát khi bị ngắt lời.
      if (playbackNode) playbackNode.port.postMessage({ type: 'clear' });
      setState('listening');
      emitToNative({ type: 'interrupted' });
      break;
    case 'go_away':
      // Gemini chủ động kết thúc phiên (rate limit / hết thời lượng).
      setStatus(
        'Gemini kết thúc phiên (time_left: ' + (evt.time_left || '?') + '). Đang nối lại...'
      );
      console.warn('Gemini go_away, time_left=', evt.time_left);
      emitToNative({ type: 'go_away', time_left: evt.time_left });
      break;
    case 'session_ended':
      // Đóng mic/kết nối sau khi câu chào kết thúc có thời gian phát ra loa.
      manualStop = true;
      if (ws) {
        const endingSocket = ws;
        ws = null;
        endingSocket.onclose = null;
        endingSocket.close();
      }
      setState('thinking');
      setStatus('Đang kết thúc...');
      emitToNative({ type: 'session_ended' });
      endTimer = setTimeout(() => {
        running = false;
        teardownAudio();
        setState('idle');
        interruptBtn.disabled = true;
        setStatus('Đã kết thúc');
        emitToNative({ type: 'session_stopped', reason: 'ended' });
      }, 1800);
      break;
    case 'error':
      setStatus('Lỗi: ' + evt.message);
      console.error('Backend error:', evt.message);
      emitToNative({ type: 'error', message: evt.message });
      break;
  }
}

// ---- Audio (thiết lập 1 lần, dùng lại khi reconnect) ----
async function setupAudio() {
  if (audioCtx) return; // đã có sẵn

  audioCtx = new AudioContext();
  await audioCtx.audioWorklet.addModule('/assistant/audio-worklet.js');

  micStream = await navigator.mediaDevices.getUserMedia({
    audio: {
      channelCount: 1,
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    },
  });

  const source = audioCtx.createMediaStreamSource(micStream);
  captureNode = new AudioWorkletNode(audioCtx, 'pcm-capture-processor');
  captureNode.port.onmessage = (e) => {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(e.data); // ArrayBuffer PCM 16 kHz
    }
  };

  // Giữ capture node "sống" trong graph mà không phát lại ra loa.
  const mute = audioCtx.createGain();
  mute.gain.value = 0;
  source.connect(captureNode);
  captureNode.connect(mute).connect(audioCtx.destination);

  playbackNode = new AudioWorkletNode(audioCtx, 'pcm-playback-processor', {
    outputChannelCount: [1],
  });
  playbackNode.connect(audioCtx.destination);

  console.log('Audio đã sẵn sàng (mic 16kHz, loa 24kHz)');
}

function teardownAudio() {
  if (micStream) micStream.getTracks().forEach((t) => t.stop());
  if (audioCtx) audioCtx.close();
  micStream = null;
  audioCtx = null;
  captureNode = null;
  playbackNode = null;
}

// ---- Kết nối WebSocket ----
function connect() {
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  ws = new WebSocket(`${proto}://${location.host}/assistant/ws/live`);
  ws.binaryType = 'arraybuffer';

  ws.onopen = () => {
    console.log('WebSocket đã mở');
    if (pendingSyncState) {
      ws.send(JSON.stringify({ type: 'sync_state', ...pendingSyncState }));
      pendingSyncState = null;
    }
    setState('listening');
  };

  ws.onmessage = (evt) => {
    if (typeof evt.data === 'string') {
      handleEvent(JSON.parse(evt.data));
    } else if (evt.data instanceof ArrayBuffer) {
      playbackNode.port.postMessage(evt.data, [evt.data]);
      setState('speaking');
    }
  };

  ws.onerror = (e) => {
    console.error('WebSocket error', e);
  };

  ws.onclose = (evt) => {
    console.log('WebSocket đóng, code=', evt.code, 'manualStop=', manualStop);
    ws = null;
    if (manualStop) {
      setState('idle');
      setStatus('Đã dừng');
      return;
    }
    // Bị server đóng bất ngờ -> thử nối lại.
    retryCount++;
    if (retryCount > 5) {
      setStatus('Không nối lại được. Bấm Orb để thử lại.');
      setState('idle');
      emitToNative({ type: 'error', message: 'Không nối lại được. Vui lòng thử lại.' });
      return;
    }
    setStatus(`Phiên bị đóng, đang nối lại (lần ${retryCount})...`);
    setState('thinking');
    setTimeout(() => {
      if (!manualStop) connect();
    }, 800);
  };
}

// ---- Vòng đời phiên ----
async function startSession() {
  if (running) return;
  if (endTimer) clearTimeout(endTimer);
  endTimer = null;
  running = true;
  manualStop = false;
  retryCount = 0;

  try {
    await setupAudio();
    await audioCtx.resume();
  } catch (err) {
    const message = 'Không truy cập được micro: ' + err.message;
    setStatus(message);
    emitToNative({ type: 'error', message });
    console.error(err);
    running = false;
    return;
  }

  connect();
  setState('listening');
  interruptBtn.disabled = false;
  emitToNative({ type: 'session_started' });
}

function stopSession() {
  if (endTimer) clearTimeout(endTimer);
  endTimer = null;
  manualStop = true;
  running = false;

  if (ws) {
    ws.onclose = null; // tránh trigger reconnect
    try { ws.close(); } catch (e) {}
    ws = null;
  }
  teardownAudio();
  setState('idle');
  interruptBtn.disabled = true;
  setStatus('Chưa kết nối');
  emitToNative({ type: 'session_stopped', reason: 'manual' });
}

function triggerInterrupt() {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ type: 'interrupt' }));
  }
  if (playbackNode) playbackNode.port.postMessage({ type: 'clear' });
  setState('listening');
  emitToNative({ type: 'interrupted' });
}

function sendText(text) {
  if (!text || !ws || ws.readyState !== WebSocket.OPEN) return;
  ws.send(JSON.stringify({ type: 'text', text: String(text) }));
}

function syncState(state) {
  if (!state || typeof state !== 'object') return;
  if (state.devices && typeof state.devices === 'object') {
    for (const [id, val] of Object.entries(state.devices)) setDeviceState(id, val);
  }
  const payload = { devices: state.devices, ac: state.ac };
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ type: 'sync_state', ...payload }));
  } else {
    pendingSyncState = payload;
  }
}

window.AureliaAssistant = {
  start: startSession,
  stop: stopSession,
  interrupt: triggerInterrupt,
  sendText,
  syncState,
  isRunning: () => running,
};

// ---- Gắn sự kiện ----
orb.addEventListener('click', () => {
  if (!running) startSession();
  else stopSession();
});
orb.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    orb.click();
  }
});

interruptBtn.addEventListener('click', triggerInterrupt);

renderDevices();
loadDeviceStates();
setState('idle');
emitToNative({ type: 'bridge_ready', embedded: isEmbedded });

// The hotel app opens this page with ?start=1. Reuse the normal session helper
// so the same microphone, audio graph, and Gemini WebSocket setup are used.
if (params.get('start') === '1') {
  setStatus('Đang khởi động Gemini Live...');
  startSession();
}
