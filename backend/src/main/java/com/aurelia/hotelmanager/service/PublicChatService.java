package com.aurelia.hotelmanager.service;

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
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class PublicChatService {

    private final ChatConversationRepository conversationRepository;
    private final ChatMessageRepository messageRepository;
    private final NotificationService notificationService;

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
        conversation.setLastMessagePreview(preview(body));
        conversation.setLastMessageAt(LocalDateTime.now());
        conversationRepository.save(conversation);
        notificationService.notifyChat(conversation.getCustomerName(), conversation.getLastMessagePreview());
        return toMessageResponse(saved);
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
        return new ChatMessageResponse(
                message.getId(),
                message.getSender().name(),
                message.getSenderName(),
                message.getBody(),
                message.getCreatedAt());
    }
}
