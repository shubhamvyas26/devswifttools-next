import java.util.HashMap;
import java.util.Map;

class Solution {
    int[] twoSum(int[] nums, int target) {
        Map<Integer, Integer> seen = new HashMap<>();
        for (int i = 0; i < nums.length; i++) {
            int need = target - nums[i];
            if (seen.containsKey(need)) {
                return new int[] {seen.get(need), i};
            }
            seen.put(nums[i], i);
        }
        return new int[0];
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        int[][] in = {{3, 8, 2, 11, 5}, {3, 2, 4}, {3, 3}, {2, 7, 11, 15}, {-3, 4, 3, 90}, {1, 5, 1, 5}};
        int[] targets = {8, 6, 6, 9, 0, 10};
        int[][] want = {{0, 4}, {1, 2}, {0, 1}, {0, 1}, {0, 2}, {1, 3}};
        for (int k = 0; k < in.length; k++) {
            int[] got = new Solution().twoSum(in[k], targets[k]);
            java.util.Arrays.sort(got);
            if (!java.util.Arrays.equals(got, want[k])) throw new RuntimeException("case " + k + ": got " + java.util.Arrays.toString(got));
        }
        System.out.println("ok");
    }
}
