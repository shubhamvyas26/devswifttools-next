import java.util.*;

class Solution {
    int[] topKFrequent(int[] nums, int k) {
        Map<Integer, Integer> count = new HashMap<>();
        for (int i = 0; i < nums.length; i++) {
            int x = nums[i];
            count.put(x, count.getOrDefault(x, 0) + 1);
        }
        List<List<Integer>> buckets = new ArrayList<>();
        for (int c = 0; c <= nums.length; c++) {
            buckets.add(new ArrayList<>());
        }
        for (int x : count.keySet()) {
            buckets.get(count.get(x)).add(x);
        }
        int[] result = new int[k];
        int filled = 0;
        for (int c = nums.length; c > 0; c--) {
            List<Integer> bucket = buckets.get(c);
            for (int j = 0; j < bucket.size(); j++) {
                result[filled] = bucket.get(j);
                filled++;
                if (filled == k) {
                    return result;
                }
            }
        }
        return result;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        int[][] in = {{3, 1, 3, 2, 1, 3, 4, 1, 3}, {1, 1, 1, 2, 2, 3}, {7}, {-1, -1, 5, -1, 5, 9}, {4, 4, 4, 6, 6, 8}, {1, 1, 2, 2, 3}, {1, 2, 3}};
        int[] ks = {2, 2, 1, 1, 2, 2, 3};
        int[][] want = {{1, 3}, {1, 2}, {7}, {-1}, {4, 6}, {1, 2}, {1, 2, 3}};
        for (int t = 0; t < in.length; t++) {
            int[] before = in[t].clone();
            int[] got = new Solution().topKFrequent(in[t], ks[t]);
            if (!Arrays.equals(before, in[t])) throw new RuntimeException("case " + t + ": input changed");
            int[] sorted = got.clone();
            Arrays.sort(sorted);
            if (!Arrays.equals(sorted, want[t])) throw new RuntimeException("case " + t + ": got " + Arrays.toString(got));
        }
        System.out.println("ok");
    }
}
