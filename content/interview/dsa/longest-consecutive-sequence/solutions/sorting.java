import java.util.Arrays;

class Solution {
    int longestConsecutive(int[] nums) {
        if (nums.length == 0) {
            return 0;
        }
        int[] s = nums.clone();
        Arrays.sort(s);
        int best = 1;
        int length = 1;
        for (int i = 1; i < s.length; i++) {
            if (s[i] == s[i - 1]) {
                continue;
            }
            if (s[i] == s[i - 1] + 1) {
                length++;
            } else {
                length = 1;
            }
            best = Math.max(best, length);
        }
        return best;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        int[][] in = {{0, -1, 5, 1, 6, 1, 2, 8}, {}, {7}, {3, 3, 3}, {10, 30, 20}, {9, 1, 4, 7, 3, -1, 0, 5, 8, -1, 6}, {1, 2, 0, 1}, {-3, -2, -1, 5}};
        int[] want = {4, 0, 1, 1, 1, 7, 3, 3};
        for (int t = 0; t < in.length; t++) {
            int[] before = in[t].clone();
            int got = new Solution().longestConsecutive(in[t]);
            if (!Arrays.equals(before, in[t])) throw new RuntimeException("case " + t + ": input changed");
            if (got != want[t]) throw new RuntimeException("case " + t + ": got " + got);
        }
        System.out.println("ok");
    }
}
