package com.aurelia.hotelmanager.service;

import com.aurelia.hotelmanager.dto.response.MobileLinkResponse;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class MobileLinkServiceTest {

    @Test
    void returnsExpoGoUrlFromDevServer() throws IOException {
        HttpServer server = HttpServer.create(new InetSocketAddress(0), 0);
        server.createContext("/_expo/open", exchange -> {
            assertEquals("GET", exchange.getRequestMethod());
            assertEquals("platform=ios", exchange.getRequestURI().getQuery());
            byte[] body = "{\"runtime\":\"expo\",\"url\":\"exps://demo.on.expo.app\"}"
                    .getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, body.length);
            try (OutputStream output = exchange.getResponseBody()) {
                output.write(body);
            }
        });
        server.start();
        try {
            MobileLinkService service = new MobileLinkService(
                    "http://127.0.0.1:" + server.getAddress().getPort());

            MobileLinkResponse response = service.getLink();

            assertEquals("exps://demo.on.expo.app", response.url());
        } finally {
            server.stop(0);
        }
    }

    @Test
    void returnsServiceUnavailableWhenDevServerDoesNotReturnUrl() throws IOException {
        HttpServer server = HttpServer.create(new InetSocketAddress(0), 0);
        server.createContext("/_expo/open", exchange -> {
            byte[] body = "{}".getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, body.length);
            try (OutputStream output = exchange.getResponseBody()) {
                output.write(body);
            }
        });
        server.start();
        try {
            MobileLinkService service = new MobileLinkService(
                    "http://127.0.0.1:" + server.getAddress().getPort());

            ResponseStatusException exception = assertThrows(
                    ResponseStatusException.class, service::getLink);

            assertEquals(503, exception.getStatusCode().value());
        } finally {
            server.stop(0);
        }
    }

    @Test
    void fallsBackToNextDevServerUrl() throws IOException {
        HttpServer server = HttpServer.create(new InetSocketAddress(0), 0);
        server.createContext("/_expo/open", exchange -> {
            byte[] body = "{\"runtime\":\"expo\",\"url\":\"exps://fallback.on.expo.app\"}"
                    .getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, body.length);
            try (OutputStream output = exchange.getResponseBody()) {
                output.write(body);
            }
        });
        server.start();
        try {
            MobileLinkService service = new MobileLinkService(
                    "http://127.0.0.1:1, http://127.0.0.1:" + server.getAddress().getPort());

            MobileLinkResponse response = service.getLink();

            assertEquals("exps://fallback.on.expo.app", response.url());
        } finally {
            server.stop(0);
        }
    }

    @Test
    void returnsServiceUnavailableWhenDevServerIsUnreachable() {
        MobileLinkService service = new MobileLinkService("http://127.0.0.1:1");

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class, service::getLink);

        assertEquals(503, exception.getStatusCode().value());
    }
}
