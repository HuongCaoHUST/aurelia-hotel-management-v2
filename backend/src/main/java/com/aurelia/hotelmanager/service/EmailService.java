package com.aurelia.hotelmanager.service;

import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.mail.MailException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.io.UnsupportedEncodingException;

@Service
@RequiredArgsConstructor
public class EmailService {

    private final EmailSettingsService emailSettingsService;

    public void sendTestEmail(String recipient) {
        EmailSettingsService.ResolvedEmailSettings settings = emailSettingsService.resolved();
        if (!settings.enabled()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Email sending is disabled in Settings");
        }
        if (!settings.configured()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Email settings are incomplete. Enter the sender email and app password first");
        }

        sendEmail(
                settings,
                recipient,
                "Aurelia Hotel – Email configuration test",
                "This is a test email from Aurelia Hotel Management System.\n\n"
                        + "If you received this message, the SMTP configuration is working.",
                false);
    }

    public void sendHtmlEmail(String recipient, String subject, String html) {
        EmailSettingsService.ResolvedEmailSettings settings = emailSettingsService.resolved();
        if (!settings.enabled()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Email sending is disabled in Settings");
        }
        if (!settings.configured()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Email settings are incomplete");
        }
        sendEmail(settings, recipient, subject, html, true);
    }

    private void sendEmail(EmailSettingsService.ResolvedEmailSettings settings,
                           String recipient,
                           String subject,
                           String body,
                           boolean html) {
        JavaMailSender sender = emailSettingsService.createMailSender(settings);
        try {
            MimeMessage message = sender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, false, "UTF-8");
            helper.setFrom(
                    settings.fromAddress(),
                    settings.fromName() == null ? "Aurelia Hotel" : settings.fromName());
            helper.setTo(recipient);
            if (settings.replyTo() != null && !settings.replyTo().isBlank()) {
                helper.setReplyTo(settings.replyTo());
            }
            helper.setSubject(subject);
            helper.setText(body, html);
            sender.send(message);
        } catch (MessagingException | UnsupportedEncodingException | MailException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,
                    "Could not send email: " + rootMessage(exception));
        }
    }

    private String rootMessage(Exception exception) {
        Throwable cause = exception;
        while (cause.getCause() != null) {
            cause = cause.getCause();
        }
        String message = cause.getMessage();
        return message == null || message.isBlank()
                ? exception.getClass().getSimpleName()
                : message;
    }
}
