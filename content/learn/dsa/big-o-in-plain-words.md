---
title: Big-O in plain words
summary: >-
  How to tell whether code will still be quick when its input gets a thousand or
  a million times bigger, by counting steps instead of timing them.
status: published
updated: '2026-12-06'
level: intermediate
---
## Counting steps

Imagine a teacher has a pile of 30 exam papers in no particular order, and she wants to find yours. She picks up the top paper and reads the name. If it isn't yours, she picks up the next one. In the worst case your paper is at the very bottom, and she reads 30 names before she finds it. With 300 papers she might read 300 names. The pile got 10 times bigger, and so did the work.

That is the idea behind everything that follows. Instead of timing code with a stopwatch, we count its steps. A step is one small action a computer does in a fixed amount of time: compare two numbers, add two numbers, read one item from a list. Reading one name off one paper is one step.

Why count steps instead of timing? A stopwatch gives a different answer on a fast laptop and an old phone, and a different answer again if the laptop is busy playing music. The number of steps is the same everywhere. And the question we really care about is not "how long does it take today?" but "what happens when the input gets much bigger?" Counting steps answers that question.

We usually count the worst case, the input that makes the code do the most work. For the teacher, that is your paper sitting at the bottom of the pile. If we know the worst case, we know the code will never be slower than that.

## Big-O: how the count grows

We write the size of the input as `n`. For the pile of papers, `n` is the number of papers. For a list of numbers, `n` is how many numbers it holds. For a word, `n` is how many letters it has.

Big-O, written with a capital O and read "big O", describes how the number of steps grows as `n` grows. The teacher's search is O(n), read "O of n", because the steps grow at the same rate as `n`: twice the papers, twice the work. Big-O does not tell you the exact number of steps or the number of seconds. It tells you the shape of the growth, and that shape is what decides whether code survives a big input.

## The five you will meet most

Most solutions you write in an interview fall into one of five shapes. Here they are, from the slowest-growing to the fastest-growing, each with something you already know.

### O(1): the same work at any size

Picking the first paper off the top of the pile takes one step, whether the pile has 30 papers or 30,000. When the number of steps does not depend on `n` at all, we call it O(1), read "O of one" and also called constant time. Reading the item at a known position in a list is O(1), and so is adding two numbers.

O(1) does not mean "one step". Code that always does 50 steps, whatever the input, is still O(1). What matters is that the count never grows.

### O(log n): halving the problem

Think of a number from 1 to 16 and let a friend find it by asking yes-or-no questions. A clever friend asks "is it bigger than 8?" Whatever you answer, half the numbers are gone, and 8 are left. The next question cuts 8 to 4, then 4 to 2, then 2 to 1. After 4 questions your friend knows the number.

![halving](/diagrams/prep/big-o-in-plain-words/halving.svg)

The number of times you can halve `n` before you reach 1 is called the logarithm of `n`, written log₂ n, or just log n. log₂ 16 is 4, because 16 halves 4 times to reach 1. Code whose steps grow like this is O(log n).

What stands out is how slowly this grows. For a number from 1 to 1,000, your friend needs only 10 questions, because 2 multiplied by itself 10 times is 1,024, which is more than 1,000. For a number from 1 to 1,000,000 the friend needs just 20, because 2 multiplied by itself 20 times is 1,048,576. The range got a thousand times bigger and the friend needed only 10 more questions. Binary search, which finds an item in a sorted list in exactly this way, is the best-known O(log n) algorithm. An algorithm is just a fixed list of steps for solving a problem, like a recipe.

### O(n): one look at each item

The teacher reading every paper is O(n). So is adding up all the numbers in a list, or finding the largest one: you have to look at every item once, and each look is a step. This is also called linear time, because if you draw the steps against `n` on a graph, you get a straight line.

When a problem needs you to look at every item, as finding the largest number does, O(n) is the best you can do. You can't be sure which number is largest without having seen all of them.

### O(n log n): sorting

Putting a list in order is the most common job that lands here. Good sorting methods, such as merge sort, split the list in half again and again, which gives the log n part, and at each level of splitting they touch all `n` items once, which gives the n part. Together that is n · log n steps.

You will meet this shape every time a solution starts with "first, sort the list". The sort costs O(n log n), so the whole solution can never be faster than that, however quick the rest is.

### O(n²): every item against every other item

Suppose a class of 30 children all shake hands with each other, once per pair. The first child shakes 29 hands, the next shakes 28 new ones, and so on, which adds up to 435 handshakes. In a class of 1,000 people it would be 499,500. The count grows like n · n, written n² and read "n squared", so we call it O(n²), or quadratic time.

In code this shape usually shows up as a loop inside another loop, both running over the same list. For example, checking whether a list has two equal numbers by comparing every number with every other number is O(n²).

## What the numbers mean

Here is how many steps each shape takes for a small input, a medium one and a large one. The log values are rounded, since log₂ 10 is about 3.3 and log₂ 1,000 is about 9.97.

| Shape | n = 10 | n = 1,000 | n = 1,000,000 |
|---|---|---|---|
| O(1) | 1 | 1 | 1 |
| O(log n) | about 3 | about 10 | about 20 |
| O(n) | 10 | 1,000 | 1,000,000 |
| O(n log n) | about 33 | about 10,000 | about 20,000,000 |
| O(n²) | 100 | 1,000,000 | 1,000,000,000,000 |

