#include <algorithm>
#include <iostream>
#include <string>
#include <unordered_map>
#include <vector>
using namespace std;

vector<vector<string>> groupAnagrams(const vector<string>& strs) {
    unordered_map<string, vector<string>> groups;
    for (size_t i = 0; i < strs.size(); i++) {
        const string& word = strs[i];
        int count[26] = {0};
        for (size_t j = 0; j < word.size(); j++) {
            count[word[j] - 'a']++;
        }
        string key;
        for (int c = 0; c < 26; c++) {
            key += to_string(count[c]) + '#';
        }
        groups[key].push_back(word);
    }
    vector<vector<string>> result;
    for (auto& [key, group] : groups) {
        result.push_back(group);
    }
    return result;
}

// --- tests ---
vector<vector<string>> norm(vector<vector<string>> groups) {
    for (auto& g : groups) sort(g.begin(), g.end());
    sort(groups.begin(), groups.end());
    return groups;
}

int main() {
    vector<vector<string>> in = {{"eat", "tea", "tan", "ate", "nat", "bat"}, {""}, {"a"}, {}, {"ab", "ba", "ab"}, {"abc", "def"}, {"abbbbbbbbbbb", "aaaaaaaaaaab"}};
    vector<vector<vector<string>>> want = {
        {{"ate", "eat", "tea"}, {"bat"}, {"nat", "tan"}}, {{""}}, {{"a"}}, {}, {{"ab", "ab", "ba"}}, {{"abc"}, {"def"}}, {{"aaaaaaaaaaab"}, {"abbbbbbbbbbb"}}};
    for (size_t k = 0; k < in.size(); k++) {
        vector<string> before = in[k];
        auto got = groupAnagrams(in[k]);
        if (in[k] != before) {
            cerr << "case " << k << ": input changed" << endl;
            return 1;
        }
        if (norm(got) != norm(want[k])) {
            cerr << "case " << k << " failed" << endl;
            return 1;
        }
    }
    cout << "ok" << endl;
}
