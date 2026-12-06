import java.util.Arrays;

class Solution {
    boolean isAnagram(String s, String t) {
        if (s.length() != t.length()) {
            return false;
        }
        char[] a = s.toCharArray();
        char[] b = t.toCharArray();
        Arrays.sort(a);
        Arrays.sort(b);
        return Arrays.equals(a, b);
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
