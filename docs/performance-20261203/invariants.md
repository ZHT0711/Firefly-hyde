# Invariant audit and counterexamples

Scope: URL construction, font selection/path conversion, locale resolution, post ordering and search fragment loading. This is **not an exhaustive inventory of the entire application**. Property tests explore finite generated cases; the arguments below are explicit mathematical proof sketches, **not machine-checked formal verification**. No Lean/Coq/SMT certificate is claimed. External libraries, network servers, HTML plugins and Swup internals are outside these arguments.

## Contracts and evidence

| Contract | Domain / assumptions | Evidence |
|---|---|---|
| URL prefixing is idempotent | Valid Astro base path without query/hash; arbitrary destination string | URL-1; duplicate-base counterexample against baseline |
| Query/hash and external destinations preserve bytes | String concatenation, not decoding/sanitization | URL-2/3/4; query `https://a.test/x//y` was previously corrupted |
| Disabled fonts contribute no selected resources | Font config `enable === false` | FONT-1; resource selection only, not a claim to disable all browser system fonts |
| Font selection is a set union | Enabled config; system is excluded from selected family list | FONT-2 |
| Public font paths stay lexically inside public | Allowed segments; no symbolic-link assumption | FONT-3/4; `./public/../outside.woff2` was accepted before |
| Locale lookup never reads inherited properties | Map-based lookup; enum keys and current fallback dictionaries | I18N-1/2/3; `constructor` selected a function in the old object map |
| Post comparison is a total preorder | Finite Date values, immutable metadata during comparison | SORT-1/2; old same-date comparison returned 1 for `compare(a,a)` |
| New input/unmount invalidates older search state | Single component gate; every asynchronous commit checks current token | SEARCH-1; browser slow/fast/clear regression |
| Page fragment concurrency is bounded per call | Positive integer concurrency, successfully resolving loaders | SEARCH-2; worker argument below |
| Pagination retains every result in input order | Stable loader list; successful loads; page size a positive safe integer | SEARCH-2/3/4; generated browser counts exhaust the list |
| Initialization is single-flight and network-failure retryable | Same module instance; network failure followed by recovery | Real browser Pagefind GET count and aborted-first-GET/retry test |

## Explicit formulations and proof sketches

### Prefix idempotence

Let `N(p)` remove redundant path slashes and ensure a leading slash. Let `B` be the normalized base without its terminal slash. Let `S` be the untouched suffix beginning at the first `?` or `#`. Define `P(p)` as `N(p)` if `B` is empty, equals `N(p)`, or prefixes `N(p)` at a segment boundary; otherwise `P(p)=B+N(p)`. For external schemes, define `F(x)=x`; for local strings define `F(p+S)=P(p)+S`.

After one application, `P(p)` is normalized and already has the required prefix, so `N(P(p))=P(p)` and the prefix branch does not add `B`. Therefore `F(F(x))=F(x)`. The suffix is copied, never normalized. This says nothing about URL authorization: `javascript:alert(1)` is preserved intentionally, so the stronger statement “this helper sanitizes every destination” has a counterexample.

### Search token freshness

For each invalidation `i`, let `s_i = Symbol("search-request")`, and assign `current=s_i`. ECMAScript fresh-symbol identity entails `i != j => s_i != s_j`. The commit predicate is exactly `request === current`. After invalidation `j`, every earlier `s_i` fails that predicate. This does not depend on a finite numeric counter.

The first optimization candidate used a Number counter. At `2**53`, two increments produce the same Number: a concrete freshness counterexample. Production now uses Symbol tokens. Browser tests also cover a delayed response after newer input and after clearing whitespace. They are not a proof of every DOM lifecycle or external dependency.

### Worker bound and completeness

For a selected page of length `m`, the loader creates `k=min(C,m)` workers. Each worker has at most one unresolved `data()` invocation because it awaits before looping. Hence outstanding requests in that invocation are at most `k <= C`. The synchronous `next++` operation happens before any await in the single JavaScript execution thread, so each index in `[0,m)` is assigned exactly once. Results are stored at that assigned index, independent of completion order.

For positive page size `P`, the successful slices at offsets `0,P,2P,...` are disjoint and their union is `[0,N)`, proving complete pagination over a stable input list. A rejected loader rejects its page; already-started peers are not cancelled.

**Counterexample to the stronger global bound:** two simultaneous pages with `C=4` can create eight outstanding requests. The executable counterexample test observes exactly eight pending callbacks. This implementation provides a per-page bound, not a global request scheduler or transport cancellation.

### Additional failure/cancellation contracts (quality-repair follow-up)

The later repair adds an optional AbortSignal and a monotone `stopped` flag to each page invocation. Every worker checks this flag before assigning another index; the flag is set when a worker observes a failure or when the abort event runs. Therefore no further index is assigned after that observation in the single JavaScript thread. Work assigned before the failure was observed may still finish. Aborting a worker race never lets that worker start a replacement request in the same invocation.

A shared abort promise lets the batch reject without waiting for non-cancellable data promises. Its event listener is removed in finally on success, failure and cancellation. Deterministic tests cover those three cleanup paths, synchronous cancellation/rejection and pre-aborted/empty inputs. The component invalidates its token before aborting, so late catch/finally paths cannot update a newer request; real Swup navigation is tested with a same-document sentinel. Failed pages are atomic: neither results nor offset is committed, and retry preserves earlier successful pages. See [quality-repairs.md](./quality-repairs.md) for red/green evidence.

These remain proof sketches and executable regressions, not a machine-checked proof. Underlying Pagefind transport cannot be aborted, and separate invocations can still overlap; the global-concurrency counterexample remains valid.

### Comparator preorder

Define `K(a)=(-Boolean(a.pinned), -a.published.getTime())`. On valid finite Date values, the comparator returns the sign of lexicographic comparison of these keys. Equality of keys yields 0, sign reversal follows from reversing lexicographic operands, and transitivity follows from lexicographic order on the two numeric coordinates. This is a **total preorder on posts**, not a total order on IDs: two distinct posts can have identical keys. Stable Array.sort preserves their input order.

Adding an ID tie-breaker changed archive content hashes during this audit. The 45-page regression gate caught it; the tie-breaker was removed. Stable equal-date ordering is part of the preserved display contract. Invalid Date values are rejected explicitly.

## Counterexample suite

`tests/counterexamples.test.ts` contains seven executable witnesses: duplicate base prefixes, corrupted query slashes, public-path traversal, inherited locale names, comparator reflexivity, Number-generation collisions and the false global-concurrency assertion. The first five are minimal models of baseline behavior at `e197b677`; the numeric gate applies to an intermediate optimization candidate, and global concurrency is an intentionally rejected stronger contract of the current loader. Models are labeled as models rather than claiming byte-identical snapshots of historical source.

## Remaining proof and audit gaps

- No exhaustive implicit-invariant extraction across all 290+ source modules.
- No machine-checked proof certificates, filesystem realpath/symlink confinement proof, cryptographic proof, deployment/platform proof, or verification of external libraries. Lexical path containment is not real filesystem confinement: a symlink under public can target a file outside it.
- `@html` rendering, encrypted-article authentication, all plugin combinations, synchronization/worker lifecycles and every optional feature configuration need separate threat models and tests.
- Snapshot hashes verify rendered SSR text, anchor destinations and image labels for 45 generated pages, not every interaction or optional configuration.
- Historical defect coverage is recorded honestly in `bug-registry.json`: identified commits are not automatically counted as covered defects.
