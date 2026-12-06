import java.util.Arrays;

class Solution {
    String longestCommonPrefix(String[] strs) {
        String[] sorted = strs.clone();
        Arrays.sort(sorted);
        String first = sorted[0];
        String last = sorted[sorted.length - 1];
        int i = 0;
        while (i < first.length() && i < last.length() && first.charAt(i) == last.charAt(i)) {
            i++;
        }
        return first.substring(0, i);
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
