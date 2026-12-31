package com.aurelia.hotelmanager.config;

import com.aurelia.hotelmanager.model.AccountStatus;
import com.aurelia.hotelmanager.model.Permission;
import com.aurelia.hotelmanager.model.Role;
import com.aurelia.hotelmanager.model.User;
import com.aurelia.hotelmanager.repository.PermissionRepository;
import com.aurelia.hotelmanager.repository.UserRepository;
import com.aurelia.hotelmanager.repository.RoleRepository;
import com.aurelia.hotelmanager.service.AmenitySeedService;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Objects;

@Configuration
@RequiredArgsConstructor
public class InitUserConfig {

    private final PasswordEncoder passwordEncoder;

    @Value("${admin.email}")
    private String adminEmail;

    @Value("${admin.password}")
    private String adminPassword;

    @Value("${admin.first-name}")
    private String adminFirstName;

    @Value("${admin.last-name}")
    private String adminLastName;

    @Bean
    public CommandLineRunner initializeUsers(UserRepository userRepository,
                                             RoleRepository roleRepository,
                                             PermissionRepository permissionRepository,
                                             AmenitySeedService amenitySeedService) {
        return args -> {
            Role adminRole = roleRepository.findByName("ADMIN")
                    .orElseGet(() -> roleRepository.save(Role.builder()
                            .name("ADMIN")
                            .description("System administrator")
                            .build()));
            Role managerRole = ensureRole(roleRepository, "MANAGER", "Oversees daily hotel performance");
            Role receptionistRole = ensureRole(roleRepository, "RECEPTIONIST", "Reservations and guest arrivals");
            Role housekeeperRole = ensureRole(roleRepository, "HOUSEKEEPER", "Room readiness and service");
            Role technicianRole = ensureRole(roleRepository, "TECHNICIAN", "Repairs and room operations");

            Permission dashboardView = permissionRepository.findByCode("DASHBOARD_VIEW")
                    .orElseGet(() -> permissionRepository.save(Permission.builder()
                            .code("DASHBOARD_VIEW")
                            .name("View dashboard")
                            .description("View the staff dashboard")
                            .build()));
            Permission manageRoles = permissionRepository.findByCode("ROLE_MANAGE_ROLES")
                    .orElseGet(() -> permissionRepository.save(Permission.builder()
                            .code("ROLE_MANAGE_ROLES")
                            .name("Manage staff accounts")
                            .description("Manage staff accounts and access")
                            .build()));
            Permission updateAccount = permissionRepository.findByCode("ACCOUNT_UPDATE")
                    .orElseGet(() -> permissionRepository.save(Permission.builder()
                            .code("ACCOUNT_UPDATE")
                            .name("Update account information")
                            .description("Update your own account information")
                            .build()));
            Permission createRole = permissionRepository.findByCode("ROLE_CREATE")
                    .orElseGet(() -> permissionRepository.save(Permission.builder()
                            .code("ROLE_CREATE")
                            .name("Create roles")
                            .description("Create new access roles")
                            .build()));
            Permission updateRole = permissionRepository.findByCode("ROLE_UPDATE")
                    .orElseGet(() -> permissionRepository.save(Permission.builder()
                            .code("ROLE_UPDATE")
                            .name("Edit roles")
                            .description("Update role names and descriptions")
                            .build()));
            Permission deleteRole = permissionRepository.findByCode("ROLE_DELETE")
                    .orElseGet(() -> permissionRepository.save(Permission.builder()
                            .code("ROLE_DELETE")
                            .name("Delete roles")
                            .description("Delete roles that are no longer needed")
                            .build()));
            Permission managePermissions = permissionRepository.findByCode("ROLE_MANAGE_PERMISSIONS")
                    .orElseGet(() -> permissionRepository.save(Permission.builder()
                            .code("ROLE_MANAGE_PERMISSIONS")
                            .name("Update permissions")
                            .description("Assign permissions to access roles")
                            .build()));
            Permission manageRoomTypes = permissionRepository.findByCode("ROOM_MANAGE_TYPES")
                    .orElseGet(() -> permissionRepository.save(Permission.builder()
                            .code("ROOM_MANAGE_TYPES")
                            .name("Manage room types")
                            .description("Create and update hotel room types")
                            .build()));
            Permission manageRooms = permissionRepository.findByCode("ROOM_MANAGE_ROOMS")
                    .orElseGet(() -> permissionRepository.save(Permission.builder()
                            .code("ROOM_MANAGE_ROOMS")
                            .name("Manage rooms")
                            .description("View and create hotel rooms")
                            .build()));
            Permission viewGuests = permissionRepository.findByCode("GUEST_VIEW")
                    .orElseGet(() -> permissionRepository.save(Permission.builder()
                            .code("GUEST_VIEW")
                            .name("View guests")
                            .description("View guest profiles and contact details")
                            .build()));
            Permission manageGuests = permissionRepository.findByCode("GUEST_MANAGE")
                    .orElseGet(() -> permissionRepository.save(Permission.builder()
                            .code("GUEST_MANAGE")
                            .name("Manage guests")
                            .description("Create, update and delete guest profiles")
                            .build()));
            Permission viewReservations = permissionRepository.findByCode("RESERVATION_VIEW")
                    .orElseGet(() -> permissionRepository.save(Permission.builder()
                            .code("RESERVATION_VIEW")
                            .name("View reservations")
                            .description("View reservations and room availability")
                            .build()));
            Permission manageReservations = permissionRepository.findByCode("RESERVATION_MANAGE")
                    .orElseGet(() -> permissionRepository.save(Permission.builder()
                            .code("RESERVATION_MANAGE")
                            .name("Manage reservations")
                            .description("Create, edit, confirm, check in and check out reservations")
                            .build()));
            Permission viewPayments = permissionRepository.findByCode("PAYMENT_VIEW")
                    .orElseGet(() -> permissionRepository.save(Permission.builder()
                            .code("PAYMENT_VIEW")
                            .name("View payments")
                            .description("View reservation payments and balances")
                            .build()));
            Permission managePayments = permissionRepository.findByCode("PAYMENT_MANAGE")
                    .orElseGet(() -> permissionRepository.save(Permission.builder()
                            .code("PAYMENT_MANAGE")
                            .name("Manage payments")
                            .description("Record payments and issue refunds")
                            .build()));
            Permission viewSettings = permissionRepository.findByCode("SETTINGS_VIEW")
                    .orElseGet(() -> permissionRepository.save(Permission.builder()
                            .code("SETTINGS_VIEW")
                            .name("View settings")
                            .description("View workspace and email settings")
                            .build()));
            Permission manageSettings = permissionRepository.findByCode("SETTINGS_MANAGE")
                    .orElseGet(() -> permissionRepository.save(Permission.builder()
                            .code("SETTINGS_MANAGE")
                            .name("Manage settings")
                            .description("Update workspace and email settings")
                            .build()));
            Permission viewAmenities = permissionRepository.findByCode("AMENITY_VIEW")
                    .orElseGet(() -> permissionRepository.save(Permission.builder()
                            .code("AMENITY_VIEW")
                            .name("View amenities")
                            .description("View hotel amenities and room type amenities")
                            .build()));
            Permission manageAmenities = permissionRepository.findByCode("AMENITY_MANAGE")
                    .orElseGet(() -> permissionRepository.save(Permission.builder()
                            .code("AMENITY_MANAGE")
                            .name("Manage amenities")
                            .description("Create, update and delete hotel amenities")
                            .build()));
            Permission viewHousekeeping = permissionRepository.findByCode("HOUSEKEEPING_VIEW")
                    .orElseGet(() -> permissionRepository.save(Permission.builder()
                            .code("HOUSEKEEPING_VIEW")
                            .name("View housekeeping board")
                            .description("View cleaning and maintenance tasks")
                            .build()));
            Permission manageHousekeeping = permissionRepository.findByCode("HOUSEKEEPING_MANAGE")
                    .orElseGet(() -> permissionRepository.save(Permission.builder()
                            .code("HOUSEKEEPING_MANAGE")
                            .name("Manage housekeeping board")
                            .description("Create, assign, update and delete housekeeping tasks")
                            .build()));
            Permission viewAuditLog = permissionRepository.findByCode("AUDIT_VIEW")
                    .orElseGet(() -> permissionRepository.save(Permission.builder()
                            .code("AUDIT_VIEW")
                            .name("View audit log")
                            .description("View the staff activity and access log")
                            .build()));
            Permission viewChat = permissionRepository.findByCode("CHAT_VIEW")
                    .orElseGet(() -> permissionRepository.save(Permission.builder()
                            .code("CHAT_VIEW")
                            .name("View guest messages")
                            .description("View customer chat conversations")
                            .build()));
            Permission manageChat = permissionRepository.findByCode("CHAT_MANAGE")
                    .orElseGet(() -> permissionRepository.save(Permission.builder()
                            .code("CHAT_MANAGE")
                            .name("Reply to guest messages")
                            .description("Reply to customer chat conversations")
                            .build()));
            Permission deleteStaffAccount = permissionRepository.findByCode("STAFF_DELETE")
                    .orElseGet(() -> permissionRepository.save(Permission.builder()
                            .code("STAFF_DELETE")
                            .name("Delete staff accounts")
                            .description("Permanently remove staff accounts")
                            .build()));
            // ADMIN: full access, including staff account and role administration.
            addPermissions(roleRepository, adminRole,
                    dashboardView, updateAccount,
                    manageRoles, deleteStaffAccount,
                    createRole, updateRole, deleteRole, managePermissions,
                    manageRoomTypes, manageRooms,
                    viewGuests, manageGuests,
                    viewReservations, manageReservations,
                    viewPayments, managePayments,
                    viewSettings, manageSettings,
                    viewAmenities, manageAmenities,
                    viewHousekeeping, manageHousekeeping,
                    viewAuditLog, viewChat, manageChat);

            // MANAGER: operates the hotel end to end, but does not administer accounts or roles.
            addPermissions(roleRepository, managerRole,
                    dashboardView, updateAccount,
                    manageRoomTypes, manageRooms,
                    viewGuests, manageGuests,
                    viewReservations, manageReservations,
                    viewPayments, managePayments,
                    viewSettings, manageSettings,
                    viewAmenities, manageAmenities,
                    viewHousekeeping, manageHousekeeping,
                    viewAuditLog, viewChat, manageChat);

            // RECEPTIONIST: front desk work — reservations, guests, payments, chat and room readiness.
            addPermissions(roleRepository, receptionistRole,
                    dashboardView, updateAccount,
                    viewGuests, manageGuests,
                    viewReservations, manageReservations,
                    viewPayments, managePayments,
                    viewAmenities, viewHousekeeping,
                    viewChat, manageChat);

            // HOUSEKEEPER: room readiness and cleaning tasks only.
            addPermissions(roleRepository, housekeeperRole,
                    updateAccount, viewHousekeeping, manageHousekeeping);

            // TECHNICIAN: repairs and maintenance tasks only.
            addPermissions(roleRepository, technicianRole,
                    updateAccount, viewHousekeeping, manageHousekeeping);

            userRepository.findByEmail(adminEmail).ifPresentOrElse(user -> {
                user.getRoles().add(adminRole);
                user.setStatus(AccountStatus.ACTIVE);
                userRepository.save(user);
            }, () -> {
                User admin = User.builder()
                        .firstName(adminFirstName)
                        .lastName(adminLastName)
                        .email(adminEmail)
                        .password(passwordEncoder.encode(adminPassword))
                        .status(AccountStatus.ACTIVE)
                        .build();
                admin.getRoles().add(adminRole);
                userRepository.save(admin);
            });

            userRepository.findAll().forEach(user -> {
            if (user.getPassword() != null && !isBcryptHash(user.getPassword())) {
                user.setPassword(passwordEncoder.encode(user.getPassword()));
                userRepository.save(user);
            }
            });

            seedDefaultAmenities(amenitySeedService);
        };
    }

    private void addPermissions(RoleRepository roleRepository, Role role, Permission... permissions) {
        boolean changed = false;
        for (Permission permission : permissions) {
            changed |= role.getPermissions().add(permission);
        }
        if (changed) {
            roleRepository.save(role);
        }
    }

    private void seedDefaultAmenities(AmenitySeedService amenitySeedService) {
        amenitySeedService.seedIfEmpty();
    }

    private boolean isBcryptHash(String password) {
        return password.startsWith("$2a$")
                || password.startsWith("$2b$")
                || password.startsWith("$2y$");
    }

    private Role ensureRole(RoleRepository roleRepository, String name, String description) {
        Role role = roleRepository.findByName(name)
                .orElseGet(() -> roleRepository.save(Role.builder()
                        .name(name)
                        .description(description)
                        .build()));
        if (!Objects.equals(role.getDescription(), description)) {
            role.setDescription(description);
            role = roleRepository.save(role);
        }
        return role;
    }
}
