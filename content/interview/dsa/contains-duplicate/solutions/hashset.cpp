#include <iostream>
#include <unordered_set>
#include <vector>
using namespace std;

bool containsDuplicate(const vector<int>& nums) {
    unordered_set<int> seen;
    for (size_t i = 0; i < nums.size(); i++) {
        int x = nums[i];
        if (seen.count(x)) {
            return true;
        }
        seen.insert(x);
    }
    return false;
}

// --- tests ---
int main() {
    vector<vector<int>> in = {{5, 3, 8, 3, 1}, {1, 2, 3, 4}, {7}, {1, 1, 1, 3, 3, 4, 3, 2, 4, 2}, {-4, 0, 9, -4}, {10, 9, 1, 100}};
    vector<bool> want = {true, false, false, true, true, false};
    for (size_t k = 0; k < in.size(); k++) {
        if (containsDuplicate(in[k]) != want[k]) {
            cerr << "case " << k << " failed" << endl;
            return 1;
        }
    }
    cout << "ok" << endl;
}
