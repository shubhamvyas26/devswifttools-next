#include <algorithm>
#include <iostream>
#include <vector>
using namespace std;

bool containsDuplicate(vector<int> nums) {
    sort(nums.begin(), nums.end());
    for (size_t i = 1; i < nums.size(); i++) {
        if (nums[i] == nums[i - 1]) {
            return true;
        }
    }
    return false;
}

// --- tests ---
int main() {
    vector<vector<int>> in = {{5, 3, 8, 3, 1}, {1, 2, 3, 4}, {7}, {1, 1, 1, 3, 3, 4, 3, 2, 4, 2}, {-4, 0, 9, -4}, {10, 9, 1, 100}};
    vector<bool> want = {true, false, false, true, true, false};
    for (size_t k = 0; k < in.size(); k++) {
        vector<int> before = in[k];
        if (containsDuplicate(in[k]) != want[k] || in[k] != before) {
            cerr << "case " << k << " failed" << endl;
            return 1;
        }
    }
    cout << "ok" << endl;
}
