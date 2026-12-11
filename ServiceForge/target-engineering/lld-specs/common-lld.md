# Low-Level Design — Common Module

**Module:** `com.serviceforge.common`  
**Purpose:** Shared DTOs, global exception handling, cross-cutting configuration

---

## 1. Class Diagram

```
common/
├── dto/
│   └── ApiError.java                (existing — relocated)
├── exception/
│   └── GlobalExceptionHandler.java  (new — @RestControllerAdvice)
└── config/
    └── LegacyRedirectConfig.java    (new — 301 redirects for /api/ → /api/v1/)
```

---

## 2. GlobalExceptionHandler

```java
@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<ApiError> handleBadRequest(IllegalArgumentException ex) {
        return ResponseEntity.badRequest()
                .body(new ApiError(ex.getMessage()));
    }

    @ExceptionHandler(NoSuchElementException.class)
    public ResponseEntity<ApiError> handleNotFound(NoSuchElementException ex) {
        return ResponseEntity.status(404)
                .body(new ApiError(ex.getMessage()));
    }

    @ExceptionHandler(IllegalStateException.class)
    public ResponseEntity<ApiError> handleConflict(IllegalStateException ex) {
        return ResponseEntity.status(409)
                .body(new ApiError(ex.getMessage()));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ApiError> handleValidation(MethodArgumentNotValidException ex) {
        String message = ex.getBindingResult().getFieldErrors().stream()
                .map(e -> e.getField() + ": " + e.getDefaultMessage())
                .collect(Collectors.joining(", "));
        return ResponseEntity.badRequest()
                .body(new ApiError("Validation failed: " + message));
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ApiError> handleGeneric(Exception ex) {
        return ResponseEntity.status(500)
                .body(new ApiError("Internal server error"));
    }
}
```

**Key:** Existing error message strings are preserved. Controllers throw the same exceptions with the same messages — the handler just centralizes the catch.

---

## 3. LegacyRedirectConfig

```java
@Configuration
public class LegacyRedirectConfig implements WebMvcConfigurer {
    @Override
    public void addViewControllers(ViewControllerRegistry registry) {
        registry.addRedirectViewController("/api/technicians", "/api/v1/technicians")
                .setStatusCode(HttpStatus.MOVED_PERMANENTLY);
        // ... same for all 7 endpoints
    }
}
```

Redirects are removed in the release following Wave 1.

---

## 4. Impact on Existing Controllers

**Before (current):**
```java
@GetMapping("/{id}")
public ResponseEntity<?> getTechnician(@PathVariable Long id) {
    return service.getTechnician(id)
            .map(ResponseEntity::ok)
            .orElse(ResponseEntity.status(404)
                    .body(new ApiError("No technician with id " + id)));
}
```

**After (target):**
```java
@GetMapping("/{id}")
public ResponseEntity<Technician> getTechnician(@PathVariable Long id) {
    return ResponseEntity.ok(
        service.getTechnician(id)
            .orElseThrow(() -> new NoSuchElementException("No technician with id " + id))
    );
}
```

The service's existing `orElseThrow` patterns already throw the right exception types with the right messages. Controllers just stop catching.
