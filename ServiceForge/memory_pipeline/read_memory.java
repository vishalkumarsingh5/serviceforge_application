import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public class read_memory {
    private static final int MAX_BUDGET = 500;

    public static void main(String[] args) throws Exception {
        Map<String, String> options = parseOptions(args);
        Path store = Path.of(options.getOrDefault("--store", "memory_pipeline/memory_store.json"));
        String namespace = required(options, "--namespace");
        validateNamespace(namespace);
        String query = options.getOrDefault("--query", "").toLowerCase();
        int budget = Integer.parseInt(options.getOrDefault("--budget", Integer.toString(MAX_BUDGET)));
        if (budget < 1 || budget > MAX_BUDGET) {
            throw new IllegalArgumentException("--budget must be between 1 and " + MAX_BUDGET);
        }
        if (!Files.exists(store)) throw new IOException("Memory store not found: " + store);

        Map<String, Object> root = Json.object(Json.parse(Files.readString(store, StandardCharsets.UTF_8)));
        Object rawMemories = root.get("memories");
        if (!(rawMemories instanceof List<?> memories)) throw new IOException("Store must contain a memories array");

        List<Map<String, Object>> matches = new ArrayList<>();
        for (Object value : memories) {
            if (!(value instanceof Map<?, ?> raw)) continue;
            @SuppressWarnings("unchecked")
            Map<String, Object> memory = (Map<String, Object>) raw;
            if (!namespace.equals(memory.get("namespace"))) continue;
            if (!Boolean.TRUE.equals(memory.get("retain"))) continue;
            if ("superseded".equals(memory.get("status"))) continue;
            if (!(memory.get("text") instanceof String text)) continue;
            int relevance = relevance(text, query);
            if (!query.isBlank() && relevance == 0) continue;
            memory.put("_relevance", relevance);
            matches.add(memory);
        }

        matches.sort(Comparator
                .comparingInt((Map<String, Object> memory) -> (Integer) memory.get("_relevance")).reversed()
                .thenComparing((Map<String, Object> memory) -> timestamp(memory), Comparator.reverseOrder()));

        int used = 0;
        int returned = 0;
        for (Map<String, Object> memory : matches) {
            String text = (String) memory.get("text");
            int cost = estimateTokens(text);
            if (used + cost > budget) continue;
            System.out.println("[" + memory.get("type") + " | " + memory.get("status")
                    + " | " + memory.get("id") + " | relevance " + memory.get("_relevance") + "]");
            System.out.println(text);
            Object provenance = memory.get("provenance");
            if (provenance instanceof Map<?, ?> metadata) {
                System.out.println("Source: " + metadata.get("source") + " | Captured: " + metadata.get("capturedAt"));
            }
            System.out.println();
            used += cost;
            returned++;
        }
        System.out.println("Retrieved " + returned + " memories; estimated " + used + "/" + budget + " tokens.");
    }

    private static int relevance(String text, String query) {
        if (query.isBlank()) return 1;
        String normalized = text.toLowerCase();
        int score = 0;
        for (String term : query.split("\\W+")) {
            if (term.length() < 2) continue;
            int from = 0;
            while ((from = normalized.indexOf(term, from)) >= 0) {
                score++;
                from += term.length();
            }
        }
        return score;
    }

    private static int estimateTokens(String text) {
        if (text.isBlank()) return 0;
        // Conservative lightweight estimate: one token per four characters, rounded up.
        return Math.max(1, (text.length() + 3) / 4);
    }

    private static String timestamp(Map<String, Object> memory) {
        Object provenance = memory.get("provenance");
        if (provenance instanceof Map<?, ?> map && map.get("capturedAt") != null) {
            return map.get("capturedAt").toString();
        }
        return "";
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
        if (value == null || value.isBlank()) throw new IllegalArgumentException("Missing required option " + key);
        return value;
    }

    private static void validateNamespace(String namespace) {
        String[] parts = namespace.split(":", -1);
        if (parts.length != 3 || List.of(parts).stream().anyMatch(String::isBlank)) {
            throw new IllegalArgumentException("Namespace must use repo:branch:env with three non-empty parts");
        }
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
