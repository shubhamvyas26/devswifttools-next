def is_anagram(s, t):
    if len(s) != len(t):
        return False
    count = {}
    for c in s:
        count[c] = count.get(c, 0) + 1
    for c in t:
        if count.get(c, 0) == 0:
            return False
        count[c] -= 1
    return True

# --- tests ---
CASES = [
    ("anagram", "nagaram", True),
    ("rat", "car", False),
    ("a", "a", True),
    ("ab", "a", False),
    ("aacc", "ccac", False),
    ("listen", "silent", True),
]
for s, t, want in CASES:
    assert is_anagram(s, t) == want, (s, t, want)
print("ok")
