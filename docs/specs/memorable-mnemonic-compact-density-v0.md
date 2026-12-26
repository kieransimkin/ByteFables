# Compact density and mixed-width research

Freeze the selected 24-word Compact genome and compare with two new constructions derived from the previously measured wide fusion corpus profile (run 51928233179): fixed two-word distinct pairs, and mixed two/three-word distinct clauses. Both retain 32-bit checksums. The latter requires canonical punctuation and is not a replacement for words-only transcription.

The upper bound on punctuated sequences through 23 words, even allowing repeated clauses and all existing lengths 2–6, is approximately 277.58549 bits with 24,028,583 pairs. Holding all longer counts fixed requires at least 49,437,633 pairs to reach 288 bits. This is necessary but not sufficient for an unambiguous distinct or words-only codec. The audit uses exact BigInt recurrence and binary search. The arithmetic prediction for new candidate schedules is [{"size":32,"pairs":24,"mixed":24},{"size":33,"pairs":26,"mixed":25},{"size":256,"pairs":170,"mixed":170},{"size":264,"pairs":176,"mixed":176}]. These predictions are not qualified codec measurements.

Use frozen prior and source artifacts, exact reference inclusion, construction certification, 48 fresh held-out inputs per width, distinct-clause checks, and words-only recovery for fixed pairs. Publish genomes, archives and provenance. No claim of improved phonetics or human memory; no automatic promotion. CI pending.
