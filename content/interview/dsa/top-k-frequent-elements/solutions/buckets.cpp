#include <algorithm>
#include <iostream>
#include <queue>
#include <unordered_map>
#include <vector>
using namespace std;

vector<int> topKFrequent(const vector<int>& nums, int k) {
    unordered_map<int, int> count;
    for (size_t i = 0; i < nums.size(); i++) {
        int x = nums[i];
        count[x]++;
    }
    vector<vector<int>> buckets(nums.size() + 1);
    for (auto& [x, c] : count) {
        buckets[c].push_back(x);
    }
    vector<int> result;
    for (int c = nums.size(); c > 0; c--) {
        for (size_t j = 0; j < buckets[c].size(); j++) {
            result.push_back(buckets[c][j]);
            if ((int)result.size() == k) {
                return result;
            }
        }
    }
    return result;
}

// --- tests ---
int main() {
    vector<vector<int>> in = {{3, 1, 3, 2, 1, 3, 4, 1, 3}, {1, 1, 1, 2, 2, 3}, {7}, {-1, -1, 5, -1, 5, 9}, {4, 4, 4, 6, 6, 8}, {1, 1, 2, 2, 3}, {1, 2, 3}};
    vector<int> ks = {2, 2, 1, 1, 2, 2, 3};
    vector<vector<int>> want = {{1, 3}, {1, 2}, {7}, {-1}, {4, 6}, {1, 2}, {1, 2, 3}};
    for (size_t t = 0; t < in.size(); t++) {
        vector<int> before = in[t];
        vector<int> got = topKFrequent(in[t], ks[t]);
        if (in[t] != before) {
            cerr << "case " << t << ": input changed" << endl;
            return 1;
        }
        sort(got.begin(), got.end());
        if (got != want[t]) {
            cerr << "case " << t << " failed" << endl;
            return 1;
        }
    }
    cout << "ok" << endl;
}
