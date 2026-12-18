-- Stop psql on errors; BEGIN/COMMIT apply the schema as one transaction.
\set ON_ERROR_STOP on
BEGIN;

CREATE TABLE IF NOT EXISTS cities (
    id text PRIMARY KEY,
    name text NOT NULL, -- Matches IVI_Region in the CSV
    state text NOT NULL,
    lat double precision NOT NULL,
    lng double precision NOT NULL
);

CREATE TABLE IF NOT EXISTS occupations (
    code text PRIMARY KEY, -- ANZSCO 2-digit group, e.g. "2H"
    title text NOT NULL
);

CREATE TABLE IF NOT EXISTS demand (
    -- Foreign keys require existing cities and occupations; the composite key prevents duplicate months.
    city_id text NOT NULL REFERENCES cities (id),
    occupation_code text NOT NULL REFERENCES occupations (code),
    month date NOT NULL,
    value double precision NOT NULL,
    PRIMARY KEY (city_id, occupation_code, month)
);

INSERT INTO cities (id, name, state, lat, lng) VALUES
    ('sydney', 'Sydney', 'NSW', -33.8688, 151.2093),
    ('melbourne', 'Melbourne', 'VIC', -37.8136, 144.9631),
    ('brisbane', 'Brisbane', 'QLD', -27.4698, 153.0251),
    ('perth', 'Perth', 'WA', -31.9505, 115.8605),
    ('adelaide', 'Adelaide', 'SA', -34.9285, 138.6007),
    ('gold-coast', 'Gold Coast', 'QLD', -28.0167, 153.4000),
    ('canberra', 'Canberra & ACT', 'ACT', -35.2809, 149.1300),
    ('newcastle', 'Newcastle & Hunter', 'NSW', -32.9283, 151.7817)
-- Skip existing cities so reruns do not clear or overwrite data.
ON CONFLICT (id) DO NOTHING;

COMMIT;
