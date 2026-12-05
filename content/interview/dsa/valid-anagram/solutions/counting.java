import java.util.HashMap;
import java.util.Map;

class Solution {
    boolean isAnagram(String s, String t) {
        if (s.length() != t.length()) {
            return false;
        }
        Map<Character, Integer> count = new HashMap<>();
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            count.put(c, count.getOrDefault(c, 0) + 1);
        }
        for (int j = 0; j < t.length(); j++) {
            char c = t.charAt(j);
            if (count.getOrDefault(c, 0) == 0) {
                return false;
            }
            count.put(c, count.get(c) - 1);
        }
        return true;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        String[][] in = {{"anagram", "nagaram"}, {"rat", "car"}, {"a", "a"}, {"ab", "a"}, {"aacc", "ccac"}, {"listen", "silent"}};
        boolean[] want = {true, false, true, false, false, true};
        for (int k = 0; k < in.length; k++) {
            boolean got = new Solution().isAnagram(in[k][0], in[k][1]);
            if (got != want[k]) throw new RuntimeException("case " + k + ": got " + got);
        }
        System.out.println("ok");
    }
}
