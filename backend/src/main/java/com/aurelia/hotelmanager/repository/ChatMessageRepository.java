package com.aurelia.hotelmanager.repository;

import com.aurelia.hotelmanager.model.ChatMessage;
import com.aurelia.hotelmanager.model.ChatSender;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ChatMessageRepository extends JpaRepository<ChatMessage, Long> {

    List<ChatMessage> findByConversationIdOrderByCreatedAtAscIdAsc(Long conversationId);

    long countByConversationIdAndSenderAndReadByStaffFalse(Long conversationId, ChatSender sender);

    boolean existsByConversationIdAndSenderAndSenderName(
            Long conversationId, ChatSender sender, String senderName);
}
