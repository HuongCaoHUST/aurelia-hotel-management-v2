package com.aurelia.hotelmanager.service;

import com.aurelia.hotelmanager.dto.response.MobileLinkResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.server.ResponseStatusException;

import java.util.Arrays;
import java.util.List;
import java.util.Map;

@Service
public class MobileLinkService {

    private final List<RestClient> restClients;

    public MobileLinkService(
            @Value("${mobile.dev-server-url:http://mobile:8081,http://localhost:8081}") String devServerUrls) {
        SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
        requestFactory.setConnectTimeout(3000);
        requestFactory.setReadTimeout(8000);
        this.restClients = Arrays.stream(devServerUrls.split(","))
                .map(String::trim)
                .filter(url -> !url.isEmpty())
                .map(url -> RestClient.builder()
                        .baseUrl(url)
                        .requestFactory(requestFactory)
                        .build())
                .toList();
    }

    public MobileLinkResponse getLink() {
        ResponseStatusException lastError = new ResponseStatusException(
                HttpStatus.SERVICE_UNAVAILABLE,
                "Could not reach the mobile Expo container.");

        for (RestClient restClient : restClients) {
            Map<?, ?> body;
            try {
                body = restClient.get()
                        .uri("/_expo/open?platform=ios")
                        .accept(MediaType.APPLICATION_JSON)
                        .retrieve()
                        .body(Map.class);
            } catch (RestClientResponseException exception) {
                lastError = new ResponseStatusException(
                        HttpStatus.SERVICE_UNAVAILABLE,
                        "Mobile Expo dev server returned HTTP "
                                + exception.getStatusCode().value() + ".",
                        exception);
                continue;
            } catch (RestClientException exception) {
                lastError = new ResponseStatusException(
                        HttpStatus.SERVICE_UNAVAILABLE,
                        "Could not reach the mobile Expo container.",
                        exception);
                continue;
            }

            Object url = body == null ? null : body.get("url");
            if (url instanceof String value
                    && (value.startsWith("exp://") || value.startsWith("exps://"))) {
                return new MobileLinkResponse(value);
            }
            lastError = new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "The mobile Expo container has not published an Expo Go link yet.");
        }

        throw lastError;
    }
}
