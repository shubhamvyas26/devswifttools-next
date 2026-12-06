import java.util.*;

class Solution {
    int[] topKFrequent(int[] nums, int k) {
        Map<Integer, Integer> count = new HashMap<>();
        for (int i = 0; i < nums.length; i++) {
            int x = nums[i];
            count.put(x, count.getOrDefault(x, 0) + 1);
        }
        // Each entry is {count, number}; the comparator makes the smallest count come out first.
        PriorityQueue<int[]> heap = new PriorityQueue<>((a, b) -> Integer.compare(a[0], b[0]));
        for (int x : count.keySet()) {
            heap.offer(new int[] {count.get(x), x});
            if (heap.size() > k) {
                heap.poll();
            }
        }
        int[] result = new int[k];
        for (int j = k - 1; j >= 0; j--) {
            result[j] = heap.poll()[1];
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
