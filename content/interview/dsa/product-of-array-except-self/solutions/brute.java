class Solution {
    int[] productExceptSelf(int[] nums) {
        int n = nums.length;
        int[] answer = new int[n];
        for (int i = 0; i < n; i++) {
            int before = 1;
            for (int j = 0; j < i; j++) {
                before *= nums[j];
            }
            int after = 1;
            for (int j = n - 1; j > i; j--) {
                after *= nums[j];
            }
            answer[i] = before * after;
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
