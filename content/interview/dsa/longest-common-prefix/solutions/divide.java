import java.util.Arrays;

class Solution {
    String longestCommonPrefix(String[] strs) {
        if (strs.length == 1) {
            return strs[0];
        }
        int mid = strs.length / 2;
        String left = longestCommonPrefix(Arrays.copyOfRange(strs, 0, mid));
        String right = longestCommonPrefix(Arrays.copyOfRange(strs, mid, strs.length));
        int i = 0;
        while (i < left.length() && i < right.length() && left.charAt(i) == right.charAt(i)) {
            i++;
        }
        return left.substring(0, i);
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
