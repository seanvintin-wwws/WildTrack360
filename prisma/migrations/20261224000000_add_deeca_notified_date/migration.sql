-- Day DEECA was told about a threatened animal (Condition 13). Additive and
-- optional: existing animals are left blank.
ALTER TABLE "animals" ADD COLUMN "deeca_notified_at" TIMESTAMP(3);
