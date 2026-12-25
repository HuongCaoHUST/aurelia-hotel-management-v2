import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { appConfig } from '../../app/config.js';
import { chatApi } from '../../app/api.js';
import { Icon } from '../stage/Icon.jsx';

function chatImageUrl(path) {
  if (!path) return '';
  if (/^https?:\/\//i.test(path)) return path;
  return `${String(appConfig.apiBaseUrl || '').replace(/\/+$/, '')}${path}`;
}

function initials(name) {
  return String(name || '?')
    .trim()
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || '?';
}

function timeLabel(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const diff = Date.now() - date.getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'Now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
}

function senderLabel(name) {
  const value = String(name || '').trim();
  if (!value || value.toLowerCase() === 'system administrator') {
    return 'Aurelia Hotel';
  }
  return value;
}

function formatMessageTime(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

function formatStarted(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function Messages({ onNotice, canManage = false }) {
  const [conversations, setConversations] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [active, setActive] = useState(null);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingThread, setLoadingThread] = useState(false);
  const [listError, setListError] = useState('');
  const [threadError, setThreadError] = useState('');
  const [search, setSearch] = useState('');
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const [pendingImage, setPendingImage] = useState(null);
  const [previewImageUrl, setPreviewImageUrl] = useState('');
  const threadRef = useRef(null);
  const selectedIdRef = useRef(null);

  const loadConversations = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoadingList(true);
    try {
      const data = await chatApi.list();
      setConversations(Array.isArray(data) ? data : []);
      setListError('');
    } catch (requestError) {
      if (!silent) setListError(requestError.message || 'Unable to load conversations.');
    } finally {
      if (!silent) setLoadingList(false);
    }
  }, []);

  const loadActive = useCallback(async (id, { silent = false } = {}) => {
    if (!silent) setLoadingThread(true);
    try {
      const data = await chatApi.get(id);
      if (selectedIdRef.current !== id) return;
      setActive(data);
      setThreadError('');
      setConversations((current) => current.map((conversation) => (
        conversation.id === id
          ? {
              ...conversation,
              unreadCount: 0,
              lastMessage: data.lastMessage ?? conversation.lastMessage,
              lastMessageAt: data.lastMessageAt ?? conversation.lastMessageAt,
            }
          : conversation
      )));
    } catch (requestError) {
      if (selectedIdRef.current !== id) return;
      if (!silent) setThreadError(requestError.message || 'Unable to load this conversation.');
    } finally {
      if (!silent && selectedIdRef.current === id) setLoadingThread(false);
    }
  }, []);

  useEffect(() => {
    loadConversations();
    const timer = window.setInterval(() => loadConversations({ silent: true }), 8000);
    return () => window.clearInterval(timer);
  }, [loadConversations]);

  useEffect(() => {
    selectedIdRef.current = selectedId;
    setPendingImage(null);
    setPreviewImageUrl('');
    if (!selectedId) {
      setActive(null);
      setThreadError('');
      setReply('');
      return undefined;
    }
    setActive(null);
    setReply('');
    loadActive(selectedId);
    const timer = window.setInterval(() => loadActive(selectedId, { silent: true }), 4000);
    return () => window.clearInterval(timer);
  }, [selectedId, loadActive]);

  useEffect(() => {
    if (!threadRef.current) return;
    threadRef.current.scrollTop = threadRef.current.scrollHeight;
  }, [active?.id, active?.messages?.length]);

  useEffect(() => () => {
    if (pendingImage?.url) URL.revokeObjectURL(pendingImage.url);
  }, [pendingImage]);

  useEffect(() => {
    if (!previewImageUrl) return undefined;
    function handleKeyDown(event) {
      if (event.key === 'Escape') setPreviewImageUrl('');
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [previewImageUrl]);

  const visibleConversations = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const filtered = needle
      ? conversations.filter((conversation) => (
          String(conversation.customerName || '').toLowerCase().includes(needle)
          || String(conversation.lastMessage || '').toLowerCase().includes(needle)
        ))
      : conversations;
    return [...filtered].sort((first, second) => {
      const firstTime = first.lastMessageAt ? new Date(first.lastMessageAt).getTime() : 0;
      const secondTime = second.lastMessageAt ? new Date(second.lastMessageAt).getTime() : 0;
      return secondTime - firstTime;
    });
  }, [conversations, search]);

  function applySentMessage(conversationId, message, preview) {
    setActive((current) => (
      current ? { ...current, messages: [...(current.messages || []), message] } : current
    ));
    setConversations((current) => current.map((conversation) => (
      conversation.id === conversationId
        ? {
            ...conversation,
            lastMessage: preview,
            lastMessageAt: message.createdAt,
            unreadCount: 0,
          }
        : conversation
    )));
  }

  async function sendReply(event) {
    event.preventDefault();
    const body = reply.trim();
    const image = pendingImage;
    if ((!body && !image) || !active || sending) return;
    setSending(true);
    setThreadError('');
    try {
      if (body) {
        const message = await chatApi.reply(active.id, body);
        applySentMessage(active.id, message, body);
        setReply('');
      }
      if (image) {
        const message = await chatApi.uploadImage(active.id, image.file);
        applySentMessage(active.id, message, '[Image]');
        setPendingImage(null);
      }
    } catch (requestError) {
      const message = requestError.message || 'Unable to send the message.';
      setThreadError(message);
      onNotice?.(message, 'error');
    } finally {
      setSending(false);
    }
  }

  function handleImageChange(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !active || sending) return;
    setThreadError('');
    setPendingImage({ file, url: URL.createObjectURL(file) });
  }

  return <>
    <div className="page-heading">
      <div>
        <p className="eyebrow">Guest conversations</p>
        <h1>Messages</h1>
        <p>Reply to guests who contact the hotel from the mobile app.</p>
      </div>
      <button
        className="secondary-button"
        type="button"
        onClick={() => loadConversations()}
        disabled={loadingList}
      >
        <Icon name="refresh" size={16} /> {loadingList ? 'Refreshing…' : 'Refresh'}
      </button>
    </div>

    <div className="messages-layout">
      <section className="panel messages-list-panel">
        <div className="messages-search">
          <label className="search-box">
            <Icon name="search" size={17} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search conversations"
              aria-label="Search conversations"
            />
          </label>
        </div>

        <div className="messages-list">
          {loadingList ? (
            <p className="data-state">Loading conversations…</p>
          ) : listError ? (
            <div className="messages-list-state">
              <p>{listError}</p>
              <button className="secondary-button" type="button" onClick={() => loadConversations()}>
                Try again
              </button>
            </div>
          ) : visibleConversations.length ? (
            visibleConversations.map((conversation) => (
              <button
                key={conversation.id}
                type="button"
                className={`message-conversation ${selectedId === conversation.id ? 'is-active' : ''} ${conversation.unreadCount > 0 ? 'is-unread' : ''}`.trim()}
                onClick={() => setSelectedId(conversation.id)}
              >
                <span className="message-avatar">{initials(conversation.customerName)}</span>
                <span className="message-conversation-copy">
                  <span className="message-conversation-top">
                    <strong>{conversation.customerName}</strong>
                    <time>{timeLabel(conversation.lastMessageAt)}</time>
                  </span>
                  <span className="message-conversation-bottom">
                    <small>{conversation.lastMessage || 'No messages yet'}</small>
                    {conversation.unreadCount > 0 && (
                      <i>{conversation.unreadCount > 99 ? '99+' : conversation.unreadCount}</i>
                    )}
                  </span>
                </span>
              </button>
            ))
          ) : (
            <div className="empty-state">
              <span><Icon name="message" size={20} /></span>
              <h3>No conversations</h3>
              <p>{search ? 'Try a different search.' : 'Guest chats from the mobile app will appear here.'}</p>
            </div>
          )}
        </div>
      </section>

      <section className="panel messages-thread-panel">
        {!selectedId ? (
          <div className="messages-empty">
            <span><Icon name="message" size={24} /></span>
            <h3>Select a conversation</h3>
            <p>Choose a guest conversation to read and reply.</p>
          </div>
        ) : loadingThread && !active ? (
          <p className="data-state">Loading conversation…</p>
        ) : active ? (
          <>
            <div className="messages-thread-head">
              <span className="message-avatar">{initials(active.customerName)}</span>
              <div>
                <strong>{active.customerName}</strong>
                <small>Guest from mobile app · started {formatStarted(active.createdAt)}</small>
              </div>
            </div>

            <div className="messages-thread-body" ref={threadRef}>
              {(active.messages || []).length ? (
                active.messages.map((message, index, messages) => {
                  const isStaff = message.sender === 'STAFF';
                  const previous = messages[index - 1];
                  const next = messages[index + 1];
                  const isGroupStart = !previous || previous.sender !== message.sender;
                  const isGroupEnd = !next || next.sender !== message.sender;
                  return (
                    <div
                      key={message.id}
                      className={`message-line ${isStaff ? 'is-staff' : 'is-customer'} ${isGroupStart ? 'is-group-start' : ''} ${isGroupEnd ? 'is-group-end' : ''}`.trim()}
                    >
                      {!isStaff && (
                        <span className={`message-line-avatar ${isGroupEnd ? '' : 'is-placeholder'}`.trim()}>
                          {isGroupEnd ? initials(active.customerName) : ''}
                        </span>
                      )}
                      <div className={`message-bubble ${message.imageUrl ? 'has-image' : ''}`.trim()}>
                        {isGroupStart && (
                          <span className="message-meta">
                            {isStaff ? senderLabel(message.senderName) : active.customerName}
                            {' · '}
                            {formatMessageTime(message.createdAt)}
                          </span>
                        )}
                        {message.imageUrl ? (
                          <button
                            type="button"
                            className="message-image-open"
                            onClick={() => setPreviewImageUrl(chatImageUrl(message.imageUrl))}
                            aria-label="View image enlarged"
                          >
                            <img
                              className="message-image"
                              src={chatImageUrl(message.imageUrl)}
                              alt="Chat attachment"
                              loading="lazy"
                            />
                          </button>
                        ) : null}
                        {message.body ? <p>{message.body}</p> : null}
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="messages-empty is-inline">
                  <span><Icon name="message" size={20} /></span>
                  <h3>No messages yet</h3>
                  <p>Wait for the guest to write or send the first reply.</p>
                </div>
              )}
            </div>

            {threadError && <p className="messages-thread-error">{threadError}</p>}

            {canManage ? (
              <div className="messages-composer-wrap">
                {pendingImage ? (
                  <div className="messages-pending">
                    <img className="messages-pending-image" src={pendingImage.url} alt="Selected attachment" />
                    <div className="messages-pending-copy">
                      <strong>Image ready to send</strong>
                      <small>Press Send to upload it.</small>
                    </div>
                    <button
                      type="button"
                      className="messages-pending-remove"
                      onClick={() => setPendingImage(null)}
                      aria-label="Remove image"
                    >
                      <Icon name="close" size={16} />
                    </button>
                  </div>
                ) : null}
                <form className="messages-composer" onSubmit={sendReply}>
                  <label className="messages-image-button" title="Choose image">
                    <Icon name="image" size={19} />
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/gif,image/webp"
                      onChange={handleImageChange}
                      disabled={sending}
                    />
                  </label>
                  <textarea
                    value={reply}
                    onChange={(event) => setReply(event.target.value)}
                    placeholder={`Reply to ${active.customerName}…`}
                    rows={2}
                    maxLength={2000}
                    disabled={sending}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' && !event.shiftKey) {
                        event.preventDefault();
                        sendReply(event);
                      }
                    }}
                  />
                  <button
                    className="primary-button"
                    type="submit"
                    disabled={sending || (!reply.trim() && !pendingImage)}
                  >
                    <Icon name="arrow" size={15} /> {sending ? 'Sending…' : 'Send'}
                  </button>
                </form>
              </div>
            ) : (
              <p className="messages-readonly-note">You have view-only access to guest messages.</p>
            )}
          </>
        ) : (
          <div className="messages-empty">
            <span><Icon name="alert" size={24} /></span>
            <h3>Could not open conversation</h3>
            <p>{threadError || 'Please try again.'}</p>
          </div>
        )}
      </section>
    </div>

    {previewImageUrl ? (
      <div className="image-lightbox" role="dialog" aria-modal="true" onClick={() => setPreviewImageUrl('')}>
        <button
          type="button"
          className="image-lightbox-close"
          onClick={() => setPreviewImageUrl('')}
          aria-label="Close image preview"
        >
          <Icon name="close" size={22} />
        </button>
        <img
          className="image-lightbox-image"
          src={previewImageUrl}
          alt="Chat attachment preview"
          onClick={(event) => event.stopPropagation()}
        />
      </div>
    ) : null}
  </>;
}
