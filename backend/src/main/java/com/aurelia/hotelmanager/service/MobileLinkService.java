package com.aurelia.hotelmanager.service;

import com.aurelia.hotelmanager.dto.response.MobileLinkResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;

@Service
public class MobileLinkService {

    private final RestClient restClient;

    public MobileLinkService(@Value("${mobile.dev-server-url:http://localhost:8081}") String devServerUrl) {
        SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
        requestFactory.setConnectTimeout(3000);
        requestFactory.setReadTimeout(5000);
        this.restClient = RestClient.builder()
                .baseUrl(devServerUrl)
                .requestFactory(requestFactory)
                .build();
    }

    public MobileLinkResponse getLink() {
        Map<?, ?> body;
        try {
            body = restClient.get()
                    .uri("/_expo/open?platform=ios")
                    .accept(MediaType.APPLICATION_JSON)
                    .retrieve()
                    .body(Map.class);
        } catch (RestClientException exception) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Could not reach the mobile Expo container.",
                    exception);
        }

        Object url = body == null ? null : body.get("url");
        if (url instanceof String value
                && (value.startsWith("exp://") || value.startsWith("exps://"))) {
            return new MobileLinkResponse(value);
        }
        throw new ResponseStatusException(
                HttpStatus.SERVICE_UNAVAILABLE,
                "The mobile Expo container has not published an Expo Go link yet.");
    }
}
