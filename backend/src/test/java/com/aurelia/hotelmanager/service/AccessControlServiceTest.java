package com.aurelia.hotelmanager.service;

import com.aurelia.hotelmanager.dto.response.RoleAccessResponse;
import com.aurelia.hotelmanager.model.Permission;
import com.aurelia.hotelmanager.model.Role;
import com.aurelia.hotelmanager.repository.PermissionRepository;
import com.aurelia.hotelmanager.repository.RoleRepository;
import com.aurelia.hotelmanager.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AccessControlServiceTest {

    @Mock
    private RoleRepository roleRepository;
    @Mock
    private PermissionRepository permissionRepository;
    @Mock
    private UserRepository userRepository;

    @InjectMocks
    private AccessControlService service;

    @Test
    void listRolesMapsEntitiesToResponses() {
        when(roleRepository.findAll(any(Sort.class)))
                .thenReturn(List.of(role(1L, "ADMIN"), role(2L, "STAFF")));

        List<RoleAccessResponse> roles = service.listRoles();

        assertThat(roles).extracting(RoleAccessResponse::name)
                .containsExactly("ADMIN", "STAFF");
    }

    @Test
    void createRoleNormalizesNameDescriptionAndPermissions() {
        when(roleRepository.existsByName("FRONT_DESK")).thenReturn(false);
        when(permissionRepository.findAllById(List.of(1L, 2L))).thenReturn(List.of(
                permission(1L, "GUEST_VIEW"),
                permission(2L, "GUEST_MANAGE")));
        when(roleRepository.save(any(Role.class))).thenAnswer(invocation -> {
            Role saved = invocation.getArgument(0);
            saved.setId(10L);
            return saved;
        });

        RoleAccessResponse response = service.createRole(
                "  front   desk  ", "  Front desk team  ", List.of(1L, 1L, 2L));

        assertThat(response.name()).isEqualTo("FRONT_DESK");
        assertThat(response.description()).isEqualTo("Front desk team");
        assertThat(response.permissions()).extracting(permission -> permission.code())
                .containsExactlyInAnyOrder("GUEST_VIEW", "GUEST_MANAGE");
    }

    @Test
    void createRoleRejectsDuplicateName() {
        when(roleRepository.existsByName("ADMIN")).thenReturn(true);

        assertThatThrownBy(() -> service.createRole("admin", null, List.of()))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        ex -> assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.CONFLICT));
    }

    @Test
    void createRoleRejectsBlankNameBeforeTouchingRepositories() {
        assertThatThrownBy(() -> service.createRole("   ", null, List.of()))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        ex -> assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST));

        verifyNoInteractions(roleRepository, permissionRepository);
    }

    @Test
    void createRoleRejectsUnknownPermissions() {
        when(roleRepository.existsByName("VIP")).thenReturn(false);
        when(permissionRepository.findAllById(List.of(1L, 2L)))
                .thenReturn(List.of(permission(1L, "GUEST_VIEW")));

        assertThatThrownBy(() -> service.createRole("vip", null, List.of(1L, 2L)))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        ex -> assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST));
    }

    @Test
    void updateRoleRejectsNameOwnedByAnotherRole() {
        when(roleRepository.findById(1L)).thenReturn(Optional.of(role(1L, "OLD")));
        when(roleRepository.findByName("NEW_NAME")).thenReturn(Optional.of(role(2L, "NEW_NAME")));

        assertThatThrownBy(() -> service.updateRole(1L, "new name", null, List.of()))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        ex -> assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.CONFLICT));
    }

    @Test
    void updateRoleUpdatesFields() {
        Role existing = role(1L, "OLD");
        when(roleRepository.findById(1L)).thenReturn(Optional.of(existing));
        when(roleRepository.findByName("NEW_NAME")).thenReturn(Optional.empty());
        when(permissionRepository.findAllById(List.of())).thenReturn(List.of());
        when(roleRepository.save(any(Role.class))).thenAnswer(invocation -> invocation.getArgument(0));

        RoleAccessResponse response = service.updateRole(1L, "new name", "  desc  ", List.of());

        assertThat(response.name()).isEqualTo("NEW_NAME");
        assertThat(response.description()).isEqualTo("desc");
        assertThat(response.permissions()).isEmpty();
    }

    @Test
    void deleteRoleRefusesAdminRole() {
        when(roleRepository.findById(1L)).thenReturn(Optional.of(role(1L, "ADMIN")));

        assertThatThrownBy(() -> service.deleteRole(1L))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        ex -> assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST));
    }

    @Test
    void deleteRoleRefusesRoleAssignedToAccounts() {
        when(roleRepository.findById(1L)).thenReturn(Optional.of(role(1L, "STAFF")));
        when(userRepository.existsByRoles_Id(1L)).thenReturn(true);

        assertThatThrownBy(() -> service.deleteRole(1L))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        ex -> assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.CONFLICT));
    }

    @Test
    void deleteRoleRemovesUnusedRole() {
        Role role = role(1L, "STAFF");
        when(roleRepository.findById(1L)).thenReturn(Optional.of(role));
        when(userRepository.existsByRoles_Id(1L)).thenReturn(false);

        service.deleteRole(1L);

        verify(roleRepository).delete(role);
    }

    @Test
    void replaceRolePermissionsReplacesWholeSet() {
        Role role = role(1L, "STAFF");
        Permission permission = permission(5L, "PAYMENT_VIEW");
        when(roleRepository.findById(1L)).thenReturn(Optional.of(role));
        when(permissionRepository.findAllById(List.of(5L))).thenReturn(List.of(permission));
        when(roleRepository.save(any(Role.class))).thenAnswer(invocation -> invocation.getArgument(0));

        RoleAccessResponse response = service.replaceRolePermissions(1L, List.of(5L));

        assertThat(response.permissions()).extracting(permissionResponse -> permissionResponse.code())
                .containsExactly("PAYMENT_VIEW");
    }

    @Test
    void missingRoleThrowsNotFound() {
        when(roleRepository.findById(99L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.deleteRole(99L))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        ex -> assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND));
    }

    private Role role(Long id, String name) {
        Role role = Role.builder().name(name).description("description").build();
        role.setId(id);
        return role;
    }

    private Permission permission(Long id, String code) {
        Permission permission = Permission.builder().code(code).name(code + " name").build();
        permission.setId(id);
        return permission;
    }
}
