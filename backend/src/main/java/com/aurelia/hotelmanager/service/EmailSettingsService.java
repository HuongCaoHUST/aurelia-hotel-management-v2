package com.aurelia.hotelmanager.service;

import com.aurelia.hotelmanager.dto.request.EmailSettingsRequest;
import com.aurelia.hotelmanager.dto.response.EmailSettingsResponse;
import com.aurelia.hotelmanager.model.EmailSecurity;
import com.aurelia.hotelmanager.model.EmailSetting;
import com.aurelia.hotelmanager.repository.EmailSettingRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.Properties;

@Service
@RequiredArgsConstructor
public class EmailSettingsService {

    private final EmailSettingRepository emailSettingRepository;
    private final SecretCryptoService secretCryptoService;

    public EmailSettingsResponse get() {
        return toResponse(getOrCreate());
    }

    @Transactional
    public EmailSettingsResponse update(EmailSettingsRequest request) {
        EmailSetting settings = getOrCreate();

        String password = normalizeOptional(request.getPassword());
        if (password != null) {
            settings.setPasswordEncrypted(secretCryptoService.encrypt(password));
        }
        boolean hasPassword = settings.getPasswordEncrypted() != null
                && !settings.getPasswordEncrypted().isBlank();
        if (request.isEnabled() && !hasPassword) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "App password is required when email sending is enabled");
        }

        settings.setEnabled(request.isEnabled());
        settings.setHost(normalizeRequired(request.getHost(), "SMTP host"));
        settings.setPort(request.getPort());
        settings.setUsername(normalizeRequired(request.getUsername(), "Sender email"));
        settings.setFromName(defaultIfBlank(request.getFromName(), "Aurelia Hotel"));
        settings.setFromAddress(defaultIfBlank(request.getFromAddress(), settings.getUsername()));
        settings.setReplyTo(normalizeOptional(request.getReplyTo()));
        settings.setSecurity(request.getSecurity() == null ? EmailSecurity.STARTTLS : request.getSecurity());

        return toResponse(emailSettingRepository.save(settings));
    }

    public ResolvedEmailSettings resolved() {
        EmailSetting settings = getOrCreate();
        return new ResolvedEmailSettings(
                settings.isEnabled(),
                settings.getHost(),
                settings.getPort(),
                settings.getUsername(),
                secretCryptoService.decrypt(settings.getPasswordEncrypted()),
                settings.getFromName(),
                defaultIfBlank(settings.getFromAddress(), settings.getUsername()),
                settings.getReplyTo(),
                settings.getSecurity());
    }

    public JavaMailSender createMailSender(ResolvedEmailSettings settings) {
        JavaMailSenderImpl sender = new JavaMailSenderImpl();
        sender.setHost(settings.host());
        sender.setPort(settings.port());
        sender.setUsername(settings.username());
        sender.setPassword(settings.password());
        sender.setDefaultEncoding("UTF-8");

        Properties properties = sender.getJavaMailProperties();
        properties.put("mail.transport.protocol", "smtp");
        properties.put("mail.smtp.auth", "true");
        properties.put("mail.smtp.connectiontimeout", "10000");
        properties.put("mail.smtp.timeout", "10000");
        properties.put("mail.smtp.writetimeout", "10000");
        if (settings.security() == EmailSecurity.STARTTLS) {
            properties.put("mail.smtp.starttls.enable", "true");
            properties.put("mail.smtp.starttls.required", "true");
        } else if (settings.security() == EmailSecurity.SSL) {
            properties.put("mail.smtp.ssl.enable", "true");
        }
        return sender;
    }

    private EmailSetting getOrCreate() {
        return emailSettingRepository.findAll(Sort.by(Sort.Direction.ASC, "id")).stream()
                .findFirst()
                .orElseGet(() -> emailSettingRepository.save(EmailSetting.builder().build()));
    }

    private EmailSettingsResponse toResponse(EmailSetting settings) {
        boolean passwordConfigured = settings.getPasswordEncrypted() != null
                && !settings.getPasswordEncrypted().isBlank();
        return new EmailSettingsResponse(
                settings.getId(),
                settings.isEnabled(),
                settings.getHost(),
                settings.getPort(),
                settings.getUsername(),
                settings.getFromName(),
                defaultIfBlank(settings.getFromAddress(), settings.getUsername()),
                settings.getReplyTo(),
                settings.getSecurity(),
                passwordConfigured,
                settings.getUpdatedAt());
    }

    private String normalizeRequired(String value, String field) {
        String normalized = normalizeOptional(value);
        if (normalized == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, field + " is required");
        }
        return normalized;
    }

    private String normalizeOptional(String value) {
        if (value == null) {
            return null;
        }
        String normalized = value.trim();
        return normalized.isEmpty() ? null : normalized;
    }

    private String defaultIfBlank(String value, String fallback) {
        String normalized = normalizeOptional(value);
        return normalized == null ? fallback : normalized;
    }

    public record ResolvedEmailSettings(
            boolean enabled,
            String host,
            Integer port,
            String username,
            String password,
            String fromName,
            String fromAddress,
            String replyTo,
            EmailSecurity security) {

        public boolean configured() {
            return username != null && !username.isBlank()
                    && password != null && !password.isBlank()
                    && fromAddress != null && !fromAddress.isBlank()
                    && host != null && !host.isBlank()
                    && port != null;
        }
    }
}
