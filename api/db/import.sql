-- 先装入临时表并校验，再写正式表；失败时整个事务回滚。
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

-- /data 是 Compose 挂载到数据库容器内的只读目录；HEADER 跳过 CSV 标题行。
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

-- DISTINCT 去掉月度记录中重复出现的职业，只保留不同的 code/title 组合。
INSERT INTO occupations (code, title)
SELECT DISTINCT code, title
FROM raw
ON CONFLICT (code) DO NOTHING;

-- JOIN 把 CSV 城市名称转换成稳定的 city_id；冲突时跳过，不会更新已有值。
INSERT INTO demand (city_id, occupation_code, month, value)
SELECT c.id, r.code, r.month, r.value
FROM raw r
JOIN cities c ON c.name = r.region AND c.state = r.state
ON CONFLICT (city_id, occupation_code, month) DO NOTHING;

COMMIT;
