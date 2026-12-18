package com.aurelia.hotelmanager.controller;

import com.aurelia.hotelmanager.dto.request.ChatImageUploadRequest;
import com.aurelia.hotelmanager.dto.request.ChatMessageRequest;
import com.aurelia.hotelmanager.dto.request.ChatStartRequest;
import com.aurelia.hotelmanager.dto.response.ChatMessageResponse;
import com.aurelia.hotelmanager.dto.response.ChatSessionResponse;
import com.aurelia.hotelmanager.service.ChatImageStorageService;
import com.aurelia.hotelmanager.service.PublicChatService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.InputStreamResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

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

    @PostMapping(value = "/conversations/{token}/images", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public ChatMessageResponse sendImage(@PathVariable String token,
                                         @RequestPart("file") MultipartFile file) {
        return publicChatService.sendImage(token, file);
    }

    @PostMapping("/conversations/{token}/images/base64")
    @ResponseStatus(HttpStatus.CREATED)
    public ChatMessageResponse sendImageBase64(@PathVariable String token,
                                               @Valid @RequestBody ChatImageUploadRequest request) {
        return publicChatService.sendImageBase64(token, request);
    }

    @GetMapping("/messages/{id}/image")
    public ResponseEntity<Resource> image(@PathVariable Long id) {
        ChatImageStorageService.ChatImageFile image = publicChatService.getImage(id);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(image.contentType()))
                .contentLength(image.size())
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline")
                .header("X-Content-Type-Options", "nosniff")
                .body(new InputStreamResource(image.stream()));
    }
}
