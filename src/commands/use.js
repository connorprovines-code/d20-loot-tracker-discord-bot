import { SlashCommandBuilder } from 'discord.js';
import { getLinkedCharacter, useConsumable, searchItems, getCharacterInventory } from '../utils/supabase-helpers.js';
import { getChannelCampaign, createSuccessEmbed, createErrorEmbed } from '../utils/discord-helpers.js';

export default {
  data: new SlashCommandBuilder()
    .setName('use')
    .setDescription('Use a consumable item (tracks charges)')
    .addStringOption(option =>
      option
        .setName('item')
        .setDescription('Consumable item to use')
        .setRequired(true)
        .setAutocomplete(true)
    )
    .addIntegerOption(option =>
      option
        .setName('charges')
        .setDescription('Number of charges to use (default: 1)')
        .setRequired(false)
        .setMinValue(1)
    ),

  async autocomplete(interaction) {
    const focusedValue = interaction.options.getFocused();
    const campaignId = await getChannelCampaign(interaction);
    const discordUserId = interaction.user.id;

    if (!campaignId || !focusedValue) {
      return await interaction.respond([]);
    }

    try {
      // Get linked character
      const character = await getLinkedCharacter(campaignId, discordUserId);
      if (!character) {
        return await interaction.respond([]);
      }

      // Get character's inventory (consumables only)
      const inventory = await getCharacterInventory(campaignId, character.name);
      const consumables = inventory.filter(item =>
        item.consumable &&
        item.name.toLowerCase().includes(focusedValue.toLowerCase())
      );

      const choices = consumables.map(item => ({
        name: `${item.name}${item.charges ? ` (${item.charges} charges)` : ''}`,
        value: item.id.toString()
      }));

      await interaction.respond(choices.slice(0, 25));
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
      const chargesUsed = interaction.options.getInteger('charges') || 1;
      const itemId = parseInt(itemInput);

      if (isNaN(itemId)) {
        return await interaction.editReply({
          embeds: [createErrorEmbed(
            'Invalid Item',
            'Please use the autocomplete to select a consumable from your inventory.'
          )]
        });
      }

      // Use the consumable
      const result = await useConsumable(campaignId, itemId, character.name, chargesUsed);

      let description;
      if (result.deleted) {
        description = [
          `✅ Used **${result.item.name}**`,
          chargesUsed > 1 ? `⚡ Used ${chargesUsed} charges` : '',
          '',
          '🗑️ Item consumed (no charges remaining)'
        ].filter(Boolean).join('\n');
      } else {
        description = [
          `✅ Used **${result.item.name}**`,
          `⚡ Used ${chargesUsed} charge${chargesUsed > 1 ? 's' : ''}`,
          '',
          `📊 Remaining: ${result.item.charges} charge${result.item.charges !== 1 ? 's' : ''}`
        ].filter(Boolean).join('\n');
      }

      await interaction.editReply({
        embeds: [createSuccessEmbed(
          'Consumable Used',
          description
        )]
      });

    } catch (error) {
      console.error('Error in /use command:', error);
      await interaction.editReply({
        embeds: [createErrorEmbed(
          'Error',
          error.message || 'Failed to use consumable. Please try again.'
        )]
      });
    }
  }
};
