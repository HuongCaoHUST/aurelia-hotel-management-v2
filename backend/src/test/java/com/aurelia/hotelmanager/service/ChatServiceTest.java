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
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ChatServiceTest {

    @Mock
    private ChatConversationRepository conversationRepository;
    @Mock
    private ChatMessageRepository messageRepository;
    @Mock
    private UserRepository userRepository;
    @Mock
    private ChatImageStorageService chatImageStorageService;

    @InjectMocks
    private ChatService service;

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void listsMultipleConversationsWithUnreadCounts() {
        ChatConversation first = conversation(1L, "Lan", "token-1", LocalDateTime.now());
        ChatConversation second = conversation(2L, "Minh", "token-2", LocalDateTime.now().minusMinutes(5));
        when(conversationRepository.findAllByOrderByLastMessageAtDescIdDesc())
                .thenReturn(List.of(first, second));
        when(messageRepository.countByConversationIdAndSenderAndReadByStaffFalse(1L, ChatSender.CUSTOMER))
                .thenReturn(2L);
        when(messageRepository.countByConversationIdAndSenderAndReadByStaffFalse(2L, ChatSender.CUSTOMER))
                .thenReturn(0L);

        List<ChatConversationResponse> conversations = service.listConversations();

        assertThat(conversations).hasSize(2);
        assertThat(conversations.get(0).customerName()).isEqualTo("Lan");
        assertThat(conversations.get(0).unreadCount()).isEqualTo(2L);
        assertThat(conversations.get(1).unreadCount()).isZero();
    }

    @Test
    void replyStoresStaffMessageWithCurrentStaffName() {
        ChatConversation conversation = conversation(10L, "Lan", "token-1", LocalDateTime.now());
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken("staff@aurelia.com", null, List.of()));
        User staff = User.builder().firstName("Mai").lastName("Tran").email("staff@aurelia.com").build();
        when(conversationRepository.findById(10L)).thenReturn(Optional.of(conversation));
        when(userRepository.findByEmail("staff@aurelia.com")).thenReturn(Optional.of(staff));
        when(messageRepository.save(any(ChatMessage.class))).thenAnswer(invocation -> {
            ChatMessage saved = invocation.getArgument(0);
            saved.setId(9L);
            saved.setCreatedAt(LocalDateTime.now());
            return saved;
        });
        ChatMessageRequest request = new ChatMessageRequest();
        request.setBody("  We are happy to help.  ");

        ChatMessageResponse response = service.reply(10L, request);

        assertThat(response.sender()).isEqualTo("STAFF");
        assertThat(response.senderName()).isEqualTo("Mai Tran");
        assertThat(response.body()).isEqualTo("We are happy to help.");
        assertThat(conversation.getLastMessagePreview()).isEqualTo("We are happy to help.");
    }

    private ChatConversation conversation(Long id, String name, String token, LocalDateTime lastMessageAt) {
        ChatConversation conversation = ChatConversation.builder()
                .customerName(name)
                .accessToken(token)
                .lastMessageAt(lastMessageAt)
                .lastMessagePreview("Hello")
                .build();
        conversation.setId(id);
        conversation.setCreatedAt(lastMessageAt);
        return conversation;
    }
}
