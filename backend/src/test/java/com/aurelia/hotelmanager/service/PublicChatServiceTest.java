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
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PublicChatServiceTest {

    @Mock
    private ChatConversationRepository conversationRepository;
    @Mock
    private ChatMessageRepository messageRepository;
    @Mock
    private NotificationService notificationService;
    @Mock
    private ChatImageStorageService chatImageStorageService;

    @InjectMocks
    private PublicChatService service;

    @Test
    void startCreatesConversationWithNormalizedNameAndToken() {
        when(conversationRepository.save(any(ChatConversation.class))).thenAnswer(invocation -> {
            ChatConversation saved = invocation.getArgument(0);
            saved.setId(10L);
            saved.setCreatedAt(LocalDateTime.now());
            return saved;
        });
        ChatStartRequest request = new ChatStartRequest();
        request.setName("  Lan   Nguyen  ");

        ChatSessionResponse response = service.start(request);

        assertThat(response.id()).isEqualTo(10L);
        assertThat(response.customerName()).isEqualTo("Lan Nguyen");
        assertThat(response.accessToken()).isNotBlank();
        assertThat(response.messages()).isEmpty();
        ArgumentCaptor<ChatConversation> captor = ArgumentCaptor.forClass(ChatConversation.class);
        verify(conversationRepository).save(captor.capture());
        assertThat(captor.getValue().getLastMessageAt()).isNotNull();
    }

    @Test
    void getSessionReturnsSavedMessageHistory() {
        ChatConversation conversation = conversation(10L, "Lan", "token-1");
        ChatMessage first = message(1L, conversation, ChatSender.CUSTOMER, "Hello");
        ChatMessage second = message(2L, conversation, ChatSender.STAFF, "Welcome!");
        when(conversationRepository.findByAccessToken("token-1")).thenReturn(Optional.of(conversation));
        when(messageRepository.findByConversationIdOrderByCreatedAtAscIdAsc(10L))
                .thenReturn(List.of(first, second));

        ChatSessionResponse response = service.getSession("token-1");

        assertThat(response.customerName()).isEqualTo("Lan");
        assertThat(response.messages()).extracting(ChatMessageResponse::body)
                .containsExactly("Hello", "Welcome!");
        assertThat(response.messages()).extracting(ChatMessageResponse::sender)
                .containsExactly("CUSTOMER", "STAFF");
    }

    @Test
    void sendMessageSavesHistoryAutoReplyUpdatesConversationAndNotifiesStaff() {
        ChatConversation conversation = conversation(10L, "Lan", "token-1");
        when(conversationRepository.findByAccessToken("token-1")).thenReturn(Optional.of(conversation));
        java.util.concurrent.atomic.AtomicLong nextId = new java.util.concurrent.atomic.AtomicLong(5L);
        when(messageRepository.save(any(ChatMessage.class))).thenAnswer(invocation -> {
            ChatMessage saved = invocation.getArgument(0);
            saved.setId(nextId.getAndIncrement());
            saved.setCreatedAt(LocalDateTime.now());
            return saved;
        });
        ChatMessageRequest request = new ChatMessageRequest();
        request.setBody("  Hello hotel  ");

        ChatMessageResponse response = service.sendMessage("token-1", request);

        assertThat(response.id()).isEqualTo(5L);
        assertThat(response.sender()).isEqualTo("CUSTOMER");
        assertThat(response.senderName()).isEqualTo("Lan");
        assertThat(response.body()).isEqualTo("Hello hotel");
        assertThat(conversation.getLastMessagePreview()).isEqualTo("Hello hotel");
        ArgumentCaptor<ChatMessage> captor = ArgumentCaptor.forClass(ChatMessage.class);
        verify(messageRepository, org.mockito.Mockito.times(2)).save(captor.capture());
        ChatMessage autoReply = captor.getAllValues().get(1);
        assertThat(autoReply.getSender()).isEqualTo(ChatSender.STAFF);
        assertThat(autoReply.getSenderName()).isEqualTo("Aurelia Hotel");
        assertThat(autoReply.getBody()).contains("received your message");
        assertThat(conversation.isAutoReplySent()).isTrue();
        verify(conversationRepository).save(conversation);
        verify(notificationService).notifyChat("Lan", "Hello hotel");
    }

    @Test
    void sendMessageDoesNotSendAnotherAutoReplyForTheSameConversation() {
        ChatConversation conversation = conversation(10L, "Lan", "token-1");
        conversation.setAutoReplySent(true);
        when(conversationRepository.findByAccessToken("token-1")).thenReturn(Optional.of(conversation));
        when(messageRepository.save(any(ChatMessage.class))).thenAnswer(invocation -> {
            ChatMessage saved = invocation.getArgument(0);
            saved.setId(8L);
            saved.setCreatedAt(LocalDateTime.now());
            return saved;
        });
        ChatMessageRequest request = new ChatMessageRequest();
        request.setBody("Second message");

        service.sendMessage("token-1", request);

        verify(messageRepository, org.mockito.Mockito.times(1)).save(any(ChatMessage.class));
    }

    private ChatConversation conversation(Long id, String name, String token) {
        ChatConversation conversation = ChatConversation.builder()
                .customerName(name)
                .accessToken(token)
                .lastMessageAt(LocalDateTime.now())
                .build();
        conversation.setId(id);
        conversation.setCreatedAt(LocalDateTime.now());
        return conversation;
    }

    private ChatMessage message(Long id, ChatConversation conversation, ChatSender sender, String body) {
        ChatMessage message = ChatMessage.builder()
                .conversation(conversation)
                .sender(sender)
                .senderName(sender == ChatSender.CUSTOMER ? conversation.getCustomerName() : "Reception")
                .body(body)
                .build();
        message.setId(id);
        message.setCreatedAt(LocalDateTime.now());
        return message;
    }
}
