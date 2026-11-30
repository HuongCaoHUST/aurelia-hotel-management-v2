package com.aurelia.hotelmanager.service;

import com.aurelia.hotelmanager.dto.request.GuestRequest;
import com.aurelia.hotelmanager.dto.response.GuestResponse;
import com.aurelia.hotelmanager.model.Guest;
import com.aurelia.hotelmanager.repository.GuestRepository;
import com.aurelia.hotelmanager.repository.ReservationRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Locale;
import java.util.stream.Stream;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class GuestService {

    private final GuestRepository guestRepository;
    private final ReservationRepository reservationRepository;

    public List<GuestResponse> list(String query) {
        String needle = normalizeQuery(query);
        return guestRepository.findAll(Sort.by(Sort.Direction.DESC, "createdAt")).stream()
                .filter(guest -> matches(guest, needle))
                .map(this::toResponse)
                .toList();
    }

    public GuestResponse get(Long id) {
        return toResponse(findGuest(id));
    }

    @Transactional
    public GuestResponse create(GuestRequest request) {
        String email = normalizeOptional(request.getEmail());
        String identityNumber = normalizeOptional(request.getIdentityNumber());
        ensureEmailAvailable(email, null);
        ensureIdentityAvailable(identityNumber, null);

        Guest guest = Guest.builder()
                .firstName(normalizeRequired(request.getFirstName()))
                .lastName(normalizeRequired(request.getLastName()))
                .email(email == null ? null : email.toLowerCase(Locale.ROOT))
                .phone(normalizeOptional(request.getPhone()))
                .identityNumber(identityNumber)
                .nationality(normalizeOptional(request.getNationality()))
                .dateOfBirth(request.getDateOfBirth())
                .address(normalizeOptional(request.getAddress()))
                .notes(normalizeOptional(request.getNotes()))
                .build();

        return toResponse(guestRepository.save(guest));
    }

    @Transactional
    public GuestResponse update(Long id, GuestRequest request) {
        Guest guest = findGuest(id);
        String email = normalizeOptional(request.getEmail());
        String identityNumber = normalizeOptional(request.getIdentityNumber());
        ensureEmailAvailable(email, id);
        ensureIdentityAvailable(identityNumber, id);

        guest.setFirstName(normalizeRequired(request.getFirstName()));
        guest.setLastName(normalizeRequired(request.getLastName()));
        guest.setEmail(email == null ? null : email.toLowerCase(Locale.ROOT));
        guest.setPhone(normalizeOptional(request.getPhone()));
        guest.setIdentityNumber(identityNumber);
        guest.setNationality(normalizeOptional(request.getNationality()));
        guest.setDateOfBirth(request.getDateOfBirth());
        guest.setAddress(normalizeOptional(request.getAddress()));
        guest.setNotes(normalizeOptional(request.getNotes()));

        return toResponse(guestRepository.save(guest));
    }

    @Transactional
    public void delete(Long id) {
        Guest guest = findGuest(id);
        if (reservationRepository.existsByGuestId(id)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Guest is linked to a reservation and cannot be deleted");
        }
        guestRepository.delete(guest);
    }

    private Guest findGuest(Long id) {
        return guestRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Guest not found"));
    }

    private void ensureEmailAvailable(String email, Long currentId) {
        if (email == null) {
            return;
        }
        guestRepository.findByEmailIgnoreCase(email).ifPresent(existing -> {
            if (currentId == null || !existing.getId().equals(currentId)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "Email is already used by another guest");
            }
        });
    }

    private void ensureIdentityAvailable(String identityNumber, Long currentId) {
        if (identityNumber == null) {
            return;
        }
        boolean exists = currentId == null
                ? guestRepository.existsByIdentityNumber(identityNumber)
                : guestRepository.existsByIdentityNumberAndIdNot(identityNumber, currentId);
        if (exists) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Identity number is already used by another guest");
        }
    }

    private boolean matches(Guest guest, String needle) {
        if (needle.isEmpty()) {
            return true;
        }
        return Stream.of(
                        guest.getFirstName(),
                        guest.getLastName(),
                        guest.getEmail(),
                        guest.getPhone(),
                        guest.getIdentityNumber(),
                        guest.getNationality())
                .filter(value -> value != null)
                .map(value -> value.toLowerCase(Locale.ROOT))
                .anyMatch(value -> value.contains(needle));
    }

    private GuestResponse toResponse(Guest guest) {
        return new GuestResponse(
                guest.getId(),
                guest.getFirstName(),
                guest.getLastName(),
                (guest.getFirstName() + " " + guest.getLastName()).trim(),
                guest.getEmail(),
                guest.getPhone(),
                guest.getIdentityNumber(),
                guest.getNationality(),
                guest.getDateOfBirth(),
                guest.getAddress(),
                guest.getNotes(),
                reservationRepository.countByGuestId(guest.getId()),
                guest.getCreatedAt(),
                guest.getUpdatedAt());
    }

    private String normalizeQuery(String value) {
        return value == null ? "" : value.trim().toLowerCase(Locale.ROOT);
    }

    private String normalizeRequired(String value) {
        String normalized = value == null ? "" : value.trim().replaceAll("\\s+", " ");
        if (normalized.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Guest name cannot be empty");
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
}
