import java.util.HashSet;
import java.util.Set;

class Solution {
    boolean containsDuplicate(int[] nums) {
        Set<Integer> seen = new HashSet<>();
        for (int i = 0; i < nums.length; i++) {
            int x = nums[i];
            if (seen.contains(x)) {
                return true;
            }
            seen.add(x);
        }
        return false;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        int[][] in = {{5, 3, 8, 3, 1}, {1, 2, 3, 4}, {7}, {1, 1, 1, 3, 3, 4, 3, 2, 4, 2}, {-4, 0, 9, -4}, {10, 9, 1, 100}};
        boolean[] want = {true, false, false, true, true, false};
        for (int k = 0; k < in.length; k++) {
            boolean got = new Solution().containsDuplicate(in[k]);
            if (got != want[k]) throw new RuntimeException("case " + k + ": got " + got);
        }
        System.out.println("ok");
    }
}
