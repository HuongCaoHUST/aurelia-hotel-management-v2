package com.aurelia.hotelmanager.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Entity
@Table(name = "chat_conversations")
public class ChatConversation extends BaseEntity {

    @Column(nullable = false, length = 160)
    private String customerName;

    @Column(nullable = false, unique = true, length = 64)
    private String accessToken;

    @Column(nullable = false)
    private LocalDateTime lastMessageAt;

    @Column(length = 500)
    private String lastMessagePreview;

    @Builder.Default
    @Column(nullable = false)
    private boolean autoReplySent = false;
}
