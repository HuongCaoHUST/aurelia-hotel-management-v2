package com.aurelia.hotelmanager.service;

import com.aurelia.hotelmanager.dto.request.ChatMessageRequest;
import com.aurelia.hotelmanager.dto.response.ChatConversationResponse;
import com.aurelia.hotelmanager.dto.response.ChatMessageResponse;
import com.aurelia.hotelmanager.model.ChatConversation;
import com.aurelia.hotelmanager.model.ChatMessage;
import com.aurelia.hotelmanager.model.ChatSender;
import com.aurelia.hotelmanager.model.User;
import com.aurelia.hotelmanager.repository.ChatConversationRepository;
import com.aurelia.hotelmanager.repository.ChatMessageRepository;
import com.aurelia.hotelmanager.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ChatService {

    private final ChatConversationRepository conversationRepository;
    private final ChatMessageRepository messageRepository;
    private final UserRepository userRepository;
    private final ChatImageStorageService chatImageStorageService;

    public List<ChatConversationResponse> listConversations() {
        return conversationRepository.findAllByOrderByLastMessageAtDescIdDesc().stream()
                .map(conversation -> toConversationResponse(conversation, List.of()))
                .toList();
    }

    @Transactional
    public ChatConversationResponse getConversation(Long id) {
        ChatConversation conversation = findConversation(id);
        List<ChatMessage> messages = messageRepository
                .findByConversationIdOrderByCreatedAtAscIdAsc(conversation.getId());
        boolean changed = false;
        for (ChatMessage message : messages) {
            if (message.getSender() == ChatSender.CUSTOMER && !message.isReadByStaff()) {
                message.setReadByStaff(true);
                changed = true;
            }
        }
        if (changed) {
            messageRepository.saveAll(messages);
        }
        return toConversationResponse(conversation, messages);
    }

    @Transactional
    public ChatMessageResponse reply(Long id, ChatMessageRequest request) {
        ChatConversation conversation = findConversation(id);
        String body = normalizeBody(request.getBody());
        ChatMessage message = ChatMessage.builder()
                .conversation(conversation)
                .sender(ChatSender.STAFF)
                .senderName(currentStaffName())
                .body(body)
                .readByStaff(true)
                .build();
        ChatMessage saved = messageRepository.save(message);
        conversation.setLastMessagePreview(preview(body));
        conversation.setLastMessageAt(LocalDateTime.now());
        conversationRepository.save(conversation);
        return toMessageResponse(saved);
    }

    @Transactional
    public ChatMessageResponse replyImage(Long id, MultipartFile file) {
        ChatConversation conversation = findConversation(id);
        ChatImageStorageService.StoredImage stored =
                chatImageStorageService.upload(conversation.getId(), file);
        ChatMessage message = ChatMessage.builder()
                .conversation(conversation)
                .sender(ChatSender.STAFF)
                .senderName(currentStaffName())
                .body("")
                .readByStaff(true)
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
        conversation.setLastMessagePreview("[Image]");
        conversation.setLastMessageAt(LocalDateTime.now());
        conversationRepository.save(conversation);
        return toMessageResponse(saved);
    }

    private ChatConversation findConversation(Long id) {
        return conversationRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Conversation not found"));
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

    private String currentStaffName() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null
                || !authentication.isAuthenticated()
                || authentication instanceof AnonymousAuthenticationToken) {
            return "Aurelia Hotel";
        }
        String name = userRepository.findByEmail(authentication.getName())
                .map(this::fullName)
                .filter(value -> !value.isBlank())
                .orElse("Aurelia Hotel");
        return "System Administrator".equalsIgnoreCase(name) ? "Aurelia Hotel" : name;
    }

    private String fullName(User user) {
        return ((user.getFirstName() == null ? "" : user.getFirstName()) + " "
                + (user.getLastName() == null ? "" : user.getLastName())).trim();
    }

    private ChatConversationResponse toConversationResponse(ChatConversation conversation, List<ChatMessage> messages) {
        long unreadCount = messageRepository.countByConversationIdAndSenderAndReadByStaffFalse(
                conversation.getId(), ChatSender.CUSTOMER);
        return new ChatConversationResponse(
                conversation.getId(),
                conversation.getCustomerName(),
                conversation.getCreatedAt(),
                conversation.getLastMessageAt(),
                conversation.getLastMessagePreview(),
                unreadCount,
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
