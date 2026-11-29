import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public class write_memory {
    public static void main(String[] args) throws Exception {
        Map<String, String> options = parseOptions(args);
        Path store = Path.of(options.getOrDefault("--store", "memory_pipeline/memory_store.json"));
        String namespace = required(options, "--namespace");
        validateNamespace(namespace);
        String type = required(options, "--type");
        if (!List.of("semantic", "procedural", "episodic", "working").contains(type)) {
            throw new IllegalArgumentException("--type must be semantic, procedural, episodic, or working");
        }
        String status = options.getOrDefault("--status", "confirmed");
        if (!List.of("confirmed", "proposed", "superseded").contains(status)) {
            throw new IllegalArgumentException("--status must be confirmed, proposed, or superseded");
        }
        boolean retain = Boolean.parseBoolean(options.getOrDefault("--retain", "true"));
        if (status.equals("superseded") || !retain) {
            System.out.println("Discarded: memory is marked superseded or retain=false.");
            return;
        }

        String text = required(options, "--text");
        String source = required(options, "--source");
        String method = options.getOrDefault("--method", "recorded by write_memory.java");

        Map<String, Object> root = readStore(store);
        @SuppressWarnings("unchecked")
        List<Object> memories = (List<Object>) root.computeIfAbsent("memories", ignored -> new ArrayList<>());

        for (Object value : memories) {
            if (value instanceof Map<?, ?> existing
                    && namespace.equals(existing.get("namespace"))
                    && type.equals(existing.get("type"))
                    && text.equals(existing.get("text"))
                    && Boolean.TRUE.equals(existing.get("retain"))
                    && !"superseded".equals(existing.get("status"))) {
                System.out.println("Discarded duplicate memory " + existing.get("id"));
                return;
            }
        }

        Map<String, Object> record = new LinkedHashMap<>();
        record.put("id", UUID.randomUUID().toString());
        record.put("namespace", namespace);
        record.put("type", type);
        record.put("status", status);
        record.put("retain", true);
        record.put("text", text);
        Map<String, Object> provenance = new LinkedHashMap<>();
        provenance.put("source", source);
        provenance.put("capturedAt", OffsetDateTime.now().toString());
        provenance.put("method", method);
        record.put("provenance", provenance);
        memories.add(record);

        Files.createDirectories(store.toAbsolutePath().getParent());
        Files.writeString(store, Json.stringify(root) + System.lineSeparator(), StandardCharsets.UTF_8);
        System.out.println("Retained memory " + record.get("id") + " in " + namespace);
    }

    private static Map<String, String> parseOptions(String[] args) {
        Map<String, String> options = new LinkedHashMap<>();
        for (int i = 0; i < args.length; i++) {
            if (!args[i].startsWith("--") || i + 1 >= args.length) {
                throw new IllegalArgumentException("Expected --option value pairs");
            }
            options.put(args[i], args[++i]);
        }
        return options;
    }

    private static String required(Map<String, String> options, String key) {
        String value = options.get(key);
        if (value == null || value.isBlank()) {
            throw new IllegalArgumentException("Missing required option " + key);
        }
        return value;
    }

    private static void validateNamespace(String namespace) {
        String[] parts = namespace.split(":", -1);
        if (parts.length != 3 || List.of(parts).stream().anyMatch(String::isBlank)) {
            throw new IllegalArgumentException("Namespace must use repo:branch:env with three non-empty parts");
        }
    }

    private static Map<String, Object> readStore(Path store) throws IOException {
        if (!Files.exists(store)) {
            Map<String, Object> empty = new LinkedHashMap<>();
            empty.put("memories", new ArrayList<>());
            return empty;
        }
        return Json.object(Json.parse(Files.readString(store, StandardCharsets.UTF_8)));
    }

    private static final class Json {
        static Object parse(String text) {
            Parser parser = new Parser(text);
            Object value = parser.value();
            parser.space();
            if (parser.index != text.length()) throw new IllegalArgumentException("Unexpected JSON content");
            return value;
        }

        @SuppressWarnings("unchecked")
        static Map<String, Object> object(Object value) {
            if (!(value instanceof Map<?, ?>)) throw new IllegalArgumentException("Store root must be a JSON object");
            return (Map<String, Object>) value;
        }

        static String stringify(Object value) {
            if (value == null) return "null";
            if (value instanceof String string) return quote(string);
            if (value instanceof Number || value instanceof Boolean) return value.toString();
            if (value instanceof Map<?, ?> map) {
                List<String> entries = new ArrayList<>();
                map.forEach((key, item) -> entries.add(quote(key.toString()) + ":" + stringify(item)));
                return "{" + String.join(",", entries) + "}";
            }
            if (value instanceof List<?> list) {
                List<String> items = new ArrayList<>();
                list.forEach(item -> items.add(stringify(item)));
                return "[" + String.join(",", items) + "]";
            }
            throw new IllegalArgumentException("Unsupported JSON value: " + value.getClass());
        }

        private static String quote(String text) {
            StringBuilder result = new StringBuilder("\"");
            for (char c : text.toCharArray()) {
                switch (c) {
                    case '"' -> result.append("\\\"");
                    case '\\' -> result.append("\\\\");
                    case '\b' -> result.append("\\b");
                    case '\f' -> result.append("\\f");
                    case '\n' -> result.append("\\n");
                    case '\r' -> result.append("\\r");
                    case '\t' -> result.append("\\t");
                    default -> {
                        if (c < 0x20) result.append(String.format("\\u%04x", (int) c));
                        else result.append(c);
                    }
                }
            }
            return result.append('"').toString();
        }

        private static final class Parser {
            private final String text;
            private int index;

            private Parser(String text) { this.text = text; }

            private void space() {
                while (index < text.length() && Character.isWhitespace(text.charAt(index))) index++;
            }

            private Object value() {
                space();
                if (index >= text.length()) throw error("Unexpected end of JSON");
                return switch (text.charAt(index)) {
                    case '{' -> objectValue();
                    case '[' -> arrayValue();
                    case '"' -> stringValue();
                    case 't' -> literal("true", true);
                    case 'f' -> literal("false", false);
                    case 'n' -> literal("null", null);
                    default -> numberValue();
                };
            }

            private Map<String, Object> objectValue() {
                index++;
                Map<String, Object> map = new LinkedHashMap<>();
                space();
                if (take('}')) return map;
                do {
                    space();
                    if (index >= text.length() || text.charAt(index) != '"') throw error("Expected object key");
                    String key = stringValue();
                    space();
                    if (!take(':')) throw error("Expected ':'");
                    map.put(key, value());
                    space();
                    if (take('}')) return map;
                    if (!take(',')) throw error("Expected ',' or '}'");
                } while (true);
            }

            private List<Object> arrayValue() {
                index++;
                List<Object> list = new ArrayList<>();
                space();
                if (take(']')) return list;
                do {
                    list.add(value());
                    space();
                    if (take(']')) return list;
                    if (!take(',')) throw error("Expected ',' or ']'");
                } while (true);
            }

            private String stringValue() {
                index++;
                StringBuilder result = new StringBuilder();
                while (index < text.length()) {
                    char c = text.charAt(index++);
                    if (c == '"') return result.toString();
                    if (c != '\\') {
                        result.append(c);
                        continue;
                    }
                    if (index >= text.length()) throw error("Incomplete escape");
                    char escape = text.charAt(index++);
                    switch (escape) {
                        case '"', '\\', '/' -> result.append(escape);
                        case 'b' -> result.append('\b');
                        case 'f' -> result.append('\f');
                        case 'n' -> result.append('\n');
                        case 'r' -> result.append('\r');
                        case 't' -> result.append('\t');
                        case 'u' -> {
                            if (index + 4 > text.length()) throw error("Incomplete unicode escape");
                            result.append((char) Integer.parseInt(text.substring(index, index + 4), 16));
                            index += 4;
                        }
                        default -> throw error("Invalid escape");
                    }
                }
                throw error("Unterminated string");
            }

            private Object numberValue() {
                int start = index;
                while (index < text.length() && "-+0123456789.eE".indexOf(text.charAt(index)) >= 0) index++;
                if (start == index) throw error("Expected value");
                return Double.parseDouble(text.substring(start, index));
            }

            private Object literal(String literal, Object result) {
                if (!text.startsWith(literal, index)) throw error("Invalid literal");
                index += literal.length();
                return result;
            }

            private boolean take(char expected) {
                if (index < text.length() && text.charAt(index) == expected) {
                    index++;
                    return true;
                }
                return false;
            }

            private IllegalArgumentException error(String message) {
                return new IllegalArgumentException(message + " at JSON offset " + index);
            }
        }
    }
}
