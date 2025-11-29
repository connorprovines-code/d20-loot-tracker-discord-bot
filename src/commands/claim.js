import { SlashCommandBuilder } from 'discord.js';
import { getLinkedCharacter, claimItem, searchItems } from '../utils/supabase-helpers.js';
import { getChannelCampaign, createSuccessEmbed, createErrorEmbed, formatGold } from '../utils/discord-helpers.js';

export default {
  data: new SlashCommandBuilder()
    .setName('claim')
    .setDescription('Claim an item from the party loot pool')
    .addStringOption(option =>
      option
        .setName('item')
        .setDescription('Item name or ID to claim')
        .setRequired(true)
        .setAutocomplete(true)
    ),

  async autocomplete(interaction) {
    const focusedValue = interaction.options.getFocused();
    const campaignId = await getChannelCampaign(interaction);

    if (!campaignId || !focusedValue) {
      return await interaction.respond([]);
    }

    try {
      // Search for items in party loot pool
      const items = await searchItems(campaignId, focusedValue, true);

      const choices = items.map(item => ({
        name: `${item.name}${item.value ? ` (${formatGold(item.value)})` : ''}${item.charges ? ` [${item.charges} charges]` : ''}`,
        value: item.id.toString()
      }));

      await interaction.respond(choices.slice(0, 25)); // Discord limit
    } catch (error) {
      console.error('Autocomplete error:', error);
      await interaction.respond([]);
    }
  },

  async execute(interaction) {
    await interaction.deferReply();

    try {
      const campaignId = await getChannelCampaign(interaction);
      if (!campaignId) {
        return await interaction.editReply({
          embeds: [createErrorEmbed(
            'No Campaign Linked',
            'This channel is not linked to a campaign.'
          )]
        });
      }

      const discordUserId = interaction.user.id;

      // Get linked character
      const character = await getLinkedCharacter(campaignId, discordUserId);
      if (!character) {
        return await interaction.editReply({
          embeds: [createErrorEmbed(
            'Not Linked',
            'You\'re not linked to a character in this campaign.\n\nUse `/join <character-name>` to link your Discord account.'
          )]
        });
      }

      const itemInput = interaction.options.getString('item');
      const itemId = parseInt(itemInput);

      if (isNaN(itemId)) {
        return await interaction.editReply({
          embeds: [createErrorEmbed(
            'Invalid Item',
            'Please use the autocomplete to select an item from the party loot pool.'
          )]
        });
      }

      // Claim the item
      const claimedItem = await claimItem(campaignId, itemId, character.name);

      const description = [
        `**${claimedItem.name}** claimed!`,
        claimedItem.value > 0 ? `💰 Value: ${formatGold(claimedItem.value)}` : '',
        claimedItem.consumable ? '🧪 Consumable' : '',
        claimedItem.charges ? `⚡ Charges: ${claimedItem.charges}` : '',
        claimedItem.notes ? `📝 ${claimedItem.notes}` : '',
        '',
        `Added to ${character.name}'s inventory\nUse \`/inventory\` to view all your items`
      ].filter(Boolean).join('\n');

      await interaction.editReply({
        embeds: [createSuccessEmbed(
          'Item Claimed!',
          description
        )]
      });

    } catch (error) {
      console.error('Error in /claim command:', error);
      await interaction.editReply({
        embeds: [createErrorEmbed(
          'Error',
          error.message || 'Failed to claim item. Please try again.'
        )]
      });
    }
  }
};
