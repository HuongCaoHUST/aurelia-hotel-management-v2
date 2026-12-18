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
  const formData = new FormData();
  if (asset.file) {
    formData.append('file', asset.file, asset.fileName || 'image.jpg');
  } else {
    formData.append('file', {
      uri: asset.uri,
      name: asset.fileName || `photo-${Date.now()}.jpg`,
      type: asset.mimeType || 'image/jpeg',
    });
  }
  return request(`/public/chat/conversations/${encodeURIComponent(token)}/images`, {
    method: 'POST',
    body: formData,
    timeoutMs: 60000,
  });
}

export function chatImageUrl(path) {
  if (!path) return '';
  if (/^https?:\/\//i.test(path)) return path;
  return `${API_BASE_URL}${path}`;
}
