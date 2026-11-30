package com.aurelia.hotelmanager.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Entity
@Table(name = "email_settings")
public class EmailSetting extends BaseEntity {

    @Builder.Default
    @Column(nullable = false)
    private boolean enabled = false;

    @Builder.Default
    @Column(nullable = false, length = 120)
    private String host = "smtp.gmail.com";

    @Builder.Default
    @Column(nullable = false)
    private Integer port = 587;

    @Column(length = 160)
    private String username;

    @Column(length = 1000)
    private String passwordEncrypted;

    @Builder.Default
    @Column(length = 120)
    private String fromName = "Aurelia Hotel";

    @Column(length = 160)
    private String fromAddress;

    @Column(length = 160)
    private String replyTo;

    @Builder.Default
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private EmailSecurity security = EmailSecurity.STARTTLS;
}
