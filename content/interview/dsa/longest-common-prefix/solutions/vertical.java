class Solution {
    String longestCommonPrefix(String[] strs) {
        String first = strs[0];
        for (int i = 0; i < first.length(); i++) {
            char c = first.charAt(i);
            for (int j = 1; j < strs.length; j++) {
                String word = strs[j];
                if (i == word.length() || word.charAt(i) != c) {
                    return first.substring(0, i);
                }
            }
        }
        return first;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        String[][] in = {{"flower", "flow", "flight"}, {"alone"}, {"flower", "", "flight"}, {"dog", "racecar", "car"}, {"test", "test", "test"}, {"ab", "a"}};
        String[] want = {"fl", "alone", "", "", "test", "a"};
        for (int k = 0; k < in.length; k++) {
            String got = new Solution().longestCommonPrefix(in[k]);
            if (!got.equals(want[k])) throw new RuntimeException("case " + k + ": got " + got);
        }
        System.out.println("ok");
    }
}
