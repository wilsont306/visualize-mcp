# How a computer sorts a list. Before and after

Only what teaches was written again. Questions, choices, numbers and sources are as they were. 26 texts: 737 words before, 754 after. The texts that are not listed stayed.

**`image.caption`**
- Before: The IBM 077 of 1937 merged two sorted stacks of cards. Holes in them stood for numbers and letters.
- After: The IBM 077 of 1937 made one sorted stack of cards out of two sorted ones. That is merging. Holes stood for numbers and letters.

**`[0:start].questions[0].why[0]`**
- Before: Merging the two halves at the end is right. But then most of the work, sorting each half, is still to be done. Many programs do use another way, but only for very short parts.
- After: Merging the two halves at the end is right. But most of the work is sorting each half, and that is still to be done. Many programs do use another way, but only for very short parts.

**`[0:start].questions[0].why[1]`**
- Before: That does sort a list, and it has a name: selection sort. But it searches everything that is left for each number, and it merges nothing.
- After: That does sort a list, and it has a name: selection sort. But for each number it searches everything that is left. And it merges nothing.

**`[0:start].questions[0].because`**
- Before: One number alone is always in order: nothing in it can be in the wrong place. So the single numbers are the first sorted parts. Merging joins them into longer parts, with the help of a second list. This is merge sort. Programmers call the list an array.
- After: A queue of one person is always in order, and so is one number alone. So the single numbers are the first sorted parts. Merging joins them into longer parts, with the help of a second list. This is merge sort. Programmers call the list an array.

**`[0:start].questions[0].again.because`**
- Before: A part with one number has nothing that could be in the wrong place. So all four are in order, and merging can start.
- After: A queue of one person is always in order, and so is a part with one number. So all four are in order, and merging can start.

**`[2:rounds].questions[0].why[2]`**
- Before: The 2 was compared 4 times, that is right. But two of these belong to one merge: there it met the 1 first, then the 7.
- After: The 2 was compared 4 times. But two of these belong to one merge: there it met the 1 first, then the 7.

**`[2:rounds].questions[0].because`**
- Before: The 2 was merged with the 8, then with `1 7`, then with the left half. Every other number went through 3 merges too. So merging can go in rounds: in each round every part is merged with its neighbour, and the sorted parts get twice as long. A part without a neighbour waits for the next round.
- After: The 2 was merged with the 8, then with `1 7`, then with the left half. Every other number went through 3 merges too. So merging can go in rounds. In each round every part is merged with its neighbour, and the sorted parts get twice as long. A part without a neighbour waits for the next round.

**`[2:rounds].questions[0].again.why[0]`**
- Before: The 6 is merged with the 1 first, that is right. But then there are still two parts. What happens to them?
- After: The 6 is merged with the 1 first. But then there are still two parts. What happens to them?

**`[2:rounds].questions[0].again.why[3]`**
- Before: There are 4 numbers, that is right. But a merge joins two parts. It is not there for one number alone.
- After: There are 4 numbers. But a merge joins two parts. It is not there for one number alone.

**`[2:rounds].questions[1].why[1]`**
- Before: The right neighbours are joined, but only one behind the other. Merging compares the front numbers every time: is 3 or 2 smaller?
- After: The right neighbours are joined, but only one behind the other. Merging compares the two in front every time: is 3 or 2 smaller?

**`[2:rounds].questions[1].because`**
- Before: To merge two parts, always take the smaller of the two front numbers. When one part is empty, the rest of the other follows. So `3 8` and `2 6` become `2 3 6 8`.
- After: Two queues, each in order of height, become one: the shorter of the two in front always goes first. Numbers merge the same way. When one part is empty, the rest of the other follows. So `3 8` and `2 6` become `2 3 6 8`.

**`[2:rounds].questions[1].again.why[1]`**
- Before: The right neighbours are joined, but only one behind the other. Compare the front numbers: 4 or 1?
- After: The right neighbours are joined, but only one behind the other. Compare the two in front: 4 or 1?

