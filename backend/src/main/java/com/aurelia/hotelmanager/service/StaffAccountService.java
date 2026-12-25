package com.aurelia.hotelmanager.service;

import com.aurelia.hotelmanager.dto.request.StaffAccountRequest;
import com.aurelia.hotelmanager.dto.request.StaffAccountUpdateRequest;
import com.aurelia.hotelmanager.dto.response.PageResponse;
import com.aurelia.hotelmanager.dto.response.StaffAccountResponse;
import com.aurelia.hotelmanager.mapper.StaffAccountMapper;
import com.aurelia.hotelmanager.model.AccountStatus;
import com.aurelia.hotelmanager.model.Role;
import com.aurelia.hotelmanager.model.User;
import com.aurelia.hotelmanager.repository.RoleRepository;
import com.aurelia.hotelmanager.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;

@Service
@RequiredArgsConstructor
public class StaffAccountService {

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final PasswordEncoder passwordEncoder;
    private final AvatarStorageService avatarStorageService;
    private final StaffAccountMapper staffAccountMapper;

    public PageResponse<StaffAccountResponse> list(String status,
                                                   String sort,
                                                   String query,
                                                   int page,
                                                   int size) {
        String needle = query == null ? "" : query.trim().toLowerCase(Locale.ROOT);
        AccountStatus statusFilter = null;
        if (status != null && !status.isBlank() && !status.equalsIgnoreCase("ALL")) {
            try {
                statusFilter = AccountStatus.valueOf(status.trim().toUpperCase(Locale.ROOT));
            } catch (IllegalArgumentException ignored) {
                statusFilter = null;
            }
        }
        AccountStatus finalStatus = statusFilter;

        List<StaffAccountResponse> staff = userRepository.findAllByOrderByCreatedAtDesc().stream()
                .filter(this::isManagedStaff)
                .filter(user -> finalStatus == null || user.getStatus() == finalStatus)
                .filter(user -> needle.isEmpty() || matchesStaff(user, needle))
                .sorted(staffComparator(sort))
                .map(staffAccountMapper::toResponse)
                .toList();
        return PageResponse.of(staff, page, size);
    }

    private boolean matchesStaff(User user, String needle) {
        String name = (user.getFirstName() + " " + user.getLastName()).trim();
        String roles = user.getRoles().stream()
                .map(Role::getName)
                .collect(Collectors.joining(" "));
        return Stream.of(name, user.getEmail(), user.getDepartment(), roles)
                .filter(value -> value != null)
                .anyMatch(value -> value.toLowerCase(Locale.ROOT).contains(needle));
    }

    private java.util.Comparator<User> staffComparator(String sort) {
        String value = sort == null ? "newest" : sort.toLowerCase(Locale.ROOT);
        if (value.equals("name")) {
            return java.util.Comparator.comparing(
                    user -> (user.getFirstName() + " " + user.getLastName()).trim(),
                    String.CASE_INSENSITIVE_ORDER);
        }
        if (value.equals("oldest")) {
            return java.util.Comparator.comparing(User::getCreatedAt,
                    java.util.Comparator.nullsLast(java.util.Comparator.naturalOrder()));
        }
        return java.util.Comparator.comparing(User::getCreatedAt,
                java.util.Comparator.nullsLast(java.util.Comparator.reverseOrder()));
    }

    public StaffAccountResponse create(StaffAccountRequest request) {
        return create(request, null);
    }

    public StaffAccountResponse create(StaffAccountRequest request, MultipartFile avatar) {
        String email = normalizeEmail(request.getEmail());
        ensureEmailAvailable(email, null);
        NameParts name = parseName(request.getFullName());
        Role role = getStaffRole(request.getRoleName());

        User user = User.builder()
                .firstName(name.firstName())
                .lastName(name.lastName())
                .email(email)
                .department(normalizeOptional(request.getDepartment()))
                .password(passwordEncoder.encode(request.getPassword()))
                .status(AccountStatus.ACTIVE)
                .roles(new java.util.HashSet<>(Set.of(role)))
                .build();

        User saved = userRepository.save(user);
        if (avatar != null && !avatar.isEmpty()) {
            try {
                avatarStorageService.upload(saved, avatar, "/auth/staff/" + saved.getId() + "/avatar");
            } catch (RuntimeException exception) {
                userRepository.delete(saved);
                throw exception;
            }
        }
        return staffAccountMapper.toResponse(saved);
    }

    public StaffAccountResponse update(Long id, StaffAccountUpdateRequest request) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Staff account not found"));
        String email = normalizeEmail(request.getEmail());
        ensureEmailAvailable(email, id);
        NameParts name = parseName(request.getFullName());
        Role role = getStaffRole(request.getRoleName());

        user.setFirstName(name.firstName());
        user.setLastName(name.lastName());
        user.setEmail(email);
        user.setDepartment(normalizeOptional(request.getDepartment()));
        user.setRoles(new java.util.HashSet<>(Set.of(role)));
        user.setStatus(resolveStatus(request));

        return staffAccountMapper.toResponse(userRepository.save(user));
    }

    public void delete(Long id) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Staff account not found"));
        if (!isManagedStaff(user)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Cannot delete an administrator account");
        }
        avatarStorageService.delete(user);
        userRepository.delete(user);
    }

    private boolean isManagedStaff(User user) {
        return user.getRoles().stream()
                .noneMatch(role -> "ADMIN".equalsIgnoreCase(role.getName()));
    }

    private AccountStatus resolveStatus(StaffAccountUpdateRequest request) {
        if (request.getStatus() == null) {
            return request.getEnabled() ? AccountStatus.ACTIVE : AccountStatus.SUSPENDED;
        }
        if (request.getStatus() == AccountStatus.INACTIVE) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Staff accounts cannot be set to inactive");
        }
        return request.getStatus();
    }

    private Role getStaffRole(String roleName) {
        String normalized = normalizeRole(roleName);
        if ("ADMIN".equals(normalized)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "The ADMIN role cannot be assigned to staff accounts");
        }
        return roleRepository.findByName(normalized)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Role not found; choose a role from the list"));
    }

    private void ensureEmailAvailable(String email, Long currentId) {
        userRepository.findByEmail(email).ifPresent(existing -> {
            if (currentId == null || !existing.getId().equals(currentId)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "Email is already used by another account");
            }
        });
    }

    private NameParts parseName(String fullName) {
        String normalized = fullName == null ? "" : fullName.trim().replaceAll("\\s+", " ");
        String[] parts = normalized.split(" ");
        if (parts.length < 2 || parts[0].isBlank() || parts[parts.length - 1].isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Full name must include first and last name");
        }
        String firstName = parts[0];
        String lastName = Arrays.stream(parts).skip(1).collect(Collectors.joining(" "));
        return new NameParts(firstName, lastName);
    }

    private String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }

    private String normalizeOptional(String value) {
        if (value == null) return null;
        String normalized = value.trim();
        return normalized.isEmpty() ? null : normalized;
    }

    private String normalizeRole(String roleName) {
        return roleName.trim().replace('-', '_').replace(' ', '_').toUpperCase(Locale.ROOT);
    }

    private record NameParts(String firstName, String lastName) {
    }
}
