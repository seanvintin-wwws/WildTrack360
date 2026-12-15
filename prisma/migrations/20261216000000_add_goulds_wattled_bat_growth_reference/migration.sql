-- Add the Gould's Wattled Bat growth reference curve (additive; no existing rows change).
--
-- Source: Victorian Wildlife Rehabilitation Guidelines Part B Ch.7 Microbats,
-- Table 7.9, DEECA 2023. Wombaroo's 2026 chart prints the same figures. One
-- table is published for both sexes, so male and female rows are identical.

INSERT INTO species_growth_references (
  id, species_name, sex, age_days, weight_grams, arm_length_mm, reference
) VALUES
  (gen_random_uuid(), 'Gould''s Wattled Bat', 'Female', 1, 3.0, 21.0, 'DEECA Victorian Wildlife Rehabilitation Guidelines Part B Ch.7 Table 7.9 (2023)'),
  (gen_random_uuid(), 'Gould''s Wattled Bat', 'Female', 3, 3.5, 24.0, 'DEECA Victorian Wildlife Rehabilitation Guidelines Part B Ch.7 Table 7.9 (2023)'),
  (gen_random_uuid(), 'Gould''s Wattled Bat', 'Female', 5, 4.0, 26.0, 'DEECA Victorian Wildlife Rehabilitation Guidelines Part B Ch.7 Table 7.9 (2023)'),
  (gen_random_uuid(), 'Gould''s Wattled Bat', 'Female', 7, 4.5, 28.0, 'DEECA Victorian Wildlife Rehabilitation Guidelines Part B Ch.7 Table 7.9 (2023)'),
  (gen_random_uuid(), 'Gould''s Wattled Bat', 'Female', 9, 5.2, 29.5, 'DEECA Victorian Wildlife Rehabilitation Guidelines Part B Ch.7 Table 7.9 (2023)'),
  (gen_random_uuid(), 'Gould''s Wattled Bat', 'Female', 11, 5.9, 31.0, 'DEECA Victorian Wildlife Rehabilitation Guidelines Part B Ch.7 Table 7.9 (2023)'),
  (gen_random_uuid(), 'Gould''s Wattled Bat', 'Female', 14, 7.0, 33.0, 'DEECA Victorian Wildlife Rehabilitation Guidelines Part B Ch.7 Table 7.9 (2023)'),
  (gen_random_uuid(), 'Gould''s Wattled Bat', 'Female', 17, 8.5, 35.0, 'DEECA Victorian Wildlife Rehabilitation Guidelines Part B Ch.7 Table 7.9 (2023)'),
  (gen_random_uuid(), 'Gould''s Wattled Bat', 'Female', 20, 10.0, 37.0, 'DEECA Victorian Wildlife Rehabilitation Guidelines Part B Ch.7 Table 7.9 (2023)'),
  (gen_random_uuid(), 'Gould''s Wattled Bat', 'Female', 24, 11.7, 39.5, 'DEECA Victorian Wildlife Rehabilitation Guidelines Part B Ch.7 Table 7.9 (2023)'),
  (gen_random_uuid(), 'Gould''s Wattled Bat', 'Female', 28, 13.1, 41.5, 'DEECA Victorian Wildlife Rehabilitation Guidelines Part B Ch.7 Table 7.9 (2023)'),
  (gen_random_uuid(), 'Gould''s Wattled Bat', 'Female', 32, 14.1, 43.5, 'DEECA Victorian Wildlife Rehabilitation Guidelines Part B Ch.7 Table 7.9 (2023)'),
  (gen_random_uuid(), 'Gould''s Wattled Bat', 'Female', 36, 14.5, 45.5, 'DEECA Victorian Wildlife Rehabilitation Guidelines Part B Ch.7 Table 7.9 (2023)'),
  (gen_random_uuid(), 'Gould''s Wattled Bat', 'Female', 42, 15.0, 47.0, 'DEECA Victorian Wildlife Rehabilitation Guidelines Part B Ch.7 Table 7.9 (2023)'),
  (gen_random_uuid(), 'Gould''s Wattled Bat', 'Male', 1, 3.0, 21.0, 'DEECA Victorian Wildlife Rehabilitation Guidelines Part B Ch.7 Table 7.9 (2023)'),
  (gen_random_uuid(), 'Gould''s Wattled Bat', 'Male', 3, 3.5, 24.0, 'DEECA Victorian Wildlife Rehabilitation Guidelines Part B Ch.7 Table 7.9 (2023)'),
  (gen_random_uuid(), 'Gould''s Wattled Bat', 'Male', 5, 4.0, 26.0, 'DEECA Victorian Wildlife Rehabilitation Guidelines Part B Ch.7 Table 7.9 (2023)'),
  (gen_random_uuid(), 'Gould''s Wattled Bat', 'Male', 7, 4.5, 28.0, 'DEECA Victorian Wildlife Rehabilitation Guidelines Part B Ch.7 Table 7.9 (2023)'),
  (gen_random_uuid(), 'Gould''s Wattled Bat', 'Male', 9, 5.2, 29.5, 'DEECA Victorian Wildlife Rehabilitation Guidelines Part B Ch.7 Table 7.9 (2023)'),
  (gen_random_uuid(), 'Gould''s Wattled Bat', 'Male', 11, 5.9, 31.0, 'DEECA Victorian Wildlife Rehabilitation Guidelines Part B Ch.7 Table 7.9 (2023)'),
  (gen_random_uuid(), 'Gould''s Wattled Bat', 'Male', 14, 7.0, 33.0, 'DEECA Victorian Wildlife Rehabilitation Guidelines Part B Ch.7 Table 7.9 (2023)'),
  (gen_random_uuid(), 'Gould''s Wattled Bat', 'Male', 17, 8.5, 35.0, 'DEECA Victorian Wildlife Rehabilitation Guidelines Part B Ch.7 Table 7.9 (2023)'),
  (gen_random_uuid(), 'Gould''s Wattled Bat', 'Male', 20, 10.0, 37.0, 'DEECA Victorian Wildlife Rehabilitation Guidelines Part B Ch.7 Table 7.9 (2023)'),
  (gen_random_uuid(), 'Gould''s Wattled Bat', 'Male', 24, 11.7, 39.5, 'DEECA Victorian Wildlife Rehabilitation Guidelines Part B Ch.7 Table 7.9 (2023)'),
  (gen_random_uuid(), 'Gould''s Wattled Bat', 'Male', 28, 13.1, 41.5, 'DEECA Victorian Wildlife Rehabilitation Guidelines Part B Ch.7 Table 7.9 (2023)'),
  (gen_random_uuid(), 'Gould''s Wattled Bat', 'Male', 32, 14.1, 43.5, 'DEECA Victorian Wildlife Rehabilitation Guidelines Part B Ch.7 Table 7.9 (2023)'),
  (gen_random_uuid(), 'Gould''s Wattled Bat', 'Male', 36, 14.5, 45.5, 'DEECA Victorian Wildlife Rehabilitation Guidelines Part B Ch.7 Table 7.9 (2023)'),
  (gen_random_uuid(), 'Gould''s Wattled Bat', 'Male', 42, 15.0, 47.0, 'DEECA Victorian Wildlife Rehabilitation Guidelines Part B Ch.7 Table 7.9 (2023)')
ON CONFLICT (species_name, sex, age_days) DO NOTHING;
