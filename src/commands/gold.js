import { SlashCommandBuilder } from 'discord.js';
import { getLinkedCharacter, updateCharacterGold } from '../utils/supabase-helpers.js';
import { getChannelCampaign, createSuccessEmbed, createErrorEmbed, formatGold } from '../utils/discord-helpers.js';

export default {
  data: new SlashCommandBuilder()
    .setName('gold')
    .setDescription('Manage your character\'s gold')
    .addSubcommand(subcommand =>
      subcommand
        .setName('add')
        .setDescription('Add gold to your character')
        .addIntegerOption(option =>
          option
            .setName('amount')
            .setDescription('Amount of gold to add')
            .setRequired(true)
            .setMinValue(1)
        )
        .addStringOption(option =>
          option
            .setName('reason')
            .setDescription('Reason for adding gold (optional)')
            .setRequired(false)
        )
    )
    .addSubcommand(subcommand =>
      subcommand
        .setName('subtract')
        .setDescription('Subtract gold from your character (e.g., buying items)')
        .addIntegerOption(option =>
          option
            .setName('amount')
            .setDescription('Amount of gold to subtract')
            .setRequired(true)
            .setMinValue(1)
        )
        .addStringOption(option =>
          option
            .setName('reason')
            .setDescription('Reason for subtracting gold (optional)')
            .setRequired(false)
        )
    )
    .addSubcommand(subcommand =>
      subcommand
        .setName('balance')
        .setDescription('Check your current gold balance')
    ),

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

      const subcommand = interaction.options.getSubcommand();

      if (subcommand === 'balance') {
        // Just show current balance
        await interaction.editReply({
          embeds: [createSuccessEmbed(
            `${character.name}'s Gold`,
            `💰 **${formatGold(character.gold)}**`
          )]
        });
      } else {
        // Add or subtract gold
        const amount = interaction.options.getInteger('amount');
        const reason = interaction.options.getString('reason');
        const isSubtract = subcommand === 'subtract';
        const delta = isSubtract ? -amount : amount;

        const updatedCharacter = await updateCharacterGold(campaignId, character.name, delta);

        const description = [
          `${isSubtract ? '➖' : '➕'} ${formatGold(amount)}`,
          reason ? `📝 ${reason}` : '',
          '',
          `💰 New balance: **${formatGold(updatedCharacter.gold)}**`
        ].filter(Boolean).join('\n');

        await interaction.editReply({
          embeds: [createSuccessEmbed(
            isSubtract ? 'Gold Spent' : 'Gold Added',
            description
          )]
        });
      }

    } catch (error) {
      console.error('Error in /gold command:', error);
      await interaction.editReply({
        embeds: [createErrorEmbed(
          'Error',
          error.message || 'Failed to update gold. Please try again.'
        )]
      });
    }
  }
};
