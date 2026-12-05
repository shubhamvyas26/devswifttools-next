#include <iostream>
#include <string>
#include <vector>
using namespace std;

string longestCommonPrefix(const vector<string>& strs) {
    if (strs.size() == 1) {
        return strs[0];
    }
    size_t mid = strs.size() / 2;
    string left = longestCommonPrefix(vector<string>(strs.begin(), strs.begin() + mid));
    string right = longestCommonPrefix(vector<string>(strs.begin() + mid, strs.end()));
    size_t i = 0;
    while (i < left.size() && i < right.size() && left[i] == right[i]) {
        i++;
    }
    return left.substr(0, i);
}

// --- tests ---
int main() {
    vector<vector<string>> in = {{"flower", "flow", "flight"}, {"alone"}, {"flower", "", "flight"}, {"dog", "racecar", "car"}, {"test", "test", "test"}, {"ab", "a"}};
    vector<string> want = {"fl", "alone", "", "", "test", "a"};
    for (size_t k = 0; k < in.size(); k++) {
        if (longestCommonPrefix(in[k]) != want[k]) {
            cerr << "case " << k << " failed" << endl;
            return 1;
        }
    }
    cout << "ok" << endl;
}
