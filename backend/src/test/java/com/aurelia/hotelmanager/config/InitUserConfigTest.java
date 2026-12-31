package com.aurelia.hotelmanager.config;

import com.aurelia.hotelmanager.model.AccountStatus;
import com.aurelia.hotelmanager.model.Permission;
import com.aurelia.hotelmanager.model.Role;
import com.aurelia.hotelmanager.model.User;
import com.aurelia.hotelmanager.repository.PermissionRepository;
import com.aurelia.hotelmanager.repository.RoleRepository;
import com.aurelia.hotelmanager.repository.UserRepository;
import com.aurelia.hotelmanager.service.AmenitySeedService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.lenient;

@ExtendWith(MockitoExtension.class)
class InitUserConfigTest {

    @Mock
    private PasswordEncoder passwordEncoder;
    @Mock
    private UserRepository userRepository;
    @Mock
    private RoleRepository roleRepository;
    @Mock
    private PermissionRepository permissionRepository;
    @Mock
    private AmenitySeedService amenitySeedService;

    private final Map<String, Role> rolesByName = new HashMap<>();
    private InitUserConfig config;

    @BeforeEach
    void setUp() {
        config = new InitUserConfig(passwordEncoder);
        ReflectionTestUtils.setField(config, "adminEmail", "admin@aurelia.com");
        ReflectionTestUtils.setField(config, "adminPassword", "admin123");
        ReflectionTestUtils.setField(config, "adminFirstName", "System");
        ReflectionTestUtils.setField(config, "adminLastName", "Administrator");

        lenient().when(roleRepository.findByName(anyString()))
                .thenAnswer(invocation -> Optional.ofNullable(rolesByName.get(invocation.getArgument(0))));
        lenient().when(roleRepository.save(any(Role.class))).thenAnswer(invocation -> {
            Role role = invocation.getArgument(0);
            rolesByName.put(role.getName(), role);
            return role;
        });
        lenient().when(permissionRepository.findByCode(anyString())).thenReturn(Optional.empty());
        lenient().when(permissionRepository.save(any(Permission.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        User admin = User.builder()
                .firstName("System")
                .lastName("Administrator")
                .email("admin@aurelia.com")
                .password("$2a$10$abcdefghijklmnopqrstuv")
                .status(AccountStatus.ACTIVE)
                .roles(new HashSet<>())
                .build();
        lenient().when(userRepository.findByEmail("admin@aurelia.com")).thenReturn(Optional.of(admin));
        lenient().when(userRepository.findAll()).thenReturn(List.of());
    }

    @Test
    void seedsOperationalPermissionsForDefaultRoles() throws Exception {
        runInitializer();

        assertThat(permissionCodes("ADMIN")).contains(
                "DASHBOARD_VIEW", "ROLE_MANAGE_ROLES", "STAFF_DELETE",
                "ROLE_CREATE", "ROLE_UPDATE", "ROLE_DELETE", "ROLE_MANAGE_PERMISSIONS",
                "ROOM_MANAGE_TYPES", "ROOM_MANAGE_ROOMS",
                "GUEST_VIEW", "GUEST_MANAGE",
                "RESERVATION_VIEW", "RESERVATION_MANAGE",
                "PAYMENT_VIEW", "PAYMENT_MANAGE",
                "SETTINGS_VIEW", "SETTINGS_MANAGE",
                "AMENITY_VIEW", "AMENITY_MANAGE",
                "HOUSEKEEPING_VIEW", "HOUSEKEEPING_MANAGE",
                "AUDIT_VIEW", "CHAT_VIEW", "CHAT_MANAGE", "ACCOUNT_UPDATE");

        assertThat(permissionCodes("MANAGER")).containsExactlyInAnyOrder(
                "DASHBOARD_VIEW", "ACCOUNT_UPDATE",
                "ROOM_MANAGE_TYPES", "ROOM_MANAGE_ROOMS",
                "GUEST_VIEW", "GUEST_MANAGE",
                "RESERVATION_VIEW", "RESERVATION_MANAGE",
                "PAYMENT_VIEW", "PAYMENT_MANAGE",
                "SETTINGS_VIEW", "SETTINGS_MANAGE",
                "AMENITY_VIEW", "AMENITY_MANAGE",
                "HOUSEKEEPING_VIEW", "HOUSEKEEPING_MANAGE",
                "AUDIT_VIEW", "CHAT_VIEW", "CHAT_MANAGE");
        assertThat(permissionCodes("MANAGER")).doesNotContain(
                "ROLE_MANAGE_ROLES", "STAFF_DELETE", "ROLE_CREATE",
                "ROLE_UPDATE", "ROLE_DELETE", "ROLE_MANAGE_PERMISSIONS");

        assertThat(permissionCodes("RECEPTIONIST")).containsExactlyInAnyOrder(
                "DASHBOARD_VIEW", "ACCOUNT_UPDATE",
                "GUEST_VIEW", "GUEST_MANAGE",
                "RESERVATION_VIEW", "RESERVATION_MANAGE",
                "PAYMENT_VIEW", "PAYMENT_MANAGE",
                "AMENITY_VIEW", "HOUSEKEEPING_VIEW",
                "CHAT_VIEW", "CHAT_MANAGE");
        assertThat(permissionCodes("RECEPTIONIST")).doesNotContain(
                "ROLE_MANAGE_ROLES", "SETTINGS_MANAGE", "ROOM_MANAGE_ROOMS", "AUDIT_VIEW");

        assertThat(permissionCodes("HOUSEKEEPER")).containsExactlyInAnyOrder(
                "ACCOUNT_UPDATE", "HOUSEKEEPING_VIEW", "HOUSEKEEPING_MANAGE");
        assertThat(permissionCodes("TECHNICIAN")).containsExactlyInAnyOrder(
                "ACCOUNT_UPDATE", "HOUSEKEEPING_VIEW", "HOUSEKEEPING_MANAGE");
    }

    @Test
    void addsMissingPermissionsToExistingDefaultRoles() throws Exception {
        Role existingReceptionist = Role.builder()
                .name("RECEPTIONIST")
                .description("Reservations and guest arrivals")
                .permissions(new HashSet<>())
                .build();
        rolesByName.put("RECEPTIONIST", existingReceptionist);

        runInitializer();

        assertThat(permissionCodes("RECEPTIONIST")).contains(
                "DASHBOARD_VIEW",
                "RESERVATION_VIEW", "RESERVATION_MANAGE",
                "GUEST_VIEW", "GUEST_MANAGE",
                "PAYMENT_VIEW", "PAYMENT_MANAGE",
                "CHAT_VIEW", "CHAT_MANAGE");
    }

    private void runInitializer() throws Exception {
        CommandLineRunner runner = config.initializeUsers(
                userRepository, roleRepository, permissionRepository, amenitySeedService);
        runner.run();
    }

    private Set<String> permissionCodes(String roleName) {
        Role role = rolesByName.get(roleName);
        assertThat(role).as("seeded role %s", roleName).isNotNull();
        return role.getPermissions().stream()
                .map(Permission::getCode)
                .collect(Collectors.toSet());
    }
}
