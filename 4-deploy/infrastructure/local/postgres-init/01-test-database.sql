-- Separate database for API integration tests, so test runs never touch dev data.
-- Runs only on first initialization of the postgres-data volume.
CREATE DATABASE douala_trust_test;
