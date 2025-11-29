/**
 * Get the active campaign ID from the Discord channel
 * Channels can have a campaign linked via topic or pinned message
 *
 * @param {Interaction} interaction - Discord interaction
 * @returns {string|null} Campaign ID or null
 */
export async function getChannelCampaign(interaction) {
  const channel = interaction.channel;

  // Check channel topic for campaign ID
  // Format: "Campaign: <campaign-id>"
  if (channel.topic) {
    const match = channel.topic.match(/Campaign:\s*([a-f0-9-]{36})/i);
    if (match) {
      return match[1];
    }
  }

  return null;
}

/**
 * Format gold amount with proper pluralization
 *
 * @param {number} amount - Gold amount
 * @returns {string} Formatted string
 */
export function formatGold(amount) {
  return `${amount.toLocaleString()}gp`;
}

/**
 * Create a success embed
 *
 * @param {string} title - Embed title
 * @param {string} description - Embed description
 * @returns {Object} Discord embed object
 */
export function createSuccessEmbed(title, description) {
  return {
    color: 0x06b6d4, // Cyan-500 (brand color)
    title: `✅ ${title}`,
    description,
    timestamp: new Date().toISOString(),
  };
}

/**
 * Create an error embed
 *
 * @param {string} title - Embed title
 * @param {string} description - Embed description
 * @returns {Object} Discord embed object
 */
export function createErrorEmbed(title, description) {
  return {
    color: 0xef4444, // Red-500
    title: `❌ ${title}`,
    description,
    timestamp: new Date().toISOString(),
  };
}

/**
 * Create an info embed
 *
 * @param {string} title - Embed title
 * @param {string} description - Embed description
 * @returns {Object} Discord embed object
 */
export function createInfoEmbed(title, description) {
  return {
    color: 0x3b82f6, // Blue-500
    title: `ℹ️ ${title}`,
    description,
    timestamp: new Date().toISOString(),
  };
}
