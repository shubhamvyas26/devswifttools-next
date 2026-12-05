import java.util.*;

class Solution {
    List<List<String>> groupAnagrams(String[] strs) {
        Map<String, List<String>> groups = new HashMap<>();
        for (int i = 0; i < strs.length; i++) {
            String word = strs[i];
            int[] count = new int[26];
            for (int j = 0; j < word.length(); j++) {
                count[word.charAt(j) - 'a']++;
            }
            String key = Arrays.toString(count);
            if (!groups.containsKey(key)) {
                groups.put(key, new ArrayList<>());
            }
            groups.get(key).add(word);
        }
        return new ArrayList<>(groups.values());
    }
}

// --- tests ---
class Main {
    static List<String> norm(List<List<String>> groups) {
        List<String> out = new ArrayList<>();
        for (List<String> g : groups) {
            List<String> s = new ArrayList<>(g);
            Collections.sort(s);
            out.add(s.toString());
        }
        Collections.sort(out);
        return out;
    }

    public static void main(String[] args) {
        String[][] in = {{"eat", "tea", "tan", "ate", "nat", "bat"}, {""}, {"a"}, {}, {"ab", "ba", "ab"}, {"abc", "def"}, {"abbbbbbbbbbb", "aaaaaaaaaaab"}};
        String[][][] want = {
            {{"ate", "eat", "tea"}, {"bat"}, {"nat", "tan"}}, {{""}}, {{"a"}}, {}, {{"ab", "ab", "ba"}}, {{"abc"}, {"def"}}, {{"aaaaaaaaaaab"}, {"abbbbbbbbbbb"}}};
        for (int k = 0; k < in.length; k++) {
            String[] before = in[k].clone();
            List<List<String>> got = new Solution().groupAnagrams(in[k]);
            if (!Arrays.equals(before, in[k])) throw new RuntimeException("case " + k + ": input changed");
            List<List<String>> exp = new ArrayList<>();
            for (String[] g : want[k]) exp.add(Arrays.asList(g));
            if (!norm(got).equals(norm(exp))) throw new RuntimeException("case " + k + ": got " + got);
        }
        System.out.println("ok");
    }
}
