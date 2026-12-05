def count_words(words):
    counts = {}
    for w in words:
        counts[w] = counts.get(w, 0) + 1
    return counts

# --- tests ---
CASES = [
    (["the", "cat", "saw", "the", "dog"], {"the": 2, "cat": 1, "saw": 1, "dog": 1}),
    (["a", "a", "a"], {"a": 3}),
    ([], {}),
]
for words, want in CASES:
    assert count_words(words) == want, (words, want)
print("ok")
