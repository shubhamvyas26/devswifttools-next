#include <algorithm>
#include <iostream>
#include <unordered_set>
#include <vector>
using namespace std;

int longestConsecutive(const vector<int>& nums) {
    unordered_set<int> seen(nums.begin(), nums.end());
    int best = 0;
    for (int x : seen) {
        if (seen.count(x - 1)) {
            continue;
        }
        int length = 1;
        while (seen.count(x + length)) {
            length++;
        }
        best = max(best, length);
    }
    return best;
}

// --- tests ---
int main() {
    vector<vector<int>> in = {{0, -1, 5, 1, 6, 1, 2, 8}, {}, {7}, {3, 3, 3}, {10, 30, 20}, {9, 1, 4, 7, 3, -1, 0, 5, 8, -1, 6}, {1, 2, 0, 1}, {-3, -2, -1, 5}};
    vector<int> want = {4, 0, 1, 1, 1, 7, 3, 3};
    for (size_t t = 0; t < in.size(); t++) {
        vector<int> before = in[t];
        int got = longestConsecutive(in[t]);
        if (in[t] != before) {
            cerr << "case " << t << ": input changed" << endl;
            return 1;
        }
        if (got != want[t]) {
            cerr << "case " << t << ": got " << got << endl;
            return 1;
        }
    }
    cout << "ok" << endl;
}
