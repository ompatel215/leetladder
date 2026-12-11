// Curated lists. NeetCode 150 in category order; '*' marks Blind 75 membership,
// '!' marks Blind 75 problems that aren't in NeetCode 150.
export type ListId = 'starter' | 'blind75' | 'nc150' | 'nc250'
export type Entry = { slug: string; title: string; category: string; lists: ListId[] }

export const LISTS: { id: ListId; name: string; short: string }[] = [
  { id: 'starter', name: 'Starter', short: 'Starter' },
  { id: 'blind75', name: 'Blind 75', short: 'Blind 75' },
  { id: 'nc150', name: 'NeetCode 150', short: 'NC 150' },
  { id: 'nc250', name: 'NeetCode 250', short: 'NC 250' },
]
// NeetCode 250 = NeetCode 150 + 100 more; those 100 aren't catalogued yet.
export const NC250_PENDING = 100

// NeetCode's lists and order, checked against neetcode-gh/leetcode's .problemSiteData.json (2026-12-10). Blind 75
// follows NeetCode's version (Combination Sum; the original post linked Combination Sum IV, kept as a problem only).
const RAW: [string, string[]][] = [
  ['Arrays & Hashing', ['*Contains Duplicate', '*Valid Anagram', '*Two Sum', '*Group Anagrams', '*Top K Frequent Elements', '*Product of Array Except Self', 'Valid Sudoku', '*Encode and Decode Strings', '*Longest Consecutive Sequence']],
  ['Two Pointers', ['*Valid Palindrome', 'Two Sum II - Input Array Is Sorted', '*3Sum', '*Container With Most Water', 'Trapping Rain Water']],
  ['Sliding Window', ['*Best Time to Buy and Sell Stock', '*Longest Substring Without Repeating Characters', '*Longest Repeating Character Replacement', 'Permutation in String', '*Minimum Window Substring', 'Sliding Window Maximum']],
  ['Stack', ['*Valid Parentheses', 'Min Stack', 'Evaluate Reverse Polish Notation', 'Generate Parentheses', 'Daily Temperatures', 'Car Fleet', 'Largest Rectangle in Histogram']],
  ['Binary Search', ['Binary Search', 'Search a 2D Matrix', 'Koko Eating Bananas', '*Find Minimum in Rotated Sorted Array', '*Search in Rotated Sorted Array', 'Time Based Key-Value Store', 'Median of Two Sorted Arrays']],
  ['Linked List', ['*Reverse Linked List', '*Merge Two Sorted Lists', '*Reorder List', '*Remove Nth Node From End of List', 'Copy List with Random Pointer', 'Add Two Numbers', '*Linked List Cycle', 'Find the Duplicate Number', 'LRU Cache', '*Merge k Sorted Lists', 'Reverse Nodes in k-Group']],
  ['Trees', ['*Invert Binary Tree', '*Maximum Depth of Binary Tree', 'Diameter of Binary Tree', 'Balanced Binary Tree', '*Same Tree', '*Subtree of Another Tree', '*Lowest Common Ancestor of a Binary Search Tree', '*Binary Tree Level Order Traversal', 'Binary Tree Right Side View', 'Count Good Nodes in Binary Tree', '*Validate Binary Search Tree', '*Kth Smallest Element in a BST', '*Construct Binary Tree from Preorder and Inorder Traversal', '*Binary Tree Maximum Path Sum', '*Serialize and Deserialize Binary Tree']],
  ['Heap / Priority Queue', ['Kth Largest Element in a Stream', 'Last Stone Weight', 'K Closest Points to Origin', 'Kth Largest Element in an Array', 'Task Scheduler', 'Design Twitter', '*Find Median from Data Stream']],
  ['Backtracking', ['Subsets', '*Combination Sum', 'Permutations', 'Subsets II', 'Combination Sum II', '*Word Search', 'Palindrome Partitioning', 'Letter Combinations of a Phone Number', 'N-Queens']],
  ['Tries', ['*Implement Trie (Prefix Tree)', '*Design Add and Search Words Data Structure', '*Word Search II']],
  ['Graphs', ['*Number of Islands', '*Clone Graph', 'Max Area of Island', '*Pacific Atlantic Water Flow', 'Surrounded Regions', 'Rotting Oranges', 'Walls and Gates', '*Course Schedule', 'Course Schedule II', 'Redundant Connection', '*Number of Connected Components in an Undirected Graph', '*Graph Valid Tree', 'Word Ladder']],
  ['Advanced Graphs', ['Reconstruct Itinerary', 'Min Cost to Connect All Points', 'Network Delay Time', 'Swim in Rising Water', '*Alien Dictionary', 'Cheapest Flights Within K Stops']],
  ['1-D Dynamic Programming', ['*Climbing Stairs', 'Min Cost Climbing Stairs', '*House Robber', '*House Robber II', '*Longest Palindromic Substring', '*Palindromic Substrings', '*Decode Ways', '*Coin Change', '*Maximum Product Subarray', '*Word Break', '*Longest Increasing Subsequence', 'Partition Equal Subset Sum', '+Combination Sum IV']],
  ['2-D Dynamic Programming', ['*Unique Paths', '*Longest Common Subsequence', 'Best Time to Buy and Sell Stock with Cooldown', 'Coin Change II', 'Target Sum', 'Interleaving String', 'Longest Increasing Path in a Matrix', 'Distinct Subsequences', 'Edit Distance', 'Burst Balloons', 'Regular Expression Matching']],
  ['Greedy', ['*Maximum Subarray', '*Jump Game', 'Jump Game II', 'Gas Station', 'Hand of Straights', 'Merge Triplets to Form Target Triplet', 'Partition Labels', 'Valid Parenthesis String']],
  ['Intervals', ['*Insert Interval', '*Merge Intervals', '*Non-overlapping Intervals', '*Meeting Rooms', '*Meeting Rooms II', 'Minimum Interval to Include Each Query']],
  ['Math & Geometry', ['*Rotate Image', '*Spiral Matrix', '*Set Matrix Zeroes', 'Happy Number', 'Plus One', 'Pow(x, n)', 'Multiply Strings', 'Detect Squares']],
  ['Bit Manipulation', ['Single Number', '*Number of 1 Bits', '*Counting Bits', '*Reverse Bits', '*Missing Number', '*Sum of Two Integers', 'Reverse Integer']],
]

