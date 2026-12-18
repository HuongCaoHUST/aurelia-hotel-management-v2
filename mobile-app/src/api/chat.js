import { request } from './booking';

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
