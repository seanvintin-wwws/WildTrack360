-- Carers who live at the shelter cannot hold their own DEECA foster carer
-- authorisation, because authorisations are tied to an address. Additive:
-- existing carers default to false.
ALTER TABLE "carers" ADD COLUMN "at_shelter_address" BOOLEAN NOT NULL DEFAULT false;
