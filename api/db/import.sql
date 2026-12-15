-- Validate the CSV before importing; roll back everything on failure.
\set ON_ERROR_STOP on
BEGIN;

CREATE TEMP TABLE raw (
    state text NOT NULL,
    region text NOT NULL,
    code text NOT NULL,
    title text NOT NULL,
    month date NOT NULL,
    value double precision NOT NULL
) ON COMMIT DROP;

COPY raw FROM '/data/ivi_8_cities.csv' CSV HEADER;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM raw) THEN
        RAISE EXCEPTION 'CSV contains no data';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM raw r
        LEFT JOIN cities c ON c.name = r.region AND c.state = r.state
        WHERE c.id IS NULL
    ) THEN
        RAISE EXCEPTION 'CSV contains an unknown city or mismatched state';
    END IF;

    IF EXISTS (
        SELECT code FROM raw GROUP BY code HAVING COUNT(DISTINCT title) > 1
    ) THEN
        RAISE EXCEPTION 'CSV contains conflicting titles for an occupation code';
    END IF;

    IF EXISTS (
        SELECT region, code, month
        FROM raw
        GROUP BY region, code, month
        HAVING COUNT(*) > 1
    ) THEN
        RAISE EXCEPTION 'CSV contains duplicate city/occupation/month rows';
    END IF;
END;
$$;

INSERT INTO occupations (code, title)
SELECT DISTINCT code, title
FROM raw
ON CONFLICT (code) DO NOTHING;

INSERT INTO demand (city_id, occupation_code, month, value)
SELECT c.id, r.code, r.month, r.value
FROM raw r
JOIN cities c ON c.name = r.region AND c.state = r.state
ON CONFLICT (city_id, occupation_code, month) DO NOTHING;

COMMIT;
