-- ViscQ.ai — PostgreSQL Initialisation Script
-- Runs once when the container is first created.
-- Enables TimescaleDB and converts sensor_readings to a hypertable.

-- Enable TimescaleDB extension
CREATE EXTENSION IF NOT EXISTS timescaledb CASCADE;

-- The sensor_readings table is created by Prisma migrations.
-- This script converts it to a TimescaleDB hypertable after migration.
-- Called from the API setup step: docker compose exec api npm run setup

-- Note: Prisma migrate creates the tables, then the setup script runs:
--   SELECT create_hypertable('sensor_readings', 'recorded_at', if_not_exists => TRUE);
-- This is handled in src/db/seed.js via a raw Prisma query.
