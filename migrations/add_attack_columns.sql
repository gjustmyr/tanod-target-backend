-- Migration: Add attack type columns to network_flows table
-- Run this if you prefer manual SQL migration instead of Sequelize alter

-- Add attack_type column
ALTER TABLE network_flows 
ADD COLUMN IF NOT EXISTS attack_type VARCHAR(100) NULL AFTER protocol;

-- Add label column
ALTER TABLE network_flows 
ADD COLUMN IF NOT EXISTS label VARCHAR(50) NULL AFTER attack_type;

-- Add class column
ALTER TABLE network_flows 
ADD COLUMN IF NOT EXISTS class VARCHAR(50) NULL AFTER label;

-- Verify columns were added
DESCRIBE network_flows;


