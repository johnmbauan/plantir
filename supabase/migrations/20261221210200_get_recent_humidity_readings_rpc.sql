-- Returns the recent moisture readings of all the caller's plants in one round trip.
-- The dashboard uses them to estimate how many days are left before a plant needs water.
--
-- - The result is one JSON object: { "<plant id>": [{ "value": 41, "createdAt": "..." }, ...] }, oldest first.
--   A single JSON value is not cut off by the API's limit of 1000 rows.
-- - Only the last reading of each hour is kept, so a sensor that reports every minute stays small.
-- - Like the dashboard, it uses the plant's first sensor.

CREATE OR REPLACE FUNCTION public.get_recent_humidity_readings(p_days integer DEFAULT 14)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_since timestamptz := now() - make_interval(days => LEAST(GREATEST(p_days, 1), 30));
  v_result jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT COALESCE(jsonb_object_agg(plant_readings.plant_id, plant_readings.readings), '{}'::jsonb)
  INTO v_result
  FROM (
    SELECT
      hourly.plant_id,
      jsonb_agg(
        jsonb_build_object('value', hourly.value, 'createdAt', hourly.measured_at)
        ORDER BY hourly.measured_at
      ) AS readings
    FROM (
      SELECT DISTINCT ON (p.id, date_trunc('hour', h."createdAt"))
        p.id AS plant_id,
        h."humidityPercentage" AS value,
        h."createdAt" AS measured_at
      FROM public.plants p
      CROSS JOIN LATERAL (
        SELECT d.id
        FROM public.devices d
        WHERE d."plantId" = p.id
          AND d.user_id = v_uid
          AND EXISTS (
            SELECT 1
            FROM public.humidity_sensors_config hsc
            WHERE hsc."deviceId" = d.id
          )
        ORDER BY d.id
        LIMIT 1
      ) sensor
      JOIN public.humidity_measurements h
        ON h."deviceId" = sensor.id
        AND h."createdAt" >= v_since
      WHERE p.user_id = v_uid
      ORDER BY p.id, date_trunc('hour', h."createdAt"), h."createdAt" DESC
    ) hourly
    GROUP BY hourly.plant_id
  ) plant_readings;

  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.get_recent_humidity_readings(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_recent_humidity_readings(integer) TO authenticated;
