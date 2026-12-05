#include <iostream>
#include <vector>
using namespace std;

vector<int> productExceptSelf(const vector<int>& nums) {
    int n = nums.size();
    vector<int> left(n, 1);
    for (int i = 1; i < n; i++) {
        left[i] = left[i - 1] * nums[i - 1];
    }
    vector<int> right(n, 1);
    for (int i = n - 2; i >= 0; i--) {
        right[i] = right[i + 1] * nums[i + 1];
    }
    vector<int> answer(n);
    for (int i = 0; i < n; i++) {
        answer[i] = left[i] * right[i];
    }
    return answer;
}

// --- tests ---
int main() {
    vector<vector<int>> in = {{2, 3, 4, 5}, {3, 7}, {1, 2, 0, 4}, {0, 4, 0}, {-2, 3, -4}, {-1, 1, 0, -3, 3}, {2, 2, 2}};
    vector<vector<int>> want = {{60, 40, 30, 24}, {7, 3}, {0, 0, 8, 0}, {0, 0, 0}, {-12, 8, -6}, {0, 0, 9, 0, 0}, {4, 4, 4}};
    vector<int> big(211, 30);
    big.front() = 0;
    big.back() = 0;
    in.push_back(big);
    want.push_back(vector<int>(211, 0));
    for (size_t t = 0; t < in.size(); t++) {
        vector<int> before = in[t];
        vector<int> got = productExceptSelf(in[t]);
        if (in[t] != before) {
            cerr << "case " << t << ": input changed" << endl;
            return 1;
        }
        if (got != want[t]) {
            cerr << "case " << t << " failed" << endl;
            return 1;
        }
    }
    cout << "ok" << endl;
}
