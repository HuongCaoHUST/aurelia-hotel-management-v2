package com.aurelia.hotelmanager.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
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
@Table(name = "audit_logs")
public class AuditLog extends BaseEntity {

    @Column(length = 40)
    private String action;

    @Column(length = 60)
    private String entityType;

    @Column(length = 80)
    private String entityId;

    @Column(length = 500)
    private String description;

    private Long actorId;

    @Column(length = 160)
    private String actorName;

    @Column(length = 80)
    private String actorRole;

    @Column(length = 60)
    private String ipAddress;
}
