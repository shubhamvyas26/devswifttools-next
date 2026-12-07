---
title: Word Search
summary: >-
  Decide whether a word can be traced through a grid of letters by moving
  between neighbouring cells without reusing one: backtracking with a
  visited set, then the in-place version that marks cells on the board
  and rejects impossible words before searching.
status: published
updated: '2026-12-07'
level: intermediate
---
## Understanding the problem

You are given an `m × n` grid of letters, `board`, and a string `word`. Return `True` if `word` can be spelled by a path of cells where each step moves to a cell **next to** the current one (up, down, left or right, not diagonally) and **no cell is used twice**.

```text
A B C E
S F C S
A D E E
```

- `"ABCCED"` is there: A(0,0) → B(0,1) → C(0,2) → C(1,2) → E(2,2) → D(2,1).
- `"SEE"` is there: S(1,3) → E(2,3) → E(2,2).
- `"ABCB"` is not: after A → B → C, the only B nearby is the one already used.

### What the limits tell us

The grid is at most 6 × 6 and the word at most 15 letters. From any start there are up to 4 directions for the first step and at most 3 after that (you can't go back), so a search from each of the 36 cells explores up to about 4 · 3¹⁴ paths in the worst case. That's large on paper, but the letters must match at every step, which cuts nearly all branches immediately. The grid size tells us backtracking is the intended solution.

## Approach 1: Backtracking with a visited set

### Intuition

Try every cell as the start. From a cell that matches the next letter, mark it as **used**, try each of its four neighbours for the following letter, then unmark it on the way back so other paths can use it. That's choose, explore, un-choose from [Subsets](/learn/dsa/subsets), on a grid.

A path fails as soon as a cell is off the board, already used, or holds the wrong letter. It succeeds when every letter of the word has been matched.


```go
package main

import "fmt"

func exist(board [][]byte, word string) bool {
	m, n := len(board), len(board[0])
	used := map[[2]int]bool{}
	var dfs func(r, c, k int) bool
	dfs = func(r, c, k int) bool {
		if k == len(word) {
			return true
		}
		if r < 0 || r >= m || c < 0 || c >= n || used[[2]int{r, c}] || board[r][c] != word[k] {
			return false
		}
		used[[2]int{r, c}] = true
		found := dfs(r+1, c, k+1) || dfs(r-1, c, k+1) || dfs(r, c+1, k+1) || dfs(r, c-1, k+1)
		delete(used, [2]int{r, c})
		return found
	}
	for r := range m {
		for c := range n {
			if dfs(r, c, 0) {
				return true
			}
		}
	}
	return false
}

// --- tests ---
func grid(rows ...string) [][]byte {
	g := [][]byte{}
	for _, r := range rows {
		g = append(g, []byte(r))
	}
	return g
}

func main() {
	big := []string{"ABCE", "SFCS", "ADEE"}
	cases := []struct {
		rows []string
		word string
		want bool
	}{
		{big, "ABCCED", true}, {big, "SEE", true}, {big, "ABCB", false},
		{[]string{"a"}, "a", true}, {[]string{"ab", "cd"}, "abcd", false},
		{[]string{"ab", "cd"}, "acdb", true}, {[]string{"aa"}, "aaa", false},
	}
	for _, c := range cases {
		if got := exist(grid(c.rows...), c.word); got != c.want {
			panic(fmt.Sprint(c.word, " got ", got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
function exist(board, word) {
  const m = board.length;
  const n = board[0].length;
  const used = new Set();
  const dfs = (r, c, k) => {
    if (k === word.length) return true;
    const key = r * n + c;
    if (r < 0 || r >= m || c < 0 || c >= n || used.has(key) || board[r][c] !== word[k]) return false;
    used.add(key);
    const found = dfs(r + 1, c, k + 1) || dfs(r - 1, c, k + 1) || dfs(r, c + 1, k + 1) || dfs(r, c - 1, k + 1);
    used.delete(key);
    return found;
  };
  for (let r = 0; r < m; r++) {
    for (let c = 0; c < n; c++) if (dfs(r, c, 0)) return true;
  }
  return false;
}

// --- tests ---
const grid = (...rows) => rows.map((r) => [...r]);
const big = ['ABCE', 'SFCS', 'ADEE'];
const cases = [
  [big, 'ABCCED', true], [big, 'SEE', true], [big, 'ABCB', false], [['a'], 'a', true],
  [['ab', 'cd'], 'abcd', false], [['ab', 'cd'], 'acdb', true], [['aa'], 'aaa', false],
];
for (const [rows, word, want] of cases) {
  const got = exist(grid(...rows), word);
  if (got !== want) throw new Error(`${word}: got ${got}`);
}
console.log('ok');
```

```python
def exist(board, word):
    m, n = len(board), len(board[0])
    used = set()

    def dfs(r, c, k):
        if k == len(word):
            return True
        if not (0 <= r < m and 0 <= c < n) or (r, c) in used or board[r][c] != word[k]:
            return False
        used.add((r, c))
        found = dfs(r + 1, c, k + 1) or dfs(r - 1, c, k + 1) or dfs(r, c + 1, k + 1) or dfs(r, c - 1, k + 1)
        used.remove((r, c))
        return found

    return any(dfs(r, c, 0) for r in range(m) for c in range(n))

# --- tests ---
def grid(*rows):
    return [list(r) for r in rows]

BIG = ("ABCE", "SFCS", "ADEE")
CASES = [
    (BIG, "ABCCED", True), (BIG, "SEE", True), (BIG, "ABCB", False), (("a",), "a", True),
    (("ab", "cd"), "abcd", False), (("ab", "cd"), "acdb", True), (("aa",), "aaa", False),
]
for rows, word, want in CASES:
    assert exist(grid(*rows), word) == want, word
print("ok")
```

```java
import java.util.HashSet;
import java.util.Set;

class Solution {
    private char[][] board;
    private String word;
    private final Set<Integer> used = new HashSet<>();

    boolean exist(char[][] board, String word) {
        this.board = board;
        this.word = word;
        used.clear();
        for (int r = 0; r < board.length; r++) {
            for (int c = 0; c < board[0].length; c++) {
                if (dfs(r, c, 0)) return true;
            }
        }
        return false;
    }

    private boolean dfs(int r, int c, int k) {
        if (k == word.length()) return true;
        int key = r * board[0].length + c;
        if (r < 0 || r >= board.length || c < 0 || c >= board[0].length
                || used.contains(key) || board[r][c] != word.charAt(k)) return false;
        used.add(key);
        boolean found = dfs(r + 1, c, k + 1) || dfs(r - 1, c, k + 1) || dfs(r, c + 1, k + 1) || dfs(r, c - 1, k + 1);
        used.remove(key);
        return found;
    }
}

// --- tests ---
class Main {
    static char[][] grid(String... rows) {
        char[][] g = new char[rows.length][];
        for (int i = 0; i < rows.length; i++) g[i] = rows[i].toCharArray();
        return g;
    }

    public static void main(String[] args) {
        String[] big = {"ABCE", "SFCS", "ADEE"};
        Object[][] cases = {
            {big, "ABCCED", true}, {big, "SEE", true}, {big, "ABCB", false},
            {new String[] {"a"}, "a", true}, {new String[] {"ab", "cd"}, "abcd", false},
            {new String[] {"ab", "cd"}, "acdb", true}, {new String[] {"aa"}, "aaa", false},
        };
        for (Object[] c : cases) {
            boolean got = new Solution().exist(grid((String[]) c[0]), (String) c[1]);
            if (got != (boolean) c[2]) throw new RuntimeException(c[1] + ": got " + got);
        }
        System.out.println("ok");
    }
}
```

### Complexity

Up to m · n starts, each exploring up to 4 · 3^(L−1) paths for a word of length `L`: O(m · n · 3^L) time in the worst case. The visited set and the recursion hold at most `L` cells: O(L) space. The set lookups add hashing to every step, which the next approach removes.

## Approach 2: Mark the board in place, and reject early

### Intuition

Two improvements.

**Mark cells on the board itself.** Instead of a separate set, overwrite the current cell with a character that can't be in any word, such as `#`, while it's on the path, and put the letter back afterwards. A used cell then simply fails the letter comparison. No hashing, no extra memory.

**Reject impossible words before searching.** If the word needs three `E`s and the board has two, no search can succeed, and without this check a board full of near-matches can take the full exponential time to say "no". Count the letters first. A second trick: if the word's last letter is rarer on the board than its first, search for the **reversed** word, which is found exactly when the original is. Starting from a rarer letter means fewer starting cells and fewer long false trails.

### Algorithm

1. If the word is longer than the board has cells, or needs more of any letter than the board has, return `False`.
2. If the board has fewer copies of the word's last letter than its first, reverse the word.
3. For every cell, run `dfs(r, c, k)`:
   1. If `k == len(word)`, return `True`.
   2. If off the board or `board[r][c] != word[k]`, return `False`.
   3. Save the letter, write `#`, try the four neighbours with `k + 1`, restore the letter, and return whether any succeeded.


```go
package main

import "fmt"

func exist(board [][]byte, word string) bool {
	m, n := len(board), len(board[0])
	if len(word) > m*n {
		return false
	}
	have := map[byte]int{}
	for _, row := range board {
		for _, ch := range row {
			have[ch]++
		}
	}
	need := map[byte]int{}
	for i := 0; i < len(word); i++ {
		need[word[i]]++
		if need[word[i]] > have[word[i]] {
			return false
		}
	}
	w := []byte(word)
	if have[w[len(w)-1]] < have[w[0]] {
		for i, j := 0, len(w)-1; i < j; i, j = i+1, j-1 {
			w[i], w[j] = w[j], w[i]
		}
	}
	var dfs func(r, c, k int) bool
	dfs = func(r, c, k int) bool {
		if k == len(w) {
			return true
		}
		if r < 0 || r >= m || c < 0 || c >= n || board[r][c] != w[k] {
			return false
		}
		saved := board[r][c]
		board[r][c] = '#'
		found := dfs(r+1, c, k+1) || dfs(r-1, c, k+1) || dfs(r, c+1, k+1) || dfs(r, c-1, k+1)
		board[r][c] = saved
		return found
	}
	for r := range m {
		for c := range n {
			if dfs(r, c, 0) {
				return true
			}
		}
	}
	return false
}

// --- tests ---
func grid(rows ...string) [][]byte {
	g := [][]byte{}
	for _, r := range rows {
		g = append(g, []byte(r))
	}
	return g
}

func main() {
	big := []string{"ABCE", "SFCS", "ADEE"}
	cases := []struct {
		rows []string
		word string
		want bool
	}{
		{big, "ABCCED", true}, {big, "SEE", true}, {big, "ABCB", false},
		{[]string{"a"}, "a", true}, {[]string{"ab", "cd"}, "abcd", false},
		{[]string{"ab", "cd"}, "acdb", true}, {[]string{"aa"}, "aaa", false},
	}
	for _, c := range cases {
		g := grid(c.rows...)
		if got := exist(g, c.word); got != c.want {
			panic(fmt.Sprint(c.word, " got ", got))
		}
		if fmt.Sprint(g) != fmt.Sprint(grid(c.rows...)) {
			panic("board not restored")
		}
	}
	fmt.Println("ok")
}
```

```javascript
function exist(board, word) {
  const m = board.length;
  const n = board[0].length;
  if (word.length > m * n) return false;
  const have = new Map();
  for (const row of board) for (const ch of row) have.set(ch, (have.get(ch) ?? 0) + 1);
  const need = new Map();
  for (const ch of word) {
    need.set(ch, (need.get(ch) ?? 0) + 1);
    if (need.get(ch) > (have.get(ch) ?? 0)) return false;
  }
  if ((have.get(word.at(-1)) ?? 0) < (have.get(word[0]) ?? 0)) word = [...word].reverse().join('');
  const dfs = (r, c, k) => {
    if (k === word.length) return true;
    if (r < 0 || r >= m || c < 0 || c >= n || board[r][c] !== word[k]) return false;
    const saved = board[r][c];
    board[r][c] = '#';
    const found = dfs(r + 1, c, k + 1) || dfs(r - 1, c, k + 1) || dfs(r, c + 1, k + 1) || dfs(r, c - 1, k + 1);
    board[r][c] = saved;
    return found;
  };
  for (let r = 0; r < m; r++) {
    for (let c = 0; c < n; c++) if (dfs(r, c, 0)) return true;
  }
  return false;
}

// --- tests ---
const grid = (...rows) => rows.map((r) => [...r]);
const big = ['ABCE', 'SFCS', 'ADEE'];
const cases = [
  [big, 'ABCCED', true], [big, 'SEE', true], [big, 'ABCB', false], [['a'], 'a', true],
  [['ab', 'cd'], 'abcd', false], [['ab', 'cd'], 'acdb', true], [['aa'], 'aaa', false],
];
for (const [rows, word, want] of cases) {
  const g = grid(...rows);
  const got = exist(g, word);
  if (got !== want) throw new Error(`${word}: got ${got}`);
  if (JSON.stringify(g) !== JSON.stringify(grid(...rows))) throw new Error('board not restored');
}
console.log('ok');
```

```python
from collections import Counter


def exist(board, word):
    m, n = len(board), len(board[0])
    have = Counter(ch for row in board for ch in row)
    if len(word) > m * n or Counter(word) - have:
        return False
    if have[word[-1]] < have[word[0]]:
        word = word[::-1]

    def dfs(r, c, k):
        if k == len(word):
            return True
        if not (0 <= r < m and 0 <= c < n) or board[r][c] != word[k]:
            return False
        board[r][c] = "#"
        found = dfs(r + 1, c, k + 1) or dfs(r - 1, c, k + 1) or dfs(r, c + 1, k + 1) or dfs(r, c - 1, k + 1)
        board[r][c] = word[k]
        return found

    return any(dfs(r, c, 0) for r in range(m) for c in range(n))

# --- tests ---
def grid(*rows):
    return [list(r) for r in rows]

BIG = ("ABCE", "SFCS", "ADEE")
CASES = [
    (BIG, "ABCCED", True), (BIG, "SEE", True), (BIG, "ABCB", False), (("a",), "a", True),
    (("ab", "cd"), "abcd", False), (("ab", "cd"), "acdb", True), (("aa",), "aaa", False),
]
for rows, word, want in CASES:
    g = grid(*rows)
    assert exist(g, word) == want, word
    assert g == grid(*rows), "board not restored"
print("ok")
```

```java
class Solution {
    private char[][] board;
    private char[] w;

    boolean exist(char[][] board, String word) {
        int m = board.length, n = board[0].length;
        if (word.length() > m * n) return false;
        int[] have = new int[128], need = new int[128];
        for (char[] row : board) for (char ch : row) have[ch]++;
        for (char ch : word.toCharArray()) if (++need[ch] > have[ch]) return false;
        w = word.toCharArray();
        if (have[w[w.length - 1]] < have[w[0]]) {
            for (int i = 0, j = w.length - 1; i < j; i++, j--) {
                char t = w[i]; w[i] = w[j]; w[j] = t;
            }
        }
        this.board = board;
        for (int r = 0; r < m; r++) {
            for (int c = 0; c < n; c++) {
                if (dfs(r, c, 0)) return true;
            }
        }
        return false;
    }

    private boolean dfs(int r, int c, int k) {
        if (k == w.length) return true;
        if (r < 0 || r >= board.length || c < 0 || c >= board[0].length || board[r][c] != w[k]) return false;
        board[r][c] = '#';
        boolean found = dfs(r + 1, c, k + 1) || dfs(r - 1, c, k + 1) || dfs(r, c + 1, k + 1) || dfs(r, c - 1, k + 1);
        board[r][c] = w[k];
        return found;
    }
}

// --- tests ---
class Main {
    static char[][] grid(String... rows) {
        char[][] g = new char[rows.length][];
        for (int i = 0; i < rows.length; i++) g[i] = rows[i].toCharArray();
        return g;
    }

    public static void main(String[] args) {
        String[] big = {"ABCE", "SFCS", "ADEE"};
        Object[][] cases = {
            {big, "ABCCED", true}, {big, "SEE", true}, {big, "ABCB", false},
            {new String[] {"a"}, "a", true}, {new String[] {"ab", "cd"}, "abcd", false},
            {new String[] {"ab", "cd"}, "acdb", true}, {new String[] {"aa"}, "aaa", false},
        };
        for (Object[] c : cases) {
            char[][] g = grid((String[]) c[0]);
            boolean got = new Solution().exist(g, (String) c[1]);
            if (got != (boolean) c[2]) throw new RuntimeException(c[1] + ": got " + got);
            if (!java.util.Arrays.deepEquals(g, grid((String[]) c[0]))) throw new RuntimeException("board not restored");
        }
        System.out.println("ok");
    }
}
```

The tests also check that the board is unchanged afterwards: code that marks cells in place must always put the letters back, even when it returns `True` early.

![Flowchart: searching for SEE, the S at row 1 column 0 has no E next to it, so it fails; the S at row 1 column 3 steps down to the E at row 2 column 3, then left to the E at row 2 column 2, spelling SEE](/diagrams/dsa/word-search.svg)

### Walkthrough on the example

`word = "SEE"`. The board has two `S`s and three `E`s. The last letter is more common than the first, so the word stays as it is and the search starts from the two `S` cells. Neighbours are tried down, up, right, left:

| Start | Path tried | Result |
|---|---|---|
| S(1,0) | neighbours A(2,0), A(0,0), F(1,1): no `E` | fail |
| S(1,3) | → E(2,3); from there down and right are off the board, up is S (marked `#`), left is E(2,2) | found |

### How the code works

Line numbers are from the Python tab.

Line 6 counts the board's letters. Line 7 rejects words that are too long or need more of a letter than the board has: subtracting `Counter`s keeps only the positive leftovers, so a non-empty result means something is missing. Lines 9 and 10 search from the rarer end. Lines 13 to 16 stop at the end of the word, the edge of the board or a mismatch. Line 17 marks the cell, line 18 tries all four neighbours, stopping at the first success because `or` short-circuits, and line 19 restores the letter: since this cell matched, its original letter is `word[k]`.

### Complexity

The worst case is still O(m · n · 3^L) time, but the letter check rejects impossible words in O(m · n + L), and starting from the rarer end shrinks the search in practice. Extra space is the recursion depth, O(L), plus the letter counts.

## Which one to use

In-place marking with the early checks. Mention the early checks even if you don't write them; they show you've thought about the worst case, not only the example.

| Approach | Time | Extra space | Good for |
|---|---|---|---|
| Backtracking with a visited set | O(m · n · 3^L) | O(L) | a first version |
| In-place marking with early checks | O(m · n · 3^L), pruned | O(L) | the answer to give |

## Questions interviewers ask

- **Why 3^L and not 4^L?** After the first step, one of the four neighbours is the cell you came from.
- **Why must you restore the cell after the search?** Other paths and the caller still need the original letter.
- **What's the point of checking letter counts first?** It rejects impossible words in linear time instead of exponential time.
- **How do you search for many words at once (Word Search II)?** Put the words in a trie and walk the board once, following the trie.
- **Can a path reuse a cell for a later letter?** No; that's the reason for marking cells.