// LeetCode slugs follow from titles: "Pow(x, n)" -> "powx-n", "Two Sum II - Input..." -> "two-sum-ii-input...".
export const slugify = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9\s-]/g, '').trim().replace(/[\s-]+/g, '-')

export const CATALOG: Entry[] = RAW.flatMap(([category, titles]) =>
  titles.map(t => {
    const mark = t[0]
    // * all lists, ! Blind 75 only, + an extra problem in no list (still reviewable), unmarked: NeetCode 150 and 250
    const title = '*!+'.includes(mark) ? t.slice(1) : t
    const lists: ListId[] = mark === '!' ? ['blind75'] : mark === '*' ? ['blind75', 'nc150', 'nc250'] : mark === '+' ? [] : ['nc150', 'nc250']
    return { slug: slugify(title), title, category, lists }
  }),
)

// Starter: a short fundamentals-first path for beginners. ponytail: placeholder set, final contents TBD (docs/NOTES.md).
const STARTER = [
  'contains-duplicate', 'valid-anagram', 'two-sum', 'valid-palindrome', 'valid-parentheses', 'group-anagrams',
  'two-sum-ii-input-array-is-sorted', 'min-stack', 'top-k-frequent-elements', 'container-with-most-water',
  'daily-temperatures', '3sum',
]

export const inList = (list: ListId) =>
  list === 'starter'
    ? STARTER.map(slug => CATALOG.find(e => e.slug === slug)!)
    : CATALOG.filter(e => e.lists.includes(list))
