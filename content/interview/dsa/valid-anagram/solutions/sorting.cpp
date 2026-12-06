#include <algorithm>
#include <iostream>
#include <string>
#include <vector>
using namespace std;

bool isAnagram(string s, string t) {
    if (s.size() != t.size()) {
        return false;
    }
    sort(s.begin(), s.end());
    sort(t.begin(), t.end());
    return s == t;
}

// --- tests ---
int main() {
    vector<vector<string>> in = {{"anagram", "nagaram"}, {"rat", "car"}, {"a", "a"}, {"ab", "a"}, {"aacc", "ccac"}, {"listen", "silent"}};
    vector<bool> want = {true, false, true, false, false, true};
    for (size_t k = 0; k < in.size(); k++) {
        if (isAnagram(in[k][0], in[k][1]) != want[k]) {
            cerr << "case " << k << " failed" << endl;
            return 1;
        }
    }
    cout << "ok" << endl;
}
