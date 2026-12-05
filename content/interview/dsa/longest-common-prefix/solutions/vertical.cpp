#include <iostream>
#include <string>
#include <vector>
using namespace std;

string longestCommonPrefix(const vector<string>& strs) {
    const string& first = strs[0];
    for (size_t i = 0; i < first.size(); i++) {
        char c = first[i];
        for (size_t j = 1; j < strs.size(); j++) {
            const string& word = strs[j];
            if (i == word.size() || word[i] != c) {
                return first.substr(0, i);
            }
        }
    }
    return first;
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
