import java.util.HashMap;
import java.util.Map;

class Solution {
    Map<String, Integer> countWords(String[] words) {
        Map<String, Integer> counts = new HashMap<>();
        for (String w : words) {
            counts.put(w, counts.getOrDefault(w, 0) + 1);
        }
        return counts;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        String[][] in = {{"the", "cat", "saw", "the", "dog"}, {"a", "a", "a"}, {}};
        java.util.List<Map<String, Integer>> want = java.util.List.of(
            Map.of("the", 2, "cat", 1, "saw", 1, "dog", 1), Map.of("a", 3), Map.of());
        for (int k = 0; k < in.length; k++) {
            Map<String, Integer> got = new Solution().countWords(in[k]);
            if (!got.equals(want.get(k))) throw new RuntimeException("case " + k + ": got " + got);
        }
        System.out.println("ok");
    }
}
