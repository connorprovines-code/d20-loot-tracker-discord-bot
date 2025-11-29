import { SlashCommandBuilder } from 'discord.js';
import { getLinkedCharacter, getCharacterInventory } from '../utils/supabase-helpers.js';
import { getChannelCampaign, createInfoEmbed, createErrorEmbed } from '../utils/discord-helpers.js';
import supabase from '../config/supabase.js';

export default {
  data: new SlashCommandBuilder()
    .setName('attune')
    .setDescription('Manage attunement to magic items (D&D 5e)')
    .addSubcommand(subcommand =>
      subcommand
        .setName('list')
        .setDescription('View your attuned items and available slots')
    )
    .addSubcommand(subcommand =>
      subcommand
        .setName('add')
        .setDescription('Attune to a magic item')
        .addStringOption(option =>
          option
            .setName('item')
            .setDescription('Item to attune to')
            .setRequired(true)
            .setAutocomplete(true)
        )
    )
    .addSubcommand(subcommand =>
      subcommand
        .setName('remove')
        .setDescription('End attunement to an item')
        .addStringOption(option =>
          option
            .setName('item')
            .setDescription('Item to un-attune from')
            .setRequired(true)
            .setAutocomplete(true)
        )
    ),

  async autocomplete(interaction) {
    const subcommand = interaction.options.getSubcommand();
    const focusedValue = interaction.options.getFocused();
    const campaignId = await getChannelCampaign(interaction);
    const discordUserId = interaction.user.id;

    if (!campaignId) {
      return await interaction.respond([]);
    }

    try {
      const character = await getLinkedCharacter(campaignId, discordUserId);
      if (!character) {
        return await interaction.respond([]);
      }

      const inventory = await getCharacterInventory(campaignId, character.name);

      let items;
      if (subcommand === 'add') {
        // Show non-attuned items only
        items = inventory.filter(item =>
          !item.notes?.toLowerCase().includes('attuned') &&
          item.name.toLowerCase().includes(focusedValue.toLowerCase())
        );
      } else if (subcommand === 'remove') {
        // Show attuned items only
        items = inventory.filter(item =>
          item.notes?.toLowerCase().includes('attuned') &&
          item.name.toLowerCase().includes(focusedValue.toLowerCase())
        );
      }

      const choices = items.map(item => ({
        name: item.name,
        value: item.id.toString()
      }));

      await interaction.respond(choices.slice(0, 25));

    } catch (error) {
      console.error('Autocomplete error:', error);
      await interaction.respond([]);
    }
  },

  async execute(interaction) {
    await interaction.deferReply({ ephemeral: true });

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
      const character = await getLinkedCharacter(campaignId, discordUserId);

      if (!character) {
        return await interaction.editReply({
          embeds: [createErrorEmbed(
            'Not Linked',
            'You\'re not linked to a character in this campaign.\n\nUse `/join <character-name>` to link your Discord account.'
          )]
        });
      }

      const subcommand = interaction.options.getSubcommand();
      const inventory = await getCharacterInventory(campaignId, character.name);

      // Count attuned items (items with "attuned" in notes)
      const attunedItems = inventory.filter(item =>
        item.notes?.toLowerCase().includes('attuned')
      );
      const attunementSlots = 3; // D&D 5e standard

      if (subcommand === 'list') {
        // Show attuned items
        const fields = [{
          name: '⚡ Attunement Slots',
          value: `${attunedItems.length}/${attunementSlots} used`,
          inline: false
        }];

        if (attunedItems.length > 0) {
          fields.push({
            name: '✨ Attuned Items',
            value: attunedItems.map(item => `• ${item.name}`).join('\n'),
            inline: false
          });
        } else {
          fields.push({
            name: '✨ Attuned Items',
            value: '_No items currently attuned_',
            inline: false
          });
        }

        const embed = createInfoEmbed(
          `${character.name}'s Attunement`,
          attunementSlots - attunedItems.length > 0
            ? `You have ${attunementSlots - attunedItems.length} slot${attunementSlots - attunedItems.length !== 1 ? 's' : ''} available`
            : '⚠️ All attunement slots are full!'
        );
        embed.fields = fields;

        await interaction.editReply({ embeds: [embed] });

      } else if (subcommand === 'add') {
        // Attune to an item
        if (attunedItems.length >= attunementSlots) {
          return await interaction.editReply({
            embeds: [createErrorEmbed(
              'No Slots Available',
              `All ${attunementSlots} attunement slots are full!\n\nUse \`/attune remove\` to free up a slot.`
            )]
          });
        }

        const itemInput = interaction.options.getString('item');
        const itemId = parseInt(itemInput);

        if (isNaN(itemId)) {
          return await interaction.editReply({
            embeds: [createErrorEmbed(
              'Invalid Item',
              'Please use the autocomplete to select an item.'
            )]
          });
        }

        const item = inventory.find(i => i.id === itemId);
        if (!item) {
          return await interaction.editReply({
            embeds: [createErrorEmbed(
              'Item Not Found',
              'This item is not in your inventory.'
            )]
          });
        }

        // Add "attuned" to notes
        const newNotes = item.notes
          ? `${item.notes}\n[Attuned]`
          : '[Attuned]';

        await supabase
          .from('items')
          .update({ notes: newNotes })
          .eq('id', itemId);

        const embed = createInfoEmbed(
          'Attuned!',
          `✅ You are now attuned to **${item.name}**\n\n⚡ Attunement: ${attunedItems.length + 1}/${attunementSlots}`
        );

        await interaction.editReply({ embeds: [embed] });

      } else if (subcommand === 'remove') {
        // Un-attune from an item
        const itemInput = interaction.options.getString('item');
        const itemId = parseInt(itemInput);

        if (isNaN(itemId)) {
          return await interaction.editReply({
            embeds: [createErrorEmbed(
              'Invalid Item',
              'Please use the autocomplete to select an item.'
            )]
          });
        }

        const item = inventory.find(i => i.id === itemId);
        if (!item) {
          return await interaction.editReply({
            embeds: [createErrorEmbed(
              'Item Not Found',
              'This item is not in your inventory.'
            )]
          });
        }

        // Remove "attuned" from notes
        const newNotes = item.notes
          ?.replace(/\[Attuned\]/gi, '')
          .trim() || null;

        await supabase
          .from('items')
          .update({ notes: newNotes })
          .eq('id', itemId);

        const embed = createInfoEmbed(
          'Un-attuned',
          `❌ You are no longer attuned to **${item.name}**\n\n⚡ Attunement: ${attunedItems.length - 1}/${attunementSlots}`
        );

        await interaction.editReply({ embeds: [embed] });
      }

    } catch (error) {
      console.error('Error in /attune command:', error);
      await interaction.editReply({
        embeds: [createErrorEmbed(
          'Error',
          error.message || 'Failed to manage attunement. Please try again.'
        )]
      });
    }
  }
};
