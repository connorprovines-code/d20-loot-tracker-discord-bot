import { SlashCommandBuilder } from 'discord.js';
import { linkCharacter, getLinkedCharacter } from '../utils/supabase-helpers.js';
import { getChannelCampaign, createSuccessEmbed, createErrorEmbed } from '../utils/discord-helpers.js';

export default {
  data: new SlashCommandBuilder()
    .setName('join')
    .setDescription('Link your Discord account to a character in this campaign')
    .addStringOption(option =>
      option
        .setName('character')
        .setDescription('Your character name (must already exist in the web app)')
        .setRequired(true)
    ),

  async execute(interaction) {
    await interaction.deferReply({ ephemeral: true });

    try {
      // Get campaign ID from channel
      const campaignId = await getChannelCampaign(interaction);
      if (!campaignId) {
        return await interaction.editReply({
          embeds: [createErrorEmbed(
            'No Campaign Linked',
            'This channel is not linked to a campaign. Use `/campaign set <campaign-id>` first.'
          )]
        });
      }

      const characterName = interaction.options.getString('character');
      const discordUserId = interaction.user.id;

      // Check if user is already linked in this campaign
      const existing = await getLinkedCharacter(campaignId, discordUserId);
      if (existing) {
        return await interaction.editReply({
          embeds: [createErrorEmbed(
            'Already Linked',
            `You're already linked to **${existing.name}** in this campaign.\nUse \`/leave\` first if you want to switch characters.`
          )]
        });
      }

      // Link the character
      const linkedCharacter = await linkCharacter(campaignId, characterName, discordUserId);

      await interaction.editReply({
        embeds: [createSuccessEmbed(
          'Character Linked!',
          `You're now linked to **${linkedCharacter.name}**\n` +
          `💰 Gold: ${linkedCharacter.gold}gp\n\n` +
          `Use \`/inventory\` to view your items\n` +
          `Use \`/gold\` to check your gold`
        )]
      });

    } catch (error) {
      console.error('Error in /join command:', error);
      await interaction.editReply({
        embeds: [createErrorEmbed(
          'Error',
          error.message || 'Failed to link character. Please try again.'
        )]
      });
    }
  }
};
