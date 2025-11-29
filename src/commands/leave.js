import { SlashCommandBuilder } from 'discord.js';
import { unlinkCharacter, getLinkedCharacter } from '../utils/supabase-helpers.js';
import { getChannelCampaign, createSuccessEmbed, createErrorEmbed } from '../utils/discord-helpers.js';

export default {
  data: new SlashCommandBuilder()
    .setName('leave')
    .setDescription('Unlink your Discord account from your character in this campaign'),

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

      // Check if user is linked
      const character = await getLinkedCharacter(campaignId, discordUserId);
      if (!character) {
        return await interaction.editReply({
          embeds: [createErrorEmbed(
            'Not Linked',
            'You\'re not linked to any character in this campaign.'
          )]
        });
      }

      // Unlink
      await unlinkCharacter(campaignId, discordUserId);

      await interaction.editReply({
        embeds: [createSuccessEmbed(
          'Unlinked',
          `You've been unlinked from **${character.name}**.\n\nYou can link to a different character with \`/join\``
        )]
      });

    } catch (error) {
      console.error('Error in /leave command:', error);
      await interaction.editReply({
        embeds: [createErrorEmbed(
          'Error',
          'Failed to unlink character. Please try again.'
        )]
      });
    }
  }
};
