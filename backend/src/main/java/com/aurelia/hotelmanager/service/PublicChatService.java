package com.aurelia.hotelmanager.service;

import com.aurelia.hotelmanager.dto.request.ChatImageUploadRequest;
import com.aurelia.hotelmanager.dto.request.ChatMessageRequest;
import com.aurelia.hotelmanager.dto.request.ChatStartRequest;
import com.aurelia.hotelmanager.dto.response.ChatMessageResponse;
import com.aurelia.hotelmanager.dto.response.ChatSessionResponse;
import com.aurelia.hotelmanager.model.ChatConversation;
import com.aurelia.hotelmanager.model.ChatMessage;
import com.aurelia.hotelmanager.model.ChatSender;
import com.aurelia.hotelmanager.repository.ChatConversationRepository;
import com.aurelia.hotelmanager.repository.ChatMessageRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class PublicChatService {

    private static final String AUTO_REPLY_SENDER = "Aurelia Hotel";
    private static final String AUTO_REPLY_MESSAGE =
            "Thank you for contacting Aurelia Hotel. We have received your message and will reply as soon as possible.";

    private final ChatConversationRepository conversationRepository;
    private final ChatMessageRepository messageRepository;
    private final NotificationService notificationService;
    private final ChatImageStorageService chatImageStorageService;

    @Transactional
    public ChatSessionResponse start(ChatStartRequest request) {
        String name = normalizeName(request.getName());
        ChatConversation conversation = ChatConversation.builder()
                .customerName(name)
                .accessToken(UUID.randomUUID().toString().replace("-", ""))
                .lastMessageAt(LocalDateTime.now())
                .build();
        ChatConversation saved = conversationRepository.save(conversation);
        return toSession(saved, List.of());
    }

    @Transactional(readOnly = true)
    public ChatSessionResponse getSession(String token) {
        ChatConversation conversation = findByToken(token);
        List<ChatMessage> messages = messageRepository
                .findByConversationIdOrderByCreatedAtAscIdAsc(conversation.getId());
        return toSession(conversation, messages);
    }

    @Transactional
    public ChatMessageResponse sendMessage(String token, ChatMessageRequest request) {
        ChatConversation conversation = findByToken(token);
        String body = normalizeBody(request.getBody());
        ChatMessage message = ChatMessage.builder()
                .conversation(conversation)
                .sender(ChatSender.CUSTOMER)
                .senderName(conversation.getCustomerName())
                .body(body)
                .readByStaff(false)
                .build();
        ChatMessage saved = messageRepository.save(message);
        saveAutoReply(conversation);
        conversation.setLastMessagePreview(preview(body));
        conversation.setLastMessageAt(LocalDateTime.now());
        conversationRepository.save(conversation);
        notificationService.notifyChat(conversation.getCustomerName(), conversation.getLastMessagePreview());
        return toMessageResponse(saved);
    }

    @Transactional
    public ChatMessageResponse sendImage(String token, MultipartFile file) {
        ChatConversation conversation = findByToken(token);
        ChatImageStorageService.StoredImage stored =
                chatImageStorageService.upload(conversation.getId(), file);
        return saveImageMessage(conversation, stored);
    }

    @Transactional
    public ChatMessageResponse sendImageBase64(String token, ChatImageUploadRequest request) {
        ChatConversation conversation = findByToken(token);
        String payload = request.getImageBase64() == null ? "" : request.getImageBase64().trim();
        int comma = payload.indexOf(',');
        if (payload.startsWith("data:") && comma >= 0) {
            payload = payload.substring(comma + 1);
        }
        byte[] bytes;
        try {
            bytes = java.util.Base64.getMimeDecoder().decode(payload);
        } catch (IllegalArgumentException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Image data is invalid", exception);
        }
        ChatImageStorageService.StoredImage stored = chatImageStorageService.uploadBytes(
                conversation.getId(),
                bytes,
                request.getContentType(),
                request.getFilename());
        return saveImageMessage(conversation, stored);
    }

    private ChatMessageResponse saveImageMessage(
            ChatConversation conversation,
            ChatImageStorageService.StoredImage stored) {
        ChatMessage message = ChatMessage.builder()
                .conversation(conversation)
                .sender(ChatSender.CUSTOMER)
                .senderName(conversation.getCustomerName())
                .body("")
                .readByStaff(false)
                .imageObjectKey(stored.objectKey())
                .imageContentType(stored.contentType())
                .imageFilename(stored.originalFilename())
                .imageSize(stored.fileSize())
                .build();
        ChatMessage saved;
        try {
            saved = messageRepository.save(message);
        } catch (RuntimeException exception) {
            chatImageStorageService.delete(stored.objectKey());
            throw exception;
        }
        saveAutoReply(conversation);
        conversation.setLastMessagePreview("[Image]");
        conversation.setLastMessageAt(LocalDateTime.now());
        conversationRepository.save(conversation);
        notificationService.notifyChat(conversation.getCustomerName(), "[Image]");
        return toMessageResponse(saved);
    }

    private void saveAutoReply(ChatConversation conversation) {
        if (conversation.isAutoReplySent()) {
            return;
        }
        if (messageRepository.existsByConversationIdAndSenderAndSenderName(
                conversation.getId(), ChatSender.STAFF, AUTO_REPLY_SENDER)) {
            conversation.setAutoReplySent(true);
            return;
        }
        ChatMessage autoReply = ChatMessage.builder()
                .conversation(conversation)
                .sender(ChatSender.STAFF)
                .senderName(AUTO_REPLY_SENDER)
                .body(AUTO_REPLY_MESSAGE)
                .readByStaff(true)
                .build();
        messageRepository.save(autoReply);
        conversation.setAutoReplySent(true);
    }

    @Transactional(readOnly = true)
    public ChatImageStorageService.ChatImageFile getImage(Long messageId) {
        ChatMessage message = messageRepository.findById(messageId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Message not found"));
        return chatImageStorageService.open(message);
    }

    private ChatConversation findByToken(String token) {
        if (token == null || token.isBlank()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Conversation not found");
        }
        return conversationRepository.findByAccessToken(token.trim())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Conversation not found"));
    }

    private String normalizeName(String value) {
        String name = value == null ? "" : value.trim().replaceAll("\\s+", " ");
        if (name.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Name is required");
        }
        if (name.length() > 160) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Name is too long");
        }
        return name;
    }

    private String normalizeBody(String value) {
        String body = value == null ? "" : value.trim();
        if (body.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Message cannot be empty");
        }
        if (body.length() > 2000) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Message is too long");
        }
        return body;
    }

    private String preview(String body) {
        String singleLine = body.replaceAll("\\s+", " ").trim();
        return singleLine.length() <= 500 ? singleLine : singleLine.substring(0, 497) + "...";
    }

    private ChatSessionResponse toSession(ChatConversation conversation, List<ChatMessage> messages) {
        return new ChatSessionResponse(
                conversation.getId(),
                conversation.getAccessToken(),
                conversation.getCustomerName(),
                conversation.getCreatedAt(),
                messages.stream().map(this::toMessageResponse).toList());
    }

    private ChatMessageResponse toMessageResponse(ChatMessage message) {
        String imageUrl = message.getImageObjectKey() == null
                ? null
                : "/public/chat/messages/" + message.getId() + "/image";
        return new ChatMessageResponse(
                message.getId(),
                message.getSender().name(),
                message.getSenderName(),
                message.getBody(),
                message.getCreatedAt(),
                imageUrl);
    }
}
