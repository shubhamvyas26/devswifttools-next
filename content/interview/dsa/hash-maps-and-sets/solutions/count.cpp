#include <iostream>
#include <string>
#include <unordered_map>
#include <vector>
using namespace std;

unordered_map<string, int> countWords(const vector<string>& words) {
    unordered_map<string, int> counts;
    for (const string& w : words) {
        counts[w]++;
    }
    return counts;
}

// --- tests ---
int main() {
    vector<vector<string>> in = {{"the", "cat", "saw", "the", "dog"}, {"a", "a", "a"}, {}};
    vector<unordered_map<string, int>> want = {{{"the", 2}, {"cat", 1}, {"saw", 1}, {"dog", 1}}, {{"a", 3}}, {}};
    for (size_t k = 0; k < in.size(); k++) {
        if (countWords(in[k]) != want[k]) {
            cerr << "case " << k << " failed" << endl;
            return 1;
        }
    }
    cout << "ok" << endl;
}
