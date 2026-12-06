#include <iostream>
#include <string>
#include <unordered_map>
#include <vector>
using namespace std;

bool isAnagram(const string& s, const string& t) {
    if (s.size() != t.size()) {
        return false;
    }
    unordered_map<char, int> count;
    for (size_t i = 0; i < s.size(); i++) {
        char c = s[i];
        count[c]++;
    }
    for (size_t j = 0; j < t.size(); j++) {
        char c = t[j];
        auto it = count.find(c);
        if (it == count.end() || it->second == 0) {
            return false;
        }
        it->second--;
    }
    return true;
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
