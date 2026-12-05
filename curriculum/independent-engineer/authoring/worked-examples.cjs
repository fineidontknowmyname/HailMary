// Newly authored, separate examples. Drafts require actual human content review.
// day, problem, full pseudocode, worked trace, expected/boundary verification,
// misconception, trade-off. These are not original exercise or mixed-task counts.
module.exports = [
[2,'Split 137 minutes into whole hours and remaining minutes.',`FUNCTION splitMinutes(m)
  REQUIRE m is an integer AND m >= 0
  hours = m DIV 60
  minutes = m MOD 60
  RETURN (hours, minutes)`,['137 DIV 60 = 2; 137 MOD 60 = 17.','2 * 60 + 17 reconstructs 137.'],'137 -> (2,17); 0 -> (0,0); 60 -> (1,0).','Ordinary division returns a fraction; DIV and MOD express whole groups and remainder.','Constant arithmetic is enough; storing every elapsed minute wastes space.'],
[3,'Accept a temperature reading only when it is in the inclusive range -10 to 50.',`FUNCTION acceptTemperature(t)
  IF t < -10 OR t > 50
    RETURN false
  RETURN true`,['-10 fails neither rejection condition, so it is accepted.','51 satisfies t > 50 and is rejected.'],'Test -11,false; -10,true; 50,true; 51,false.','Using AND to reject requires a number to be simultaneously below and above the range.','An explicit boundary guard is easy to audit; a compact Boolean expression is also valid.'],
[4,'Find the first index of a negative reading; return -1 if none exists.',`FUNCTION firstNegative(a)
  FOR i = 0 TO length(a)-1
    IF a[i] < 0
      RETURN i
  RETURN -1`,['For [4,0,-2,-3], i=0 and i=1 do not return.','At i=2, -2 < 0; return 2 without visiting -3.'],'[4,0,-2,-3] -> 2; [] -> -1; [0,2] -> -1.','Returning -1 inside the loop would stop after the first nonnegative value.','Early exit avoids later work but worst-case time remains O(n).'],
[5,'Define a pure clamp function returning the closest value inside [lo,hi].',`FUNCTION clamp(x, lo, hi)
  REQUIRE lo <= hi
  IF x < lo: RETURN lo
  IF x > hi: RETURN hi
  RETURN x`,['clamp(12,0,10) takes the second branch and returns 10.','clamp(4,0,10) reaches RETURN x and returns 4.'],'-2 -> 0, 4 -> 4, 12 -> 10 for [0,10]; lo=hi always returns that endpoint.','Do not mutate caller settings or silently swap invalid bounds.','A pure function is easy to test; callers still must handle its precondition.'],
[6,'Return a copy of a list with adjacent equal values compressed.',`FUNCTION compressRuns(a)
  out = []
  FOR value IN a
    IF length(out) == 0 OR out[last] != value
      APPEND value TO out
  RETURN out`,['[2,2,3,2] appends 2, skips 2, appends 3, appends 2.','Only adjacent duplicates disappear; output is [2,3,2].'],'[] -> []; [7,7] -> [7]; [2,3,2] remains unchanged.','A set removes nonadjacent repeats too and changes the contract.','A returned copy costs O(n) space and preserves the input.'],
[8,'Count pairs of distinct indices whose values differ by exactly one.',`FUNCTION countNeighbors(a)
  count = 0
  FOR i = 0 TO length(a)-1
    FOR j = i+1 TO length(a)-1
      IF ABS(a[i]-a[j]) == 1
        count = count+1
  RETURN count`,['For [2,3,3], pairs (0,1) and (0,2) match.','Pair (1,2) differs by zero; result 2.'],'[2,3,3] -> 2; [] -> 0; [4] -> 0.','Index pairs, not distinct value pairs, are counted.','O(n²) pair enumeration is straightforward; a frequency-map approach needs extra reasoning and space.'],
[9,'Find the first value that appears for a second time during a left-to-right scan.',`FUNCTION firstRepeat(a)
  seen = EMPTY_SET
  FOR value IN a
    IF value IN seen: RETURN value
    INSERT value INTO seen
  RETURN NONE`,['For [4,1,4,1], seen becomes {4}, then {4,1}.','The third input is already present; return 4.'],'[] -> NONE; [0,0] -> 0; [1,2] -> NONE.','Check membership before insertion; otherwise every value appears present.','Expected O(n) hashing uses O(k) space; a nested scan uses less extra space.'],
[10,'On a sorted list, determine whether values at two distinct indices have sum below a limit.',`FUNCTION hasSmallPair(a, limit)
  left = 0
  right = length(a)-1
  WHILE left < right
    IF a[left]+a[right] < limit: RETURN true
    right = right-1
  RETURN false`,['For [1,4,8], limit=7: 1+8 is not below 7, so move right.','Then 1+4=5 < 7; return true.'],'[1,4,8],7 -> true; [4,8],7 -> false; singleton -> false.','The sorted precondition is essential: discarding the largest cannot be justified on arbitrary order.','This illustrative O(n) scan is simple; the two smallest values suffice for this particular existence question.'],
[11,'Compute the sum in an inclusive index range using a prefix array with an initial zero.',`FUNCTION prefix(a)
  p = [0]
  FOR value IN a: APPEND p[last]+value TO p
  RETURN p
FUNCTION rangeSum(p, left, right)
  REQUIRE 0 <= left <= right < length(p)-1
  RETURN p[right+1]-p[left]`,['[3,-1,5] creates [0,3,2,7].','Range [1,2] is p[3]-p[1] = 7-3 = 4.'],'[0,0] sums to 3; [1,2] sums to 4; negative values are allowed.','The extra leading zero prevents a special case when left is zero.','O(n) preprocessing enables O(1) static queries; updates require another structure.'],
[12,'Find the first sorted value not less than a key, returning n if none exists.',`FUNCTION lowerBound(a, key)
  lo = 0; hi = length(a)
  WHILE lo < hi
    mid = lo + (hi-lo) DIV 2
    IF a[mid] < key: lo = mid+1
    ELSE: hi = mid
  RETURN lo`,['For [1,3,3,8], key=3: mid=2 moves hi to 2.','mid=1 moves hi to 1; mid=0 moves lo to 1; return 1.'],'Key 0 -> 0; key 9 -> 4; empty list -> 0.','The right boundary is exclusive; hi=mid preserves a possible answer.','O(log n) comparisons assume efficient random access and sorted input.'],
[16,'Return the value of the last node in an acyclic linked list, or NONE for empty.',`FUNCTION tailValue(head)
  IF head == NONE: RETURN NONE
  current = head
  WHILE current.next != NONE
    current = current.next
  RETURN current.value`,['For 6 -> 9 -> NONE, current starts at 6.','One move reaches 9; its next is NONE, so return 9.'],'Empty -> NONE; singleton 6 -> 6; input links do not change.','A cyclic list violates the precondition and may never terminate.','One pointer uses O(1) auxiliary space but a tail lookup still takes O(n).'],
[17,'Evaluate a postfix expression made of integers and binary plus/minus.',`FUNCTION postfix(tokens)
  stack = []
  FOR token IN tokens
    IF token is an integer: PUSH token
    ELSE
      REQUIRE size(stack) >= 2 AND token IN {+, -}
      right = POP; left = POP
      PUSH (left+right IF token == + ELSE left-right)
  REQUIRE size(stack) == 1
  RETURN POP`,['Tokens [8,3,-,2,+]: push 8 and 3, compute 8-3=5.','Push 2 and add 5+2=7.'],'[8,3,-,2,+] -> 7; [+] and [1,2] are invalid.','For subtraction, the first pop is the right operand.','O(n) work uses a stack whose peak size depends on expression shape.'],
[18,'Process a queue in arrival order until a nonnegative service-time budget is exhausted.',`FUNCTION servedPrefix(jobs, budget)
  REQUIRE budget >= 0 AND every duration > 0
  served = []
  FOR job IN jobs IN FIFO_ORDER
    IF job.duration > budget: BREAK
    budget = budget-job.duration
    APPEND job.id TO served
  RETURN served`,['For A:2,B:4,C:1 and budget 5, serve A; budget becomes 3.','B does not fit; stop rather than skipping ahead to C.'],'Budget 5 -> [A]; budget 6 -> [A,B]; empty queue -> [].','Skipping an expensive front job changes the FIFO prefix contract.','A prefix policy is predictable but can leave unused capacity.'],
[19,'Use selection sort to order three distinct scores and trace each swap.',`FUNCTION selectionSort(a)
  FOR i = 0 TO length(a)-2
    best = i
    FOR j = i+1 TO length(a)-1
      IF a[j] < a[best]: best = j
    SWAP a[i], a[best]
  RETURN a`,['[9,2,5]: at i=0 the smallest index is 1; swap to [2,9,5].','At i=1 swap indices 1 and 2; result [2,5,9].'],'[9,2,5] -> [2,5,9]; empty and singleton are unchanged.','Selection sort is generally unstable when records share keys.','O(n²) comparisons and O(1) extra space; it may use fewer swaps than bubble sort.'],
[22,'Recursively compute the product of the first n positive integers.',`FUNCTION factorial(n)
  REQUIRE n is an integer AND n >= 0
  IF n == 0: RETURN 1
  RETURN n * factorial(n-1)`,['factorial(3) waits for 3 * factorial(2).','Unwind: 1, then 1, then 2, then 6.'],'0 -> 1; 3 -> 6; negative input is rejected.','Without a base case, smaller arguments alone do not stop recursion.','O(n) calls need O(n) stack; a loop avoids that stack growth.'],
[23,'Stably merge two sorted streams of labeled equal-key records.',`FUNCTION merge(left, right)
  i = 0; j = 0; out = []
  WHILE i < size(left) AND j < size(right)
    IF left[i].key <= right[j].key
      APPEND left[i] TO out; i = i+1
    ELSE
      APPEND right[j] TO out; j = j+1
  APPEND left[i:] TO out
  APPEND right[j:] TO out
  RETURN out`,['Left=[(2,L),(5,M)], right=[(2,R),(4,S)].','Choose L before R on equality, then S, then M.'],'Keys become [2,2,4,5]; labels L,R,S,M show cross-stream stability.','Using < instead of <= can reverse the cross-stream order of equal keys.','O(n+m) time requires output space for this non-mutating version.'],
[24,'Find the minimum sum of exactly k consecutive readings.',`FUNCTION minWindow(a, k)
  REQUIRE 1 <= k <= length(a)
  total = 0
  FOR i = 0 TO k-1: total = total+a[i]
  best = total
  FOR end = k TO length(a)-1
    total = total+a[end]-a[end-k]
    best = MIN(best,total)
  RETURN best`,['For [5,-2,4,1], k=2: initial sum 3.','Next sums are 2 and 5; minimum 2.'],'k=1 finds the minimum value; negative values are allowed in fixed-size windows.','Initialize best from a real window, not zero.','O(n) rolling sums use constant space; variable-size nonnegative-window logic is a different algorithm.'],
[29,'Return the number of leaves in a binary tree.',`FUNCTION leaves(node)
  IF node == NONE: RETURN 0
  IF node.left == NONE AND node.right == NONE: RETURN 1
  RETURN leaves(node.left)+leaves(node.right)`,['Root 8 with left leaf 3 and right node 10 with leaf 12.','leaves(3)=1; leaves(10)=1; total=2.'],'Empty tree -> 0; singleton -> 1; a one-child node is not a leaf.','A leaf requires both child links to be empty.','O(n) traversal uses O(h) call stack and may overflow on a deep chain.'],
[31,'Find the smallest key in a nonempty binary search tree.',`FUNCTION smallest(root)
  REQUIRE root != NONE AND BST invariant holds
  current = root
  WHILE current.left != NONE
    current = current.left
  RETURN current.key`,['Root 9 has left child 4, which has left child 2.','Follow 9 -> 4 -> 2; stop when no left child exists.'],'Minimum is 2; a singleton returns its own key.','This relies on the BST ordering invariant, not on every binary tree.','O(h) work is logarithmic only when tree height is logarithmic.'],
[32,'Compute distance layers from vertex S in an unweighted graph.',`FUNCTION distances(graph, S)
  distance = {S:0}; queue = FIFO([S])
  WHILE queue not empty
    v = DEQUEUE queue
    FOR u IN graph[v]
      IF u NOT IN distance
        distance[u] = distance[v]+1
        ENQUEUE u
  RETURN distance`,['Edges S-X,S-Y,X-Z: set X and Y to distance 1.','Popping X discovers Z at distance 2; Y adds nothing new.'],'S=0, X=1, Y=1, Z=2; unreachable vertices remain absent.','Mark on enqueue to avoid repeatedly scheduling the same vertex.','O(V+E) traversal uses a queue and distance map; weights require another method.'],
[33,'Detect a cycle in a directed graph using DFS color states.',`FUNCTION hasCycle(graph)
  color = WHITE for every vertex
  FUNCTION visit(v)
    color[v] = GRAY
    FOR u IN graph[v]
      IF color[u] == GRAY: RETURN true
      IF color[u] == WHITE AND visit(u): RETURN true
    color[v] = BLACK
    RETURN false
  FOR v IN vertices
    IF color[v] == WHITE AND visit(v): RETURN true
  RETURN false`,['Edges P->Q,Q->R,R->Q: Q is gray when R follows its edge.','The edge back to gray Q proves a directed cycle.'],'A DAG with converging edges has no gray back-edge; test isolated vertices.','A visited-only Boolean cannot distinguish an active ancestor from a finished vertex.','O(V+E) work needs color state and a call stack.'],
[34,'Use Kahn ordering for prerequisites X->Z and Y->Z.',`FUNCTION topological(graph)
  indegree = count incoming edges for every vertex
  ready = FIFO(all vertices with indegree 0)
  result = []
  WHILE ready not empty
    v = DEQUEUE ready; APPEND v TO result
    FOR u IN graph[v]
      indegree[u] = indegree[u]-1
      IF indegree[u] == 0: ENQUEUE u
  IF size(result) != number of vertices: RETURN CYCLE
  RETURN result`,['Indegrees X=0,Y=0,Z=2; start with X,Y.','After processing X then Y, Z reaches zero and is enqueued.'],'[X,Y,Z] and [Y,X,Z] are valid; adding Z->X creates a cycle.','An unfinished result is a cycle signal, not a valid complete schedule.','O(V+E) work; a heap gives deterministic smallest-ready ordering at extra cost.'],
[35,'Keep the three smallest readings from a stream using a size-three max-heap.',`FUNCTION threeSmallest(stream)
  heap = EMPTY_MAX_HEAP
  FOR x IN stream
    IF size(heap) < 3: PUSH x
    ELSE IF x < MAXIMUM(heap)
      POP_MAX
      PUSH x
  RETURN SORT_ASCENDING(contents(heap))`,['Read 7,2,9 -> heap contains {7,2,9}.','Read 4: replace 9; read 1: replace 7; retain {1,2,4}.'],'[7,2,9,4,1] -> [1,2,4]; fewer than three inputs retain all.','A min-heap of retained smallest values exposes the wrong replacement boundary.','O(n log k) work and O(k) space; sorting all inputs is simpler for small batches.'],
[36,'Choose the maximum number of compatible half-open intervals by finishing time.',`FUNCTION choose(intervals)
  SORT intervals BY increasing end
  result = []; lastEnd = NEGATIVE_INFINITY
  FOR (start,end) IN intervals
    REQUIRE start < end
    IF start >= lastEnd
      APPEND (start,end) TO result
      lastEnd = end
  RETURN result`,['For [2,5),[0,3),[3,4), finish order is [0,3),[3,4),[2,5).','Choose the first two; reject [2,5) because 2 < 4.'],'Two chosen intervals are compatible; touching endpoints are allowed.','Earliest start or shortest duration alone lacks the exchange argument for this objective.','O(n log n) sorting dominates; weighted rewards require a different algorithm.'],
[37,'Enumerate length-two binary strings by choosing each next bit.',`FUNCTION build(prefix)
  IF length(prefix) == 2
    OUTPUT prefix
    RETURN
  FOR bit IN [0,1]
    APPEND bit TO prefix
    build(prefix)
    REMOVE last bit FROM prefix
CALL build([])`,['Choose 0 then 0 -> output 00; undo last bit, choose 1 -> 01.','Undo to empty, choose 1 -> output 10 and 11.'],'Outputs 00,01,10,11 exactly once.','Failing to undo a choice contaminates sibling branches.','Exponential output is inherent; pruning helps only when constraints exclude branches.'],
[38,'Find the minimum number of steps to reach n using moves of one or three.',`FUNCTION minSteps(n)
  REQUIRE n >= 0
  dp = array(n+1, INFINITY); dp[0] = 0
  FOR amount = 1 TO n
    FOR move IN [1,3]
      IF amount >= move
        dp[amount] = MIN(dp[amount],dp[amount-move]+1)
  RETURN dp[n]`,['dp[0..3] becomes [0,1,2,1].','dp[4]=min(dp[3]+1,dp[1]+1)=2; dp[5]=3.'],'n=0 -> 0; n=4 -> 2; n=5 -> 3.','This minimizes moves; counting all ways uses addition and different state semantics.','O(n) memory is clear; the fixed dependency range permits a small rolling buffer.'],
[39,'Count right/down paths through a two-row grid with one blocked square.',`FUNCTION paths(blocked)
  REQUIRE grid is nonempty and rectangular
  dp = zero matrix(rows,cols)
  FOR r = 0 TO rows-1
    FOR c = 0 TO cols-1
      IF blocked[r][c]: CONTINUE
      IF r == 0 AND c == 0: dp[r][c] = 1
      ELSE
        IF r > 0: dp[r][c] = dp[r][c]+dp[r-1][c]
        IF c > 0: dp[r][c] = dp[r][c]+dp[r][c-1]
  RETURN dp[lastRow][lastCol]`,['For a 2x3 grid with (0,1) blocked, first-row dp is [1,0,0].','Second row becomes [1,1,1]; there is one path to the bottom-right.'],'Blocked start or finish -> 0; unblocked 1x1 -> 1.','Blocked cells must remain zero even when a neighboring cell is reachable.','O(rows*cols) work; storing only the previous/current row reduces space.']
];
