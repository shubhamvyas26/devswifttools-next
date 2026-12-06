import java.util.*;

class Solution {
    int longestConsecutive(int[] nums) {
        Set<Integer> seen = new HashSet<>();
        for (int i = 0; i < nums.length; i++) {
            seen.add(nums[i]);
        }
        int best = 0;
        for (int x : seen) {
            if (seen.contains(x - 1)) {
                continue;
            }
            int length = 1;
            while (seen.contains(x + length)) {
                length++;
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
