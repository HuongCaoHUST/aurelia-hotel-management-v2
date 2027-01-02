package com.aurelia.hotelmanager.service;

import com.aurelia.hotelmanager.dto.request.SmartHvacControlRequest;
import com.aurelia.hotelmanager.dto.response.SmartHvacControlResponse;
import com.aurelia.hotelmanager.model.Reservation;
import com.aurelia.hotelmanager.model.ReservationStatus;
import com.aurelia.hotelmanager.repository.ReservationRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

@Service
public class SmartHvacService {

    private final ReservationRepository reservationRepository;
    private final RestClient restClient;
    private final String apiKey;

    public SmartHvacService(
            ReservationRepository reservationRepository,
            @Value("${smart-hvac.api-url:http://smart-hvac:3000}") String apiUrl,
            @Value("${smart-hvac.api-key:}") String apiKey) {
        this.reservationRepository = reservationRepository;
        this.restClient = RestClient.builder().baseUrl(apiUrl).build();
        this.apiKey = apiKey;
    }

    public SmartHvacControlResponse getControl(String reservationCode, String email) {
        requireCheckedInReservation(reservationCode, email);
        try {
            Map<?, ?> result = restClient.get()
                    .uri("/api/mobile-control")
                    .header("X-API-Key", requireApiKey())
                    .retrieve()
                    .body(Map.class);
            return result == null ? null : mapControl(result.get("controlState"));
        } catch (RestClientException exception) {
            throw unavailable(exception);
        }
    }

    public SmartHvacControlResponse updateControl(String reservationCode, SmartHvacControlRequest request) {
        requireCheckedInReservation(reservationCode, request.email());
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("device_id", "hvac-01");
        payload.put("power", request.power());
        payload.put("temp", request.temperature());
        payload.put("operationMode", request.operationMode());
        payload.put("fanPower", request.fanSpeed());
        payload.put("clientId", "mobile-" + reservationCode);
        payload.put("requestedAt", Instant.now().toString());
        try {
            Map<?, ?> result = restClient.post()
                    .uri("/api/mobile-control")
                    .header("X-API-Key", requireApiKey())
                    .body(payload)
                    .retrieve()
                    .body(Map.class);
            if (result == null) {
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "HVAC service returned no state");
            }
            return mapControl(result.get("command"));
        } catch (RestClientException exception) {
            throw unavailable(exception);
        }
    }

    private void requireCheckedInReservation(String reservationCode, String email) {
        Reservation reservation = reservationRepository
                .findByReservationCodeAndGuest_EmailIgnoreCase(reservationCode, email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Reservation not found"));
        if (reservation.getStatus() != ReservationStatus.CHECKED_IN) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Smart room controls are available after check-in");
        }
    }

    private String requireApiKey() {
        if (apiKey == null || apiKey.isBlank()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Smart HVAC server credentials are not configured");
        }
        return apiKey;
    }

    private SmartHvacControlResponse mapControl(Object value) {
        if (!(value instanceof Map<?, ?> control) || !(control.get("temp") instanceof Number temperature)) {
            return null;
        }
        return new SmartHvacControlResponse(
                Boolean.TRUE.equals(control.get("power")),
                temperature.doubleValue(),
                stringValue(control.get("operationMode")),
                stringValue(control.get("fanPower")),
                stringValue(control.get("lastModifiedAt") != null
                        ? control.get("lastModifiedAt") : control.get("time")),
                stringValue(control.get("lastModifiedBy") != null
                        ? control.get("lastModifiedBy") : control.get("clientId")));
    }

    private String stringValue(Object value) {
        return value == null ? null : String.valueOf(value);
    }

    private ResponseStatusException unavailable(RestClientException exception) {
        return new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                "Could not reach the smart HVAC service", exception);
    }
}
