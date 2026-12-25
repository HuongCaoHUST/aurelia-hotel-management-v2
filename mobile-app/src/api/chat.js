import { API_BASE_URL, request } from './booking';

export function startChat(name) {
  return request('/public/chat/conversations', {
    method: 'POST',
    body: JSON.stringify({ name }),
  });
}

export function getChatSession(token) {
  return request(`/public/chat/conversations/${encodeURIComponent(token)}`);
}

export function sendChatMessage(token, body) {
  return request(`/public/chat/conversations/${encodeURIComponent(token)}/messages`, {
    method: 'POST',
    body: JSON.stringify({ body }),
  });
}

export function sendChatImage(token, asset) {
  if (!asset?.base64) {
    throw new Error('Could not read the selected image.');
  }
  const filename = String(asset.fileName || `photo-${Date.now()}.jpg`)
    .replace(/\.[^.]+$/, '.jpg');
  return request(`/public/chat/conversations/${encodeURIComponent(token)}/images/base64`, {
    method: 'POST',
    body: JSON.stringify({
      imageBase64: asset.base64,
      contentType: 'image/jpeg',
      filename,
    }),
    timeoutMs: 60000,
  });
}

export function chatImageUrl(path) {
  if (!path) return '';
  if (/^https?:\/\//i.test(path)) return path;
  return `${API_BASE_URL}${path}`;
}
