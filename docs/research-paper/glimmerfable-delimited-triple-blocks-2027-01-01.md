# Delimited triple blocks — 1 January 2027

## Qualified parent

Merged [#343](https://github.com/kieransimkin/ByteFables/pull/343), main 89d982ff6525b4745abed92163bc5386f32bf23d. All four jobs in [PR run 53142626041](https://github.com/kieransimkin/ByteFables/actions/runs/53142626041) passed. Inspected 8/16/24/32-bit jobs 164563603132, 164563602799, 164563602987 and 164563603031. All 32 configurations reported canonical-and-words-only-passed and an all-length unambiguous product proof. Across the 64+64 primary matched fixtures per arm this is 4,096 successful primary cases (plus boundaries and larger canonical smoke tests). Broad period four retained 22/23, 23/24, 24/25 and 24/25 words respectively. All ten documented roles and eight settings observed at both primary sizes in each inspected broad arm. At eight bits and 32 bytes, 418 of 640 tail pairs had a grounding token, 192 required. General Tests and main rerun were not confirmed complete at initial inspection. Artifact bytes not independently downloaded.

## Restore a little structural variety

Keep opening parity and the period-four anchored/free/free/free pair schedule. Treat its three consecutive free pair slots as a six-word block. At the first free slot only, allow either three pairs or two triples. Reserve a disjoint set of first tokens for the triple alternative; prohibit termination between the two triples. Ordinary pair branches may still terminate after any pair. Triple blocks return to the next required anchor phase. No extra token or punctuation is needed. Total tail length stays even, so opening parity is fixed. At each eligible block start its first token determines the branch; thereafter clause lengths are fixed. This gives a direct uniqueness argument independent of the checksum, with an independent all-length synchronized-product proof required for qualification [154]. Fixed block boundaries and prefix distinctions are established coding principles [155,156]; this is a stateful application.

Use only accepted paths of the existing unrestricted frozen graph. Count each root token's exact pair and triple suffix masses. Greedily select roots by descending triple gain per sacrificed pair, prioritizing zero pair cost, then lexical tie break. Compare budgets 0.25% and 1% of the full pair radix. These budgets constrain the removed pair *language mass*, not human quality. No optimality claim for the greedy policy. The second triple uses the entire existing triple language. No triple can start at any other phase.

## Capacity

Let A be anchored pair mass, F unrestricted pair mass, P retained pair mass at the split, T first-triple mass and U full triple mass. With suffix functions D0..D3, all D_i(0)=1, negative indices zero:
D0(w)=A D1(w-2);
D1(w)=P D2(w-2)+TU D0(w-6);
D2(w)=F D3(w-2);
D3(w)=F D0(w-2).
Per scene, O2 D0(W-2)+O3 D0(W-3). The independent recurrence is checked against the compiled story resource. Complete free-block alternative masses are PF² versus TU. Even if T=U, the historical F=50,935,274 and U=513,866,552 imply TU/(PF²+TU) is at most about 0.000203% with a 1% pair-loss budget. The experiment is therefore a proof-of-construction and a way to measure how limited the added variety is, **not** a proposal that triple blocks will often appear in actual encoded stories. Nonuniform payload occupation may further change frequency.

The qualified broad period-four 22-word language has 2,304 × 25,052,117³ × 50,935,274⁷ alternatives, about 1.087 times the required 2^264. There are at most three root-reserved starts in a 22-word string. Even ignoring triple additions, the 1% pair-loss budget leaves at least 1.087 × 0.99³ ≈ 1.055 times the target. Therefore 22-word capacity remains sufficient under the stated measured radices. Exact schedules and actual emission frequencies must be qualified.

## Qualification

Two lexical policies × two root budgets × four checksums = 16 candidates. Require all-length segmentation proof, independent exact counts, construction certificates, canonical recovery across supported sizes, and words-only recovery for matched primary fixtures. Report actual triple-block incidence separately from language mass, selected roots, removed pair and added triple counts, coverage and anchor incidence. Tests use a bounded fixture to force both block alternatives and reject incomplete or misplaced triple blocks, plus a recurrence oracle and root mass checks. New hosted qualification and figure rendering pending. No production/default change, human recall, semantic quality or typo-correction claim.

## Dated source register

2027-01-01. Internal: #343 run and job logs above; #342 synchronized-product proof; #339 finite-action opening construction; frozen input artifacts 51981473040 and 53127815784; existing counted grammar and word-only recovery modules. External query: “fixed length block code concatenation unique decodability prefix code information theory codeword boundaries Stanford MIT”. MIT OpenCourseWare, 6.450 Principles of Digital Communications I (Fall 2006), section 2.3 Variable-Length Codes for Discrete Sources, https://ocw.mit.edu/courses/6-450-principles-of-digital-communications-i-fall-2006/ ([156], indexed course-text excerpt). Supports the distinction between unique decodability and initial synchronization. Stanford ENGR 76 and MIT 6.441 lecture-note search excerpts corroborate fixed length and prefix-code background; Michigan and other course notes, Springer chapter and secondary summaries were scoping leads. No full PDF analyzed or novelty claim. Existing [154,155] retained.
