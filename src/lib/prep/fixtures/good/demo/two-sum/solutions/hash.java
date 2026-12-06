import java.util.*;

class Solution {
    int[] twoSum(int[] nums, int target) {
        Map<Integer, Integer> seen = new HashMap<>();
        for (int i = 0; i < nums.length; i++) {
            if (seen.containsKey(target - nums[i])) return new int[]{seen.get(target - nums[i]), i};
            seen.put(nums[i], i);
        }
        return new int[0];
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        int[] r = new Solution().twoSum(new int[]{2, 7, 11, 15}, 9);
        if (r[0] != 0 || r[1] != 1) throw new RuntimeException("bad");
        System.out.println("ok");
    }
}
