-- Optional left and right forearm. Additive: existing measurements keep their
-- single forearm in arm_length_mm, which is still the one the app works from.
ALTER TABLE "growth_measurements" ADD COLUMN "left_forearm_mm" DOUBLE PRECISION;
ALTER TABLE "growth_measurements" ADD COLUMN "right_forearm_mm" DOUBLE PRECISION;
