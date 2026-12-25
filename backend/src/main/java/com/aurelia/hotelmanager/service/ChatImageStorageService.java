package com.aurelia.hotelmanager.service;

import com.aurelia.hotelmanager.model.ChatMessage;
import io.minio.BucketExistsArgs;
import io.minio.GetObjectArgs;
import io.minio.GetObjectResponse;
import io.minio.MakeBucketArgs;
import io.minio.MinioClient;
import io.minio.PutObjectArgs;
import io.minio.RemoveObjectArgs;
import io.minio.StatObjectArgs;
import io.minio.StatObjectResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.InputStream;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class ChatImageStorageService {

    private static final Map<String, String> EXTENSIONS = Map.of(
            "image/jpeg", "jpg",
            "image/png", "png",
            "image/gif", "gif",
            "image/webp", "webp");

    private final MinioClient minioClient;

    @Value("${minio.bucket}")
    private String bucket;

    @Value("${chat.image-max-file-size:10485760}")
    private long maxFileSize;

    public StoredImage upload(Long conversationId, MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please choose an image");
        }
        if (file.getSize() > maxFileSize) {
            throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE,
                    "Image must not exceed " + (maxFileSize / (1024 * 1024)) + " MB");
        }
        try {
            return uploadBytes(
                    conversationId,
                    file.getBytes(),
                    file.getContentType(),
                    normalizeFilename(file.getOriginalFilename()));
        } catch (java.io.IOException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Could not read image", exception);
        }
    }

    public StoredImage uploadBytes(Long conversationId, byte[] bytes, String contentType, String filename) {
        if (bytes == null || bytes.length == 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please choose an image");
        }
        if (bytes.length > maxFileSize) {
            throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE,
                    "Image must not exceed " + (maxFileSize / (1024 * 1024)) + " MB");
        }
        String normalizedType = validateContentType(contentType);
        ensureBucketExists();
        String objectKey = "chat/" + conversationId + "/"
                + UUID.randomUUID() + "." + EXTENSIONS.get(normalizedType);
        putObject(objectKey, bytes, normalizedType);
        return new StoredImage(
                objectKey,
                normalizedType,
                (long) bytes.length,
                normalizeFilename(filename));
    }

    public ChatImageFile open(ChatMessage message) {
        if (message.getImageObjectKey() == null || message.getImageObjectKey().isBlank()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Image not found");
        }
        try {
            StatObjectResponse stat = minioClient.statObject(StatObjectArgs.builder()
                    .bucket(bucket)
                    .object(message.getImageObjectKey())
                    .build());
            GetObjectResponse stream = minioClient.getObject(GetObjectArgs.builder()
                    .bucket(bucket)
                    .object(message.getImageObjectKey())
                    .build());
            String contentType = stat.contentType() != null
                    ? stat.contentType()
                    : message.getImageContentType();
            return new ChatImageFile(stream, contentType, stat.size(), message.getImageFilename());
        } catch (Exception exception) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND,
                    "Could not load chat image from MinIO", exception);
        }
    }

    public void delete(String objectKey) {
        if (objectKey == null || objectKey.isBlank()) return;
        try {
            minioClient.removeObject(RemoveObjectArgs.builder()
                    .bucket(bucket)
                    .object(objectKey)
                    .build());
        } catch (Exception exception) {
            log.warn("Could not remove chat image from MinIO: {}", objectKey, exception);
        }
    }

    private String validateContentType(String value) {
        String contentType = value == null ? "image/jpeg" : value.trim().toLowerCase(Locale.ROOT);
        if (!EXTENSIONS.containsKey(contentType)) {
            throw new ResponseStatusException(HttpStatus.UNSUPPORTED_MEDIA_TYPE,
                    "Images must be JPEG, PNG, GIF or WebP");
        }
        return contentType;
    }

    private void ensureBucketExists() {
        try {
            boolean exists = minioClient.bucketExists(BucketExistsArgs.builder().bucket(bucket).build());
            if (!exists) {
                try {
                    minioClient.makeBucket(MakeBucketArgs.builder().bucket(bucket).build());
                } catch (Exception createException) {
                    if (!minioClient.bucketExists(BucketExistsArgs.builder().bucket(bucket).build())) {
                        throw createException;
                    }
                }
            }
        } catch (Exception exception) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Could not connect to MinIO", exception);
        }
    }

    private void putObject(String objectKey, byte[] bytes, String contentType) {
        try (InputStream inputStream = new java.io.ByteArrayInputStream(bytes)) {
            minioClient.putObject(PutObjectArgs.builder()
                    .bucket(bucket)
                    .object(objectKey)
                    .stream(inputStream, bytes.length, -1)
                    .contentType(contentType)
                    .build());
        } catch (Exception exception) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Could not upload image to MinIO", exception);
        }
    }

    private String normalizeFilename(String filename) {
        if (filename == null || filename.isBlank()) return null;
        String normalized = filename.replace('\\', '/');
        normalized = normalized.substring(normalized.lastIndexOf('/') + 1).trim();
        return normalized.length() > 255 ? normalized.substring(0, 255) : normalized;
    }

    public record StoredImage(
            String objectKey,
            String contentType,
            Long fileSize,
            String originalFilename) {
    }

    public record ChatImageFile(InputStream stream, String contentType, long size, String filename) {
    }
}
