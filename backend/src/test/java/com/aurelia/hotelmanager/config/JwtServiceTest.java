package com.aurelia.hotelmanager.config;

import com.aurelia.hotelmanager.model.Role;
import com.aurelia.hotelmanager.model.User;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class JwtServiceTest {

    private static final String SECRET = base64("0123456789abcdef0123456789abcdef");
    private static final long EXPIRATION_MS = 3_600_000L;

    private final JwtService jwtService = new JwtService(SECRET, EXPIRATION_MS);

    @Test
    void generatedTokenCanBeReadBack() {
        User user = userWithRoles("ADMIN");

        String token = jwtService.generateToken(user);

        assertThat(token).isNotBlank();
        assertThat(jwtService.extractUsername(token)).isEqualTo("staff@aurelia.test");
    }

    @Test
    void tokenCarriesFirstRoleAsClaim() {
        String token = jwtService.generateToken(userWithRoles("MANAGER", "STAFF"));

        Claims claims = parse(token);

        assertThat(claims.getSubject()).isEqualTo("staff@aurelia.test");
        assertThat(claims.get("role", String.class)).isEqualTo("MANAGER");
    }

    @Test
    void userWithoutRolesGetsEmptyRoleClaim() {
        User user = User.builder().email("staff@aurelia.test").build();

        Claims claims = parse(jwtService.generateToken(user));

        assertThat(claims.get("role", String.class)).isEmpty();
    }

    @Test
    void expiredTokenIsRejected() {
        JwtService expiredService = new JwtService(SECRET, -1_000L);
        String token = expiredService.generateToken(userWithRoles("ADMIN"));

        assertThatThrownBy(() -> expiredService.extractUsername(token))
                .isInstanceOf(ExpiredJwtException.class);
    }

    @Test
    void tokenSignedWithAnotherKeyIsRejected() {
        String token = jwtService.generateToken(userWithRoles("ADMIN"));
        JwtService otherService = new JwtService(base64("fedcba9876543210fedcba9876543210"), EXPIRATION_MS);

        assertThatThrownBy(() -> otherService.extractUsername(token))
                .isInstanceOf(io.jsonwebtoken.JwtException.class);
    }

    private Claims parse(String token) {
        return Jwts.parserBuilder()
                .setSigningKey(Keys.hmacShaKeyFor(Decoders.BASE64.decode(SECRET)))
                .build()
                .parseClaimsJws(token)
                .getBody();
    }

    private User userWithRoles(String... roleNames) {
        java.util.Set<Role> roles = new java.util.LinkedHashSet<>();
        for (String name : roleNames) {
            roles.add(Role.builder().name(name).build());
        }
        return User.builder().email("staff@aurelia.test").roles(roles).build();
    }

    private static String base64(String value) {
        return Base64.getEncoder().encodeToString(value.getBytes(StandardCharsets.UTF_8));
    }
}
