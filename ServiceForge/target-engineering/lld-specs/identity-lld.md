# Low-Level Design — Identity Module

**Module:** `com.serviceforge.identity`  
**Feature:** Authentication & Authorization (new — addresses HIGH security findings)

---

## 1. Class Diagram

```
identity/
├── model/
│   ├── User.java                (new)
│   └── UserRole.java            (new — enum: TECHNICIAN, DISPATCHER, ADMIN)
├── config/
│   ├── SecurityConfig.java      (new — filter chain, RBAC rules)
│   └── JwtUtil.java             (new — generate, validate, extract claims)
├── filter/
│   └── JwtAuthFilter.java       (new — OncePerRequestFilter)
├── controller/
│   ├── AuthController.java      (new — login, refresh)
│   └── UserController.java      (new — /users/me)
└── dto/
    ├── LoginRequest.java        (new — { username, password })
    ├── LoginResponse.java       (new — { token, refreshToken, expiresIn })
    └── UserProfile.java         (new — { id, username, role, technicianId })
```

---

## 2. User Model

```java
public class User {
    private Long id;
    private String username;
    private String passwordHash;
    private UserRole role;
    private Long technicianId;  // nullable — links TECHNICIAN users to their Technician record
}
```

---

## 3. Seed Data

| Username | Password (plain) | Role | technicianId |
|----------|:----------------:|------|:------------:|
| alice | alice123 | TECHNICIAN | 1 |
| bob | bob123 | TECHNICIAN | 2 |
| dispatcher1 | dispatch123 | DISPATCHER | — |
| admin | admin123 | ADMIN | — |

Passwords stored as BCrypt hashes in MockDataStore.

---

## 4. JwtUtil

| Method | Purpose |
|--------|---------|
| `generateToken(User user)` | Creates JWT with claims: sub=username, role=role, technicianId (optional). Expires in 1 hour. |
| `generateRefreshToken(User user)` | Creates JWT with sub=username only. Expires in 24 hours. |
| `validateToken(String token)` | Returns true if signature valid and not expired. |
| `extractUsername(String token)` | Extracts `sub` claim. |
| `extractRole(String token)` | Extracts `role` claim. |

**Secret:** `application.yml` property `jwt.secret` (256-bit key). Dev profile uses a hardcoded default.

---

## 5. JwtAuthFilter

```
OncePerRequestFilter:
1. Extract "Authorization: Bearer <token>" header.
2. If missing or empty → continue filter chain (SecurityConfig handles permitAll vs authenticated).
3. Validate token → if invalid, return 401.
4. Extract username + role → create UsernamePasswordAuthenticationToken with granted authority.
5. Set SecurityContextHolder.getContext().setAuthentication().
6. Continue filter chain.
```

---

## 6. SecurityConfig

```java
@Bean
SecurityFilterChain filterChain(HttpSecurity http) {
    http.csrf(csrf -> csrf.disable())
        .sessionManagement(sm -> sm.sessionCreationPolicy(STATELESS))
        .authorizeHttpRequests(auth -> auth
            .requestMatchers("/api/v1/auth/**").permitAll()
            .requestMatchers(HttpMethod.PUT, "/api/v1/parts/*/restock").hasRole("ADMIN")
            .requestMatchers(HttpMethod.GET, "/api/v1/users/me").authenticated()
            .requestMatchers(HttpMethod.POST, "/api/v1/jobs/**").hasAnyRole("DISPATCHER", "ADMIN")
            .requestMatchers(HttpMethod.PUT, "/api/v1/jobs/**").hasAnyRole("DISPATCHER", "ADMIN")
            .requestMatchers(HttpMethod.DELETE, "/api/v1/jobs/**").hasAnyRole("DISPATCHER", "ADMIN")
            .requestMatchers(HttpMethod.GET, "/api/v1/**").authenticated()
            .anyRequest().denyAll()
        )
        .addFilterBefore(jwtAuthFilter, UsernamePasswordAuthenticationFilter.class);
}
```

---

## 7. TECHNICIAN Data Isolation

When role is TECHNICIAN, the following endpoints filter by `technicianId` from JWT claims:
- `GET /api/v1/technicians/{id}` → 403 if `id` ≠ user's technicianId
- `GET /api/v1/technicians/{id}/jobs` → 403 if `id` ≠ user's technicianId

Dispatchers and admins see all data.
