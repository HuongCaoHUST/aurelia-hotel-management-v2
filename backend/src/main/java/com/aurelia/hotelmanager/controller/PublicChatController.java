package com.aurelia.hotelmanager.controller;

import com.aurelia.hotelmanager.dto.request.ChatMessageRequest;
import com.aurelia.hotelmanager.dto.request.ChatStartRequest;
import com.aurelia.hotelmanager.dto.response.ChatMessageResponse;
import com.aurelia.hotelmanager.dto.response.ChatSessionResponse;
import com.aurelia.hotelmanager.service.PublicChatService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/public/chat")
@RequiredArgsConstructor
public class PublicChatController {

    private final PublicChatService publicChatService;

    @PostMapping("/conversations")
    @ResponseStatus(HttpStatus.CREATED)
    public ChatSessionResponse start(@Valid @RequestBody ChatStartRequest request) {
        return publicChatService.start(request);
    }

    @GetMapping("/conversations/{token}")
    public ChatSessionResponse getSession(@PathVariable String token) {
        return publicChatService.getSession(token);
    }

    @PostMapping("/conversations/{token}/messages")
    @ResponseStatus(HttpStatus.CREATED)
    public ChatMessageResponse sendMessage(@PathVariable String token,
                                           @Valid @RequestBody ChatMessageRequest request) {
        return publicChatService.sendMessage(token, request);
    }
}
