#include <iostream>
#include <vector>
using namespace std;

vector<int> productExceptSelf(const vector<int>& nums) {
    int n = nums.size();
    vector<int> answer;
    for (int i = 0; i < n; i++) {
        int product = 1;
        for (int j = 0; j < n; j++) {
            if (j != i) {
                product *= nums[j];
            }
        }
        answer.push_back(product);
    }
    return answer;
}

// --- tests ---
int main() {
    vector<vector<int>> in = {{2, 3, 4, 5}, {3, 7}, {1, 2, 0, 4}, {0, 4, 0}, {-2, 3, -4}, {-1, 1, 0, -3, 3}, {2, 2, 2}};
    vector<vector<int>> want = {{60, 40, 30, 24}, {7, 3}, {0, 0, 8, 0}, {0, 0, 0}, {-12, 8, -6}, {0, 0, 9, 0, 0}, {4, 4, 4}};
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
