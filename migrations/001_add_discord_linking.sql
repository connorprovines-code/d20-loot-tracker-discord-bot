-- Migration: Add Discord user linking to players table
-- Date: 2025-01-15
-- Description: Allows Discord users to link their account to a character in a campaign

-- Add discord_user_id column to players table
ALTER TABLE players
ADD COLUMN IF NOT EXISTS discord_user_id VARCHAR(255);

-- Add unique constraint: one Discord user can only link to one character per campaign
-- (But they can link to different characters in different campaigns)
CREATE UNIQUE INDEX IF NOT EXISTS idx_players_discord_per_campaign
ON players(campaign_id, discord_user_id)
WHERE discord_user_id IS NOT NULL;

-- Add index for faster Discord user lookups
CREATE INDEX IF NOT EXISTS idx_players_discord_user_id
ON players(discord_user_id)
WHERE discord_user_id IS NOT NULL;

-- Add comment for documentation
COMMENT ON COLUMN players.discord_user_id IS 'Discord user ID (snowflake) linked to this character. Allows Discord bot users to claim characters and manage inventory via Discord commands.';

-- Example queries for Discord bot:
-- Find character linked to Discord user in a campaign:
--   SELECT * FROM players WHERE campaign_id = $1 AND discord_user_id = $2;
--
-- Link Discord user to character:
--   UPDATE players SET discord_user_id = $1 WHERE campaign_id = $2 AND name = $3;
--
-- Unlink Discord user:
--   UPDATE players SET discord_user_id = NULL WHERE campaign_id = $1 AND discord_user_id = $2;
--
-- Get all characters for a Discord user (across all campaigns):
--   SELECT p.*, c.name as campaign_name
--   FROM players p
--   JOIN campaigns c ON p.campaign_id = c.id
--   WHERE p.discord_user_id = $1;
