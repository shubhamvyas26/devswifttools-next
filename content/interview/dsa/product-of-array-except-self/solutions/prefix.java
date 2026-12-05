class Solution {
    int[] productExceptSelf(int[] nums) {
        int n = nums.length;
        int[] left = new int[n];
        left[0] = 1;
        for (int i = 1; i < n; i++) {
            left[i] = left[i - 1] * nums[i - 1];
        }
        int[] right = new int[n];
        right[n - 1] = 1;
        for (int i = n - 2; i >= 0; i--) {
            right[i] = right[i + 1] * nums[i + 1];
        }
        int[] answer = new int[n];
        for (int i = 0; i < n; i++) {
            answer[i] = left[i] * right[i];
        }
        return answer;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        int[] big = new int[211];
        java.util.Arrays.fill(big, 1, 210, 30);
        int[][] in = {{2, 3, 4, 5}, {3, 7}, {1, 2, 0, 4}, {0, 4, 0}, {-2, 3, -4}, {-1, 1, 0, -3, 3}, {2, 2, 2}, big};
        int[][] want = {{60, 40, 30, 24}, {7, 3}, {0, 0, 8, 0}, {0, 0, 0}, {-12, 8, -6}, {0, 0, 9, 0, 0}, {4, 4, 4}, new int[211]};
        for (int t = 0; t < in.length; t++) {
            int[] before = in[t].clone();
            int[] got = new Solution().productExceptSelf(in[t]);
            if (!java.util.Arrays.equals(before, in[t])) throw new RuntimeException("case " + t + ": input changed");
            if (!java.util.Arrays.equals(got, want[t])) throw new RuntimeException("case " + t + ": got " + java.util.Arrays.toString(got));
        }
        System.out.println("ok");
    }
}
