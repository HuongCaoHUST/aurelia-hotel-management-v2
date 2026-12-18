package com.aurelia.hotelmanager.controller;

import com.aurelia.hotelmanager.dto.request.ChatMessageRequest;
import com.aurelia.hotelmanager.dto.response.ChatConversationResponse;
import com.aurelia.hotelmanager.dto.response.ChatMessageResponse;
import com.aurelia.hotelmanager.service.ChatService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/chat")
@RequiredArgsConstructor
@PreAuthorize("hasAnyAuthority('CHAT_VIEW', 'CHAT_MANAGE')")
public class ChatController {

    private final ChatService chatService;

    @GetMapping("/conversations")
    public List<ChatConversationResponse> list() {
        return chatService.listConversations();
    }

    @GetMapping("/conversations/{id}")
    public ChatConversationResponse get(@PathVariable Long id) {
        return chatService.getConversation(id);
    }

    @PostMapping("/conversations/{id}/messages")
    @PreAuthorize("hasAuthority('CHAT_MANAGE')")
    @ResponseStatus(HttpStatus.CREATED)
    public ChatMessageResponse reply(@PathVariable Long id,
                                     @Valid @RequestBody ChatMessageRequest request) {
        return chatService.reply(id, request);
    }
}
