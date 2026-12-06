BEGIN;

CREATE SCHEMA IF NOT EXISTS lunar;
SET LOCAL search_path TO lunar, pg_catalog;

CREATE TABLE IF NOT EXISTS missions (
    id INT PRIMARY KEY,
    name VARCHAR(100) NOT NULL
);

CREATE TABLE IF NOT EXISTS sites (
    mission_id INT NOT NULL,
    code CHAR(1) NOT NULL,
    name VARCHAR(50) NOT NULL,
    area VARCHAR(100) NOT NULL,
    crater INT NOT NULL CHECK (crater BETWEEN 0 AND 100),
    slope INT NOT NULL CHECK (slope BETWEEN 0 AND 100),
    sunlight INT NOT NULL CHECK (sunlight BETWEEN 0 AND 100),
    roughness INT NOT NULL CHECK (roughness BETWEEN 0 AND 100),
    x INT NOT NULL CHECK (x BETWEEN 0 AND 100),
    y INT NOT NULL CHECK (y BETWEEN 0 AND 100),
    PRIMARY KEY (mission_id, code),
    FOREIGN KEY (mission_id) REFERENCES missions(id)
);

CREATE TABLE IF NOT EXISTS analysis_runs (
    id CHAR(36) PRIMARY KEY,
    mission_id INT NOT NULL,
    idempotency_key CHAR(36) NOT NULL UNIQUE,
    profile VARCHAR(20) NOT NULL,
    model_version INT NOT NULL,
    created_at VARCHAR(40) NOT NULL,
    snapshot JSONB NOT NULL,
    FOREIGN KEY (mission_id) REFERENCES missions(id)
);

CREATE TABLE IF NOT EXISTS planner_runs (
    id CHAR(36) PRIMARY KEY,
    request_key CHAR(36) NOT NULL UNIQUE,
    snapshot JSONB NOT NULL
);

INSERT INTO missions (id, name)
VALUES (1, 'Chandrayaan Simulation')
ON CONFLICT (id) DO NOTHING;

INSERT INTO sites (mission_id, code, name, area, crater, slope, sunlight, roughness, x, y)
VALUES
    (1, 'A', 'Site A', 'Polar ridge', 8, 10, 90, 7, 43, 29),
    (1, 'B', 'Site B', 'Crater rim', 75, 45, 95, 40, 64, 55),
    (1, 'C', 'Site C', 'Basin floor', 25, 15, 68, 28, 38, 65),
    (1, 'D', 'Site D', 'Sunlit plateau', 20, 20, 100, 20, 58, 34)
ON CONFLICT (mission_id, code) DO NOTHING;

ALTER TABLE missions ENABLE ROW LEVEL SECURITY;
ALTER TABLE sites ENABLE ROW LEVEL SECURITY;
ALTER TABLE analysis_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE planner_runs ENABLE ROW LEVEL SECURITY;

COMMIT;
