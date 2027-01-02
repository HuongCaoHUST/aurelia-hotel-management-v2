// AudioWorklet: chuyển đổi tốc độ mẫu giữa thiết bị (AudioContext) và Gemini.
//
//  - PCMCaptureProcessor  : hạ mẫu từ tốc độ AudioContext (vd 48kHz) -> 16kHz,
//                           xuất Int16 PCM little-endian (định dạng Gemini input).
//  - PCMPlaybackProcessor : nâng mẫu từ 24kHz (Gemini output) -> tốc độ AudioContext,
//                           nhận Int16 PCM và phát liên tục.

// ---------------------------------------------------------------
// Thu mic -> 16 kHz PCM
// ---------------------------------------------------------------
class PCMCaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.targetRate = 16000;
    this.pos = 0; // vị trí phân số trong luồng nguồn (mẫu của AudioContext)
  }

  process(inputs) {
    const channel = inputs[0] && inputs[0][0];
    if (!channel || channel.length === 0) return true;

    const step = sampleRate / this.targetRate; // ví dụ 48000/16000 = 3
    const out = [];

    // Resample bằng "nearest-neighbor" (đủ tốt cho giọng nói, độ trễ thấp).
    while (this.pos < channel.length) {
      out.push(channel[Math.floor(this.pos)]);
      this.pos += step;
    }
    this.pos -= channel.length;

    // Float32 [-1,1] -> Int16 little-endian.
    const pcm = new Int16Array(out.length);
    for (let i = 0; i < out.length; i++) {
      let s = out[i];
      if (s > 1) s = 1;
      else if (s < -1) s = -1;
      pcm[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }

    if (pcm.length > 0) {
      // Chuyển quyền sở hữu buffer sang main thread (zero-copy).
      this.port.postMessage(pcm.buffer, [pcm.buffer]);
    }
    return true;
  }
}

// ---------------------------------------------------------------
// Phát 24 kHz PCM (ring buffer + resample lên tốc độ AudioContext)
// ---------------------------------------------------------------
class PCMPlaybackProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.srcRate = 24000;
    this.buf = new Float32Array(this.srcRate * 8); // ring buffer 8 giây
    this.head = 0; // chỉ số mẫu cũ nhất
    this.tail = 0; // chỉ số ghi tiếp theo
    this.count = 0; // số mẫu đang có
    this.pos = 0; // vị trí đọc phân số (đơn vị mẫu nguồn 24kHz)

    this.port.onmessage = (e) => {
      const d = e.data;
      if (d && d.type === 'clear') {
        // Dùng khi bị ngắt lời: xóa toàn bộ hàng đợi phát.
        this.head = this.tail = this.count = 0;
        this.pos = 0;
        return;
      }
      // d là ArrayBuffer chứa Int16 PCM 24 kHz.
      const pcm = new Int16Array(d);
      for (let i = 0; i < pcm.length; i++) {
        if (this.count === this.buf.length) {
          // Tràn buffer -> bỏ mẫu cũ nhất.
          this.head = (this.head + 1) % this.buf.length;
          this.count--;
        }
        this.buf[this.tail] = pcm[i] / 32768;
        this.tail = (this.tail + 1) % this.buf.length;
        this.count++;
      }
    };
  }

  process(_, outputs) {
    const out = outputs[0][0];
    const step = this.srcRate / sampleRate; // ví dụ 24000/48000 = 0.5

    for (let i = 0; i < out.length; i++) {
      if (this.count === 0) {
        out[i] = 0; // hết dữ liệu -> im lặng
        this.pos = 0;
        continue;
      }
      const idx = (this.head + Math.floor(this.pos)) % this.buf.length;
      out[i] = this.buf[idx];
      this.pos += step;
    }

    // Đánh dấu đã tiêu thụ bao nhiêu mẫu nguyên.
    let consume = Math.floor(this.pos);
    if (consume > this.count) consume = this.count;
    if (consume > 0) {
      this.head = (this.head + consume) % this.buf.length;
      this.count -= consume;
      this.pos -= consume;
    }
    return true;
  }
}

registerProcessor('pcm-capture-processor', PCMCaptureProcessor);
registerProcessor('pcm-playback-processor', PCMPlaybackProcessor);