Look at the last column. A typical computer does somewhere around a hundred million simple steps a second. That is a rough figure, but it is good enough for this kind of sum. At that speed, 20,000,000 steps take about a fifth of a second. 1,000,000,000,000 steps, a million million, take about 10,000 seconds, which is close to three hours.

That is why interviewers care so much about Big-O. At n = 10 every shape is instant, and you couldn't tell them apart with a stopwatch. At n = 1,000,000 the difference between O(n log n) and O(n²) is the difference between a fifth of a second and an afternoon.

A useful habit follows from this. When a problem says the input can hold up to 100,000 items, an O(n²) solution would need about 10,000,000,000 steps, roughly 100 seconds, which is too slow. So the problem is quietly telling you to look for O(n log n) or O(n).

## Why we drop constants

Say your code goes through a list once to add up the numbers, and then a second time to find the largest. That is about 2n steps. Big-O calls it O(n), not O(2n). We drop the 2, and we would drop a 3 or a 100 just the same. There are two reasons.

The first reason is that the constant is not really knowable. Is "add a number to a total" one step or three? It depends on the language, on the compiler (the program that turns your code into instructions the computer runs) and on the chip that runs them. Two people counting the same code would get different constants. They would always agree on the shape.

The second reason is that the shape decides the outcome once `n` gets big. Compare one method that takes 100 · n steps with another that takes n² steps. At n = 10, the first takes 1,000 steps and the second only 100, so the second is faster. At n = 100 they are equal, 10,000 each. At n = 1,000, the first takes 100,000 and the second 1,000,000, and from there the gap keeps widening. However big the constant in front of `n`, n² catches up with it and then leaves it far behind.

For the same reason we keep only the biggest part. If code does n² steps in a double loop and then n more steps in a single loop, that is n² + n. At n = 1,000 that is 1,000,000 + 1,000, and the n part is about 0.1 percent of the total. It makes no real difference, so we write O(n²).

Constants still matter in real life. Code that is twice as fast is nice to have. But Big-O is the first question to ask, because a better shape beats a better constant on any input big enough to worry about.

## Space works the same way

Code also uses memory, and we count memory with the same tool. Space complexity is how much extra memory the code needs as `n` grows, not counting the input itself. Keeping a running total needs one number, whatever the size of the list, so its extra space is O(1). Making a copy of the list needs room for `n` items, so its extra space is O(n).

Often you can trade one for the other. Remembering things you have already seen costs memory, but it can save you from looking at them again. The page on [hash maps and sets](/learn/dsa/hash-maps-and-sets) shows the most common version of that trade.

## How to find the Big-O of code

Read the code from the outside in and ask how many times each part runs. Two loops one after the other, each over `n` items, take n + n steps, so the total is O(n): the steps add. A loop inside another loop, each over `n` items, runs the inside part n times for each of the n outside turns, so the total is O(n²): the steps multiply.

Here is a small Python function that checks whether a list has two equal numbers, counted line by line.

```python
def has_twin(nums):
    for i in range(len(nums)):
        for j in range(i + 1, len(nums)):
            if nums[i] == nums[j]:
                return True
    return False

# --- tests ---
assert has_twin([3, 1, 4, 1]) and not has_twin([3, 1, 4]) and not has_twin([])
print("ok")
```

The outer `for` loop runs `n` times. For each of its turns, the inner `for` loop runs over the numbers after position `i`: n − 1 times the first time, then n − 2, and so on down to 0. The `if` line does one comparison each time the inner loop runs, so in the worst case, when no two numbers are equal and the function never returns early, it makes (n − 1) + (n − 2) + … + 1 = n · (n − 1) / 2 comparisons. For 1,000 numbers that is 499,500, the same count as the handshakes. Drop the half and the smaller term, and it is O(n²).

When there are two different inputs, keep two letters. Comparing every word in a list of `n` words with every word in a list of `m` words is O(n · m), not O(n²). Writing n² there would claim the two lists are always the same size, and they aren't.

## Common mistakes

The most common mistake is missing a loop that hides inside one line. In Python, `x in my_list` looks at the items one by one, so it is O(n) on its own. Put it inside a loop over the same list and the whole thing becomes O(n²), even though you only wrote one loop. The same goes for `my_list.index(x)`, for copying with `my_list[1:]`, and for `sorted(my_list)`, which is O(n log n). Every language has lines like these, so when you count steps, count what each line does, not how many lines there are.

Another mistake is thinking O(1) means instant. It means the work doesn't grow. A step that always takes a full second is still O(1).

A third is mixing up the worst case with a lucky case. The teacher might find your paper on top, after one look, but nobody would call her search O(1) because of that. Unless someone says otherwise, Big-O talks about the worst case.

The last is reading Big-O as a stopwatch. O(n) code can be slower than O(n²) code on a list of 10 items, as the 100 · n example showed. Big-O tells you who wins as the input grows, not who wins on every input.

## Questions interviewers ask

- **What does O(n) mean?** The work grows in step with the input size.
- **Why drop constants, so O(2n) is O(n)?** Big-O describes growth as input gets large; constant factors don't change the shape.
- **What is the time of two nested loops over n items?** O(n²).
- **What is O(log n), in plain words?** Each step halves the remaining work, as in binary search.
- **Is O(1) always faster than O(n)?** No, only for large enough inputs; a constant can be big.
- **What is space complexity?** How the extra memory used grows with the input.