**`[2:rounds].questions[2].why[1]`**
- Before: There is twice as much to merge in each round, that is right. But look at how fast the sorted parts grow.
- After: There is twice as much to merge in each round. But look at how fast the sorted parts grow.

**`[2:rounds].questions[2].because`**
- Before: Twice as many numbers need only one round more. After 3 rounds there are two sorted parts of 8, and one more round merges them.
- After: Each fold makes paper twice as thick. Each round makes the sorted parts twice as long. After 3 rounds there are two of 8, and one more round merges them. So twice as many numbers need only one round more.

**`[4:million].notes[2]`**
- Before: As long as a part is shorter than the whole list, there is something left to merge.
- After: While a part is shorter than the whole list, there is something left to merge.

**`[4:million].notes[3]`**
- Before: One round makes the parts twice as long: 2, 4, 8, 16 and so on. Ten rounds make them 1,024 numbers long, ten more make them over a million long.
- After: One round makes the parts twice as long: 2, 4, 8, 16 and so on. After ten rounds they are 1,024 numbers long, after ten more over a million.

**`[5:work].questions[0].why[0]`**
- Before: There is nothing to move, that is right. But Python does not know that yet. How can it find out?
- After: There is nothing to move. But Python does not know that yet. How can it find out?

**`[5:work].questions[0].because`**
- Before: Python compares each number with the one before it. After one walk it knows that the whole list is one sorted part, with nothing to merge. Merging a shuffled list would cost about 20 million comparisons: at most one for each number in each of 20 rounds.
- After: Walk along a queue once, comparing each person with the one before, and you know if it is in order. Python does this with the numbers. It finds one sorted part and nothing to merge. Merging a shuffled list would cost about 20 million comparisons: at most one for each number in each of 20 rounds.

**`[5:work].questions[0].again.why[0]`**
- Before: That is enough for the walk along the list. But in a random list the sorted parts it finds are short, so there is a lot left to merge.
- After: That is enough for the walk along the list. But in a random list the sorted parts are short, so a lot is left to merge.

**`[5:work].questions[0].again.because`**
- Before: In a random list the sorted parts are short, so nearly all the merging has to be done. The author of this sort counted 19,606,028 comparisons for 1,048,576 random numbers, and 1,048,575 when they were in order.
- After: In a random list the sorted parts are short, so nearly all the merging is still to do. The author of this sort counted 19,606,028 comparisons for 1,048,576 random numbers. When they were in order it took 1,048,575.

**`[6:yours].questions[0].why[3]`**
- Before: Starting from single songs is right, and so is going on until one part is left. But no two songs are compared here, so they would stay as they were.
- After: Starting from single songs is right, and so is going on until one part is left. But no two songs are compared here. So they would stay as they were.

**`[6:yours].questions[0].because`**
- Before: A single song is always in order. Round 1 makes `Echo Rain` and `Dawn Moon`. Round 2 compares the front songs, Echo and Dawn, and takes Dawn. Then come Echo, Moon and Rain.
- After: A single song is always in order. Round 1 makes `Echo Rain` and `Dawn Moon`. Round 2 looks at the two in front, Echo and Dawn, and takes Dawn. Then come Echo, Moon and Rain.

**`[6:yours].questions[1].why[0]`**
- Before: Every song has to be merged, that is right. But one round merges all the parts, not one song.
- After: Every song has to be merged. But one round merges all the parts, not one song.

**`[6:yours].questions[1].why[1]`**
- Before: After round 1 there are 250 parts of two songs, that is right. But the question is how many rounds it takes until one part is left.
- After: After round 1 there are 250 parts of two songs. But the question is how many rounds it takes until one part is left.

**`[6:yours].questions[1].again.why[0]`**
- Before: Every photo has to be merged, that is right. But one round merges all the parts, not one photo.
- After: Every photo has to be merged. But one round merges all the parts, not one photo.

**`[6:yours].questions[1].again.why[1]`**
- Before: After round 1 there are 100 parts of two photos, that is right. But the question is how many rounds it takes until one part is left.
- After: After round 1 there are 100 parts of two photos. But the question is how many rounds it takes until one part is left.
