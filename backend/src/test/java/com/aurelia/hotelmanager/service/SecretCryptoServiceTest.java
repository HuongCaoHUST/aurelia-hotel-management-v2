package com.aurelia.hotelmanager.service;

import org.junit.jupiter.api.Test;

import java.util.Base64;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class SecretCryptoServiceTest {

    private final SecretCryptoService service = new SecretCryptoService("local-test-secret");

    @Test
    void encryptReturnsNullWhenValueIsNull() {
        assertThat(service.encrypt(null)).isNull();
    }

    @Test
    void decryptReturnsNullWhenValueIsNull() {
        assertThat(service.decrypt(null)).isNull();
    }

    @Test
    void decryptReturnsNullWhenValueIsBlank() {
        assertThat(service.decrypt("   ")).isNull();
    }

    @Test
    void roundTripReturnsOriginalValue() {
        String encrypted = service.encrypt("smtp-password");

        assertThat(encrypted).isNotEqualTo("smtp-password");
        assertThat(service.decrypt(encrypted)).isEqualTo("smtp-password");
    }

    @Test
    void roundTripSupportsUnicode() {
        String value = "Mật khẩu tiếng Việt 🔐";

        assertThat(service.decrypt(service.encrypt(value))).isEqualTo(value);
    }

    @Test
    void encryptUsesRandomIvSoCiphertextsDiffer() {
        String first = service.encrypt("same-value");
        String second = service.encrypt("same-value");

        assertThat(first).isNotEqualTo(second);
        assertThat(service.decrypt(first)).isEqualTo("same-value");
        assertThat(service.decrypt(second)).isEqualTo("same-value");
    }

    @Test
    void decryptThrowsWhenPayloadIsNotBase64() {
        assertThatThrownBy(() -> service.decrypt("not-base64-$$$"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("Could not decrypt");
    }

    @Test
    void decryptThrowsWhenCiphertextIsTampered() {
        byte[] payload = Base64.getDecoder().decode(service.encrypt("secret"));
        payload[payload.length - 1] = (byte) (payload[payload.length - 1] ^ 0xFF);
        String tampered = Base64.getEncoder().encodeToString(payload);

        assertThatThrownBy(() -> service.decrypt(tampered))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("Could not decrypt");
    }
}
