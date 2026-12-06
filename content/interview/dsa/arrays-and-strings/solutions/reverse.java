class Solution {
    void reverse(int[] nums) {
        int left = 0, right = nums.length - 1;
        while (left < right) {
            int t = nums[left];
            nums[left] = nums[right];
            nums[right] = t;
            left++;
            right--;
        }
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        int[][] in = {{1, 2, 3, 4, 5}, {1, 2, 3, 4}, {7}, {}};
        int[][] want = {{5, 4, 3, 2, 1}, {4, 3, 2, 1}, {7}, {}};
        for (int k = 0; k < in.length; k++) {
            new Solution().reverse(in[k]);
            if (!java.util.Arrays.equals(in[k], want[k])) throw new RuntimeException("case " + k);
        }
        System.out.println("ok");
    }
}
