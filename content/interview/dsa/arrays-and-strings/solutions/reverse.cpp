#include <iostream>
#include <utility>
#include <vector>
using namespace std;

void reverseInPlace(vector<int>& nums) {
    int left = 0, right = (int)nums.size() - 1;
    while (left < right) {
        swap(nums[left], nums[right]);
        left++;
        right--;
    }
}

// --- tests ---
int main() {
    vector<vector<int>> in = {{1, 2, 3, 4, 5}, {1, 2, 3, 4}, {7}, {}};
    vector<vector<int>> want = {{5, 4, 3, 2, 1}, {4, 3, 2, 1}, {7}, {}};
    for (size_t k = 0; k < in.size(); k++) {
        reverseInPlace(in[k]);
        if (in[k] != want[k]) {
            cerr << "case " << k << " failed" << endl;
            return 1;
        }
    }
    cout << "ok" << endl;
}
