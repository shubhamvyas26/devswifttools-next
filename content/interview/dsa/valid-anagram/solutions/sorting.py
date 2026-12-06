def is_anagram(s, t):
    if len(s) != len(t):
        return False
    a = sorted(s)
    b = sorted(t)
    return a == b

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
