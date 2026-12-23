-- Removes read policies that the live project has but no migration ever created.
-- They were added outside the migrations and opened more than the app and the sensors need:
-- - On humidity_measurements, anyone with the public anon key, and every signed-in user, could
--   read every reading of every account. Signed-in users also received every account's new
--   readings through Realtime.
-- - On devices and humidity_sensors_config, every signed-in user could read every row.
--
-- What stays:
-- - Sensors keep reading their device and settings rows through "anon can read devices" and
--   "anon can read humidity_sensors_config", and keep sending readings through the anon insert policies.
-- - Signed-in users keep reading their own rows through the policies the earlier migrations create.
-- - The admin pages keep their access. They read through the admin read policies and through
--   SECURITY DEFINER functions, which row-level security does not limit.
--
-- "IF EXISTS" makes each drop do nothing on a database built from the migrations, which never had these policies.

DROP POLICY IF EXISTS "Allow anon read" ON public.humidity_measurements;

DROP POLICY IF EXISTS "Allow anon read" ON public.devices;
-- This one repeated "anon can read devices".
DROP POLICY IF EXISTS "public can read devices" ON public.devices;

DROP POLICY IF EXISTS "Allow anon read" ON public.humidity_sensors_config;
-- This one repeated "anon can read humidity_sensors_config".
DROP POLICY IF EXISTS "public can read humidity_sensors_config" ON public.humidity_sensors_config;

-- Turns on row-level security for the species catalogue, as the live project already has it.
-- Without it, a database built from the migrations let anyone with the anon key change the catalogue.
-- Signed-in users keep reading it through "authenticated users can read plant_species".
-- The plant-species functions write it with the service role, which row-level security does not limit.
ALTER TABLE public.plant_species ENABLE ROW LEVEL SECURITY;
