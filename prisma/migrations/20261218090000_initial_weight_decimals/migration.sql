-- Initial weight must allow decimals: microbats weigh a few grams (e.g. 5.28 g)
-- and the whole-number column silently dropped the decimals. Widening int to
-- double precision keeps every existing value exactly.
ALTER TABLE "animals" ALTER COLUMN "initial_weight_grams" SET DATA TYPE DOUBLE PRECISION;
