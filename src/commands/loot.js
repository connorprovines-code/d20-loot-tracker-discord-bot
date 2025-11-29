import { SlashCommandBuilder } from 'discord.js';
import { addItem } from '../utils/supabase-helpers.js';
import { getChannelCampaign, createSuccessEmbed, createErrorEmbed, formatGold } from '../utils/discord-helpers.js';

export default {
  data: new SlashCommandBuilder()
    .setName('loot')
    .setDescription('Manage party loot')
    .addSubcommand(subcommand =>
      subcommand
        .setName('add')
        .setDescription('Add an item to the party loot pool')
        .addStringOption(option =>
          option
            .setName('name')
            .setDescription('Item name')
            .setRequired(true)
        )
        .addIntegerOption(option =>
          option
            .setName('value')
            .setDescription('Item value in gold pieces')
            .setRequired(false)
        )
        .addIntegerOption(option =>
          option
            .setName('quantity')
            .setDescription('Number of items (default: 1)')
            .setRequired(false)
            .setMinValue(1)
        )
        .addBooleanOption(option =>
          option
            .setName('consumable')
            .setDescription('Is this a consumable item?')
            .setRequired(false)
        )
        .addIntegerOption(option =>
          option
            .setName('charges')
            .setDescription('Number of charges (for consumables)')
            .setRequired(false)
            .setMinValue(1)
        )
        .addStringOption(option =>
          option
            .setName('notes')
            .setDescription('Additional notes about the item')
            .setRequired(false)
        )
    ),

  async execute(interaction) {
    await interaction.deferReply();

    try {
      const campaignId = await getChannelCampaign(interaction);
      if (!campaignId) {
        return await interaction.editReply({
          embeds: [createErrorEmbed(
            'No Campaign Linked',
            'This channel is not linked to a campaign. Use `/campaign set <campaign-id>` first.'
          )]
        });
      }

      const subcommand = interaction.options.getSubcommand();

      if (subcommand === 'add') {
        const name = interaction.options.getString('name');
        const value = interaction.options.getInteger('value') || 0;
        const quantity = interaction.options.getInteger('quantity') || 1;
        const consumable = interaction.options.getBoolean('consumable') || false;
        const charges = interaction.options.getInteger('charges');
        const notes = interaction.options.getString('notes');

        // Add items (one at a time if quantity > 1)
        const addedItems = [];

        for (let i = 0; i < quantity; i++) {
          const itemData = {
            name,
            value,
            consumable,
            charges,
            notes,
            is_treasure: value > 0 && !consumable,
          };

          const item = await addItem(campaignId, itemData);
          addedItems.push(item);
        }

        // Build response
        const totalValue = value * quantity;
        const description = [
          `**${quantity}x ${name}** added to party loot`,
          value > 0 ? `💰 Value: ${formatGold(totalValue)} (${formatGold(value)} each)` : '',
          consumable ? '🧪 Consumable' : '',
          charges ? `⚡ Charges: ${charges}` : '',
          notes ? `📝 ${notes}` : '',
          '',
          `🔗 [View in web app](https://your-app-url.com/campaign/${campaignId})`
        ].filter(Boolean).join('\n');

        await interaction.editReply({
          embeds: [createSuccessEmbed(
            'Loot Added!',
            description
          )]
        });
      }

    } catch (error) {
      console.error('Error in /loot command:', error);
      await interaction.editReply({
        embeds: [createErrorEmbed(
          'Error',
          error.message || 'Failed to add loot. Please try again.'
        )]
      });
    }
  }
};
