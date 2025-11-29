import { SlashCommandBuilder } from 'discord.js';
import { getPartyLoot, getPartyFund } from '../utils/supabase-helpers.js';
import { getChannelCampaign, createInfoEmbed, createErrorEmbed, formatGold } from '../utils/discord-helpers.js';

export default {
  data: new SlashCommandBuilder()
    .setName('party')
    .setDescription('View party loot pool and shared gold'),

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

      // Get party fund and loot
      const [partyFund, items] = await Promise.all([
        getPartyFund(campaignId),
        getPartyLoot(campaignId)
      ]);

      // Build display
      const fields = [];

      // Party gold
      fields.push({
        name: '💰 Party Fund',
        value: formatGold(partyFund?.gold || 0),
        inline: true
      });

      // Unclaimed items count
      fields.push({
        name: '📦 Unclaimed Items',
        value: items.length.toString(),
        inline: true
      });

      // Total unclaimed value
      const totalValue = items.reduce((sum, item) => sum + (item.value || 0), 0);
      fields.push({
        name: '💎 Total Value',
        value: formatGold(totalValue),
        inline: true
      });

      // Recent items (last 10)
      if (items.length > 0) {
        const recentItems = items.slice(0, 10).map(item => {
          const parts = [`• ${item.name}`];
          if (item.value > 0) parts.push(`(${formatGold(item.value)})`);
          if (item.consumable) parts.push('🧪');
          if (item.charges) parts.push(`⚡${item.charges}`);
          return parts.join(' ');
        }).join('\n');

        fields.push({
          name: '🎁 Recent Loot',
          value: recentItems + (items.length > 10 ? `\n_...and ${items.length - 10} more items_` : ''),
          inline: false
        });
      } else {
        fields.push({
          name: '🎁 Recent Loot',
          value: '_No unclaimed loot_',
          inline: false
        });
      }

      const embed = createInfoEmbed(
        'Party Loot Pool',
        `🔗 [View full details in web app](https://your-app-url.com/campaign/${campaignId})`
      );
      embed.fields = fields;

      await interaction.editReply({ embeds: [embed] });

    } catch (error) {
      console.error('Error in /party command:', error);
      await interaction.editReply({
        embeds: [createErrorEmbed(
          'Error',
          'Failed to load party loot. Please try again.'
        )]
      });
    }
  }
};
