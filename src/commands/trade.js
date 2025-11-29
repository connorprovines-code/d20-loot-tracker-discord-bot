import { SlashCommandBuilder } from 'discord.js';
import { getLinkedCharacter, tradeItem, getCharacterInventory, getCampaignPlayers } from '../utils/supabase-helpers.js';
import { getChannelCampaign, createSuccessEmbed, createErrorEmbed, formatGold } from '../utils/discord-helpers.js';

export default {
  data: new SlashCommandBuilder()
    .setName('trade')
    .setDescription('Trade an item to another character')
    .addStringOption(option =>
      option
        .setName('item')
        .setDescription('Item to trade from your inventory')
        .setRequired(true)
        .setAutocomplete(true)
    )
    .addStringOption(option =>
      option
        .setName('to')
        .setDescription('Character to trade to')
        .setRequired(true)
        .setAutocomplete(true)
    ),

  async autocomplete(interaction) {
    const focusedOption = interaction.options.getFocused(true);
    const campaignId = await getChannelCampaign(interaction);

    if (!campaignId) {
      return await interaction.respond([]);
    }

    try {
      if (focusedOption.name === 'item') {
        // Autocomplete items from character's inventory
        const discordUserId = interaction.user.id;
        const character = await getLinkedCharacter(campaignId, discordUserId);

        if (!character) {
          return await interaction.respond([]);
        }

        const inventory = await getCharacterInventory(campaignId, character.name);
        const filtered = inventory.filter(item =>
          item.name.toLowerCase().includes(focusedOption.value.toLowerCase())
        );

        const choices = filtered.map(item => ({
          name: `${item.name}${item.value ? ` (${formatGold(item.value)})` : ''}`,
          value: item.id.toString()
        }));

        await interaction.respond(choices.slice(0, 25));

      } else if (focusedOption.name === 'to') {
        // Autocomplete character names
        const players = await getCampaignPlayers(campaignId);
        const discordUserId = interaction.user.id;
        const currentCharacter = await getLinkedCharacter(campaignId, discordUserId);

        // Filter out the current character
        const filtered = players.filter(p =>
          p.name !== currentCharacter?.name &&
          p.name.toLowerCase().includes(focusedOption.value.toLowerCase())
        );

        const choices = filtered.map(player => ({
          name: `${player.name}${player.discord_user_id ? ' 🟢' : ' ⚪'}`,
          value: player.name
        }));

        await interaction.respond(choices.slice(0, 25));
      }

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
      const targetCharacter = interaction.options.getString('to');
      const itemId = parseInt(itemInput);

      if (isNaN(itemId)) {
        return await interaction.editReply({
          embeds: [createErrorEmbed(
            'Invalid Item',
            'Please use the autocomplete to select an item from your inventory.'
          )]
        });
      }

      // Trade the item
      const tradedItem = await tradeItem(campaignId, itemId, character.name, targetCharacter);

      const description = [
        `**${tradedItem.name}** traded to **${targetCharacter}**`,
        tradedItem.value > 0 ? `💰 Value: ${formatGold(tradedItem.value)}` : '',
        tradedItem.consumable ? '🧪 Consumable' : '',
        tradedItem.charges ? `⚡ Charges: ${tradedItem.charges}` : '',
        '',
        `Item removed from your inventory`
      ].filter(Boolean).join('\n');

      await interaction.editReply({
        embeds: [createSuccessEmbed(
          'Trade Complete!',
          description
        )]
      });

    } catch (error) {
      console.error('Error in /trade command:', error);
      await interaction.editReply({
        embeds: [createErrorEmbed(
          'Error',
          error.message || 'Failed to trade item. Please try again.'
        )]
      });
    }
  }
};
