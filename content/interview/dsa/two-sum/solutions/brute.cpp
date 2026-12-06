#include <algorithm>
#include <iostream>
#include <vector>
using namespace std;

vector<int> twoSum(const vector<int>& nums, int target) {
    for (int i = 0; i < (int)nums.size(); i++) {
        for (int j = i + 1; j < (int)nums.size(); j++) {
            if (nums[i] + nums[j] == target) {
                return {i, j};
            }
        }
    }
    return {};
}

// --- tests ---
int main() {
    vector<vector<int>> in = {{3, 8, 2, 11, 5}, {3, 2, 4}, {3, 3}, {2, 7, 11, 15}, {-3, 4, 3, 90}, {1, 5, 1, 5}};
    vector<int> targets = {8, 6, 6, 9, 0, 10};
    vector<vector<int>> want = {{0, 4}, {1, 2}, {0, 1}, {0, 1}, {0, 2}, {1, 3}};
    for (size_t k = 0; k < in.size(); k++) {
        vector<int> got = twoSum(in[k], targets[k]);
        sort(got.begin(), got.end());
        if (got != want[k]) {
            cerr << "case " << k << " failed" << endl;
            return 1;
        }
    }
    cout << "ok" << endl;
}
