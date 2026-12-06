export const lessons = [
  [
    "Activity Selection",
    "Pick the largest number of non-overlapping activities",
    "Your clubs have booked overlapping workshops. Which ones can you attend if you can leave one just as the next begins?",
    "Sort by finish time and take the first compatible activity. Finishing early leaves at least as much room as any other first choice.",
    "Give an exchange argument. Replace the first activity of an optimal schedule with the earliest finisher, then apply the same reasoning to the remainder.",
    "Sorting by start time can trap you in one long meeting. Check equal endpoints and an empty schedule.",
    "n, then n start/end pairs. Assume 0 ≤ start < end. Print the maximum count.",
    "5\n1 4\n3 5\n0 6\n5 7\n8 9",
    "3",
    "Try every subset and check for overlap · O(2ⁿ × n²) time, O(n) extra space with recursion",
    "Sort by end time and scan · O(n log n) time, O(n) extra space for input and sort storage",
    "If already sorted by finish time, scan directly · O(n) time, O(1) working space",
    "Sort by finish time|Keep the last finish time|If the activity starts at or after it, take it|Print how many you took",
    "(1,4) fits. Take it.|(3,5) and (0,6) start too early. Skip them.|(5,7) fits. Take it.|(8,9) fits. The count is 3.",
    "Sort activities by end time\nlastEnd ← 0; count ← 0\nFOR each activity (start, end):\n    IF start ≥ lastEnd:\n        count ← count + 1\n        lastEnd ← end\nRETURN count",
    [
      "✓ 1–4;3–5;0–6;5–7;8–9",
      "✓ 1–4;× 3–5;× 0–6;5–7;8–9",
      "✓ 1–4;× 3–5;× 0–6;✓ 5–7;8–9",
      "✓ 1–4;× 3–5;× 0–6;✓ 5–7;✓ 8–9"
    ]
  ],
  [
    "Huffman Coding",
    "Find the fewest bits needed to encode a message",
    "A student newsletter repeats some letters more often than others. Give the common letters shorter codes to make the newsletter smaller.",
    "Merge the two smallest frequencies repeatedly. Each merge gives every symbol in both groups one extra bit in its code.",
    "Explain why the two least frequent symbols can be siblings at the deepest level of some optimal tree. A heap makes each merge efficient.",
    "For this exercise, an alphabet with one symbol uses a one-bit code. Equal weights may produce different trees with the same cost.",
    "n, then n positive frequencies. Print minimum total encoded bits.",
    "4\n1 2 4 8",
    "25",
    "Re-sort the remaining weights before every merge · O(n² log n) time, O(n) space",
    "Use a min-heap · O(n log n) time, O(n) space",
    "For sorted frequencies, merge using two queues · O(n) time, O(n) space",
    "Put frequencies into a min-heap|Remove the two smallest and add their sum to the cost|Put the sum back and repeat|Print total cost",
    "Merge 1 and 2 into 3. Cost so far is 3.|Merge 3 and 4 into 7. Cost so far is 10.|Merge 7 and 8 into 15. Total cost is 25.",
    "IF only one frequency: RETURN that frequency\nPut all frequencies in a min-heap\ncost ← 0\nWHILE heap has at least two items:\n    merged ← popMin() + popMin()\n    cost ← cost + merged\n    push(merged)\nRETURN cost",
    [
      "✓ 3;4;8",
      "✓ 7;8",
      "✓ 15"
    ]
  ],
  [
    "Minimum Spanning Tree",
    "Connect every building using the least cable",
    "Plan cables between campus buildings. You only need a path from each building to the others.",
    "Sort cables by cost and add each cable that connects two separate groups. A disjoint-set structure tracks the groups.",
    "Explain why the cheapest edge crossing a cut can be included in an optimal spanning tree. Compare Kruskal and Prim for different graph densities.",
    "An edge inside one group would create a cycle. Count selected edges to detect a disconnected graph.",
    "n m, then m undirected edges u v cost. Vertices are numbered from 0. Print minimum cost or -1 when disconnected.",
    "4 5\n0 1 1\n1 2 2\n0 2 3\n2 3 4\n1 3 7",
    "7",
    "Check subsets of edges for a spanning tree · O(2ᵐ × (n+m)) time, O(n+m) space",
    "Kruskal with disjoint sets · O(m log m + n) time, O(n+m) space",
    "For a dense graph use array-based Prim · O(n²) time, O(n²) space with a matrix",
    "Sort edges by cost|Start with each vertex in its own group|Join different groups and add the cost|Print total if all vertices are connected",
    "Add 0–1 for 1.|Add 1–2 for 2. Cost is 3.|Skip 0–2. Both are already connected.|Add 2–3 for 4. Total is 7.",
    "Sort edges by cost\nStart with each vertex in its own group\ncost ← 0\nFOR each (u, v, weight):\n    IF find(u) ≠ find(v):\n        union(u,v)\n        cost ← cost + weight\nRETURN cost if at most one group remains, else −1",
    [
      "✓ 0–1;1–2;0–2;2–3",
      "✓ 0–1;✓ 1–2;0–2;2–3",
      "✓ 0–1;✓ 1–2;× 0–2;2–3",
      "✓ 0–1;✓ 1–2;× 0–2;✓ 2–3"
    ]
  ],
  [
    "Fractional Knapsack",
    "Pack the most value into a weight limit",
    "Buy snacks from bulk bins for a college event. You can take half a kilo from any bin.",
    "Sort by value per unit of weight. Fill from the most valuable per kilogram, taking a fraction when needed.",
    "Explain why the exchange argument needs divisible items. The 0/1 knapsack version has different rules.",
    "Sort by value per weight. Assume each weight is positive, values are nonnegative, and capacity may be zero.",
    "n capacity, then n weight/value pairs. Print the maximum value to 2 decimals.",
    "3 50\n10 60\n20 100\n30 120",
    "240.00",
    "Find the best remaining ratio by scanning at every step · O(n²) time, O(n) space",
    "Sort by ratio then fill · O(n log n) time, O(n) space",
    "When items arrive sorted by ratio, consume in one pass · O(n) time, O(1) working space",
    "Compute value per weight|Sort largest ratio first|Take as much as fits from each item|Print value to two places",
    "Take all 10 units at 6 each. Value is 60.|Take all 20 units at 5 each. Value is 160.|Take 20 of the last 30 units at 4 each. Total is 240.",
    "Sort items by descending value / weight\nvalue ← 0\nFOR each (weight, reward):\n    take ← min(weight, capacity)\n    value ← value + take × reward / weight\n    capacity ← capacity − take\n    IF capacity = 0: STOP\nRETURN value",
    [
      "✓ 10 kg;20 kg;30 kg",
      "✓ 10 kg;✓ 20 kg;30 kg",
      "✓ 10 kg;✓ 20 kg;✓ 20 of 30 kg"
    ]
  ],
  [
    "Dijkstra’s Algorithm",
    "Find the shortest route to every campus building",
    "From the hostel, find the fastest walk to each classroom. Every path takes zero or more minutes.",
    "Set the source distance to zero. Repeatedly settle the nearest unsettled vertex and try to improve the distances of its neighbours.",
    "Explain why a settled distance is final. Mention that the argument depends on nonnegative edge weights.",
    "A graph can have unreachable buildings. Print -1 for those. Check zero-weight edges and duplicate edges.",
    "n m source, then m directed edges u v weight. Vertices start at 0. Print distances in vertex order.",
    "5 5 0\n0 1 4\n0 2 1\n2 1 2\n1 3 1\n2 3 5",
    "0 3 1 4 -1",
    "Try all simple paths · exponential time, O(n+m) space with DFS",
    "Scan vertices for the nearest unsettled one · O(n²+m) time, O(n+m) space",
    "Use a binary heap for sparse graphs · O((n+m) log(n+m)) time, O(n+m) space",
    "Set source to zero and others to infinity|Find the nearest unsettled vertex|Settle it and update its neighbours|Repeat until no reachable vertex remains",
    "Settle 0. Tentative distances are 4 to vertex 1 and 1 to vertex 2.|Settle 2. Lower vertex 1 to 3 and set vertex 3 to 6.|Settle 1. Lower vertex 3 to 4.|Settle 3. Vertex 4 stays unreachable.",
    "Fill distance with ∞; distance[source] ← 0\nWHILE some unsettled vertex has a finite distance:\n    u ← unsettled vertex with smallest distance\n    mark u settled\n    FOR each outgoing (v, weight) from u:\n        distance[v] ← min(distance[v], distance[u] + weight)\nRETURN distances, writing −1 for ∞",
    [
      "✓ 0: 0;1: 4;2: 1;3: ∞;4: ∞",
      "✓ 0: 0;1: 3;✓ 2: 1;3: 6;4: ∞",
      "✓ 0: 0;✓ 1: 3;✓ 2: 1;3: 4;4: ∞",
      "✓ 0: 0;✓ 1: 3;✓ 2: 1;✓ 3: 4;× 4: ∞"
    ]
  ],
  [
    "Job Sequencing",
    "Earn the highest reward before deadlines",
    "You have one hour per day for paid campus event tasks. Each task takes one hour and must finish by its deadline.",
    "Sort by reward, then place each job in the latest available slot on or before its deadline.",
    "Explain why a later free slot preserves earlier slots for tasks with earlier deadlines. Mention how disjoint sets can find predecessor slots.",
    "Cap deadlines at n because at most n jobs fit. Assume positive deadlines and nonnegative rewards.",
    "n, then n deadline/reward pairs. Print maximum reward.",
    "5\n2 100\n1 19\n2 27\n1 25\n3 15",
    "142",
    "Try every ordered subset · O(n × n!) time, O(n) space",
    "Sort and scan backward for a slot · O(n log n + n²) time, O(n) space",
    "Track the latest free slot with ranked disjoint sets and predecessor metadata · O(n log n) total time, O(n) space",
    "Sort jobs by reward, descending|Start at the job deadline or n, whichever is smaller|Put the job in the latest free slot if one exists|Add rewards from scheduled jobs",
    "Put reward 100 in slot 2.|Put reward 27 in slot 1.|Skip rewards 25 and 19 because slot 1 is taken.|Put reward 15 in slot 3. Total is 142.",
    "Sort jobs by descending reward\nMark slots 1 through n free\nreward ← 0\nFOR each job:\n    Find the latest free slot ≤ min(deadline, n)\n    IF a slot exists:\n        mark it used\n        reward ← reward + job.reward\nRETURN reward",
    [
      "Slot 1: free;✓ Slot 2: 100;Slot 3: free",
      "✓ Slot 1: 27;✓ Slot 2: 100;Slot 3: free",
      "✓ Slot 1: 27;✓ Slot 2: 100;Slot 3: free;× 25 and 19",
      "✓ Slot 1: 27;✓ Slot 2: 100;✓ Slot 3: 15"
    ]
  ]
];
