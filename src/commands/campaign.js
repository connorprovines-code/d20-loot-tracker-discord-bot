import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import { createSuccessEmbed, createErrorEmbed } from '../utils/discord-helpers.js';

export default {
  data: new SlashCommandBuilder()
    .setName('campaign')
    .setDescription('Link this Discord channel to a campaign')
    .addSubcommand(subcommand =>
      subcommand
        .setName('set')
        .setDescription('Set the campaign ID for this channel')
        .addStringOption(option =>
          option
            .setName('campaign-id')
            .setDescription('The campaign UUID from the web app')
            .setRequired(true)
        )
    )
    .addSubcommand(subcommand =>
      subcommand
        .setName('unset')
        .setDescription('Remove the campaign link from this channel')
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),

  async execute(interaction) {
    await interaction.deferReply({ ephemeral: true });

    try {
      const subcommand = interaction.options.getSubcommand();
      const channel = interaction.channel;

      if (!channel.isTextBased()) {
        return await interaction.editReply({
          embeds: [createErrorEmbed(
            'Invalid Channel',
            'This command can only be used in text channels.'
          )]
        });
      }

      if (subcommand === 'set') {
        const campaignId = interaction.options.getString('campaign-id');

        // Validate UUID format
        const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
        if (!uuidRegex.test(campaignId)) {
          return await interaction.editReply({
            embeds: [createErrorEmbed(
              'Invalid Campaign ID',
              'The campaign ID must be a valid UUID.\n\nFind it in the web app URL: `https://app.com/campaign/<ID>`'
            )]
          });
        }

        // Set channel topic
        const currentTopic = channel.topic || '';
        const newTopic = currentTopic.replace(/Campaign:\s*[a-f0-9-]{36}/i, '').trim();
        await channel.setTopic(`${newTopic ? newTopic + ' | ' : ''}Campaign: ${campaignId}`);

        await interaction.editReply({
          embeds: [createSuccessEmbed(
            'Campaign Linked!',
            `This channel is now linked to campaign:\n\`${campaignId}\`\n\nPlayers can now:\n• \`/join <character-name>\` to link their Discord account\n• \`/loot add\` to add items during gameplay\n• \`/inventory\` to view their character's items\n• \`/gold\` to manage their gold`
          )]
        });

      } else if (subcommand === 'unset') {
        const currentTopic = channel.topic || '';
        const newTopic = currentTopic.replace(/Campaign:\s*[a-f0-9-]{36}/i, '').trim();
        const cleanedTopic = newTopic.replace(/\|\s*$/, '').trim();

        await channel.setTopic(cleanedTopic || null);

        await interaction.editReply({
          embeds: [createSuccessEmbed(
            'Campaign Unlinked',
            'This channel is no longer linked to a campaign.'
          )]
        });
      }

    } catch (error) {
      console.error('Error in /campaign command:', error);
      await interaction.editReply({
        embeds: [createErrorEmbed(
          'Error',
          error.message || 'Failed to update campaign link. Make sure the bot has "Manage Channels" permission.'
        )]
      });
    }
  }
};
