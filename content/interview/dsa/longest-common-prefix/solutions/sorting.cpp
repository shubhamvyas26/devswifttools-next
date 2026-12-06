#include <algorithm>
#include <iostream>
#include <string>
#include <vector>
using namespace std;

string longestCommonPrefix(vector<string> strs) {
    sort(strs.begin(), strs.end());
    const string& first = strs.front();
    const string& last = strs.back();
    size_t i = 0;
    while (i < first.size() && i < last.size() && first[i] == last[i]) {
        i++;
    }
    return first.substr(0, i);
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
