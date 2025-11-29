import { SlashCommandBuilder } from 'discord.js';
import { getLinkedCharacter, getCharacterInventory } from '../utils/supabase-helpers.js';
import { getChannelCampaign, createInfoEmbed, createErrorEmbed, formatGold } from '../utils/discord-helpers.js';

export default {
  data: new SlashCommandBuilder()
    .setName('inventory')
    .setDescription('View your character\'s inventory'),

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

      // Get inventory
      const items = await getCharacterInventory(campaignId, character.name);

      // Build inventory display
      const fields = [];

      // Gold
      fields.push({
        name: '💰 Gold',
        value: formatGold(character.gold),
        inline: true
      });

      // Total items
      fields.push({
        name: '📦 Total Items',
        value: items.length.toString(),
        inline: true
      });

      // Total value
      const totalValue = items.reduce((sum, item) => sum + (item.value || 0), 0);
      fields.push({
        name: '💎 Total Value',
        value: formatGold(totalValue),
        inline: true
      });

      // Categorize items
      const weapons = items.filter(i => !i.consumable && (i.name.toLowerCase().includes('sword') || i.name.toLowerCase().includes('axe') || i.name.toLowerCase().includes('bow')));
      const consumables = items.filter(i => i.consumable);
      const magic = items.filter(i => !i.consumable && i.value > 100);
      const other = items.filter(i => !weapons.includes(i) && !consumables.includes(i) && !magic.includes(i));

      // Add item lists
      if (weapons.length > 0) {
        fields.push({
          name: '⚔️ Weapons',
          value: weapons.slice(0, 5).map(i => `• ${i.name}${i.value ? ` (${formatGold(i.value)})` : ''}`).join('\n') + (weapons.length > 5 ? `\n_...and ${weapons.length - 5} more_` : ''),
          inline: false
        });
      }

      if (consumables.length > 0) {
        fields.push({
          name: '🧪 Consumables',
          value: consumables.slice(0, 5).map(i => `• ${i.name}${i.charges ? ` (${i.charges} charges)` : ''}`).join('\n') + (consumables.length > 5 ? `\n_...and ${consumables.length - 5} more_` : ''),
          inline: false
        });
      }

      if (magic.length > 0) {
        fields.push({
          name: '✨ Magic Items',
          value: magic.slice(0, 5).map(i => `• ${i.name} (${formatGold(i.value)})`).join('\n') + (magic.length > 5 ? `\n_...and ${magic.length - 5} more_` : ''),
          inline: false
        });
      }

      if (other.length > 0) {
        fields.push({
          name: '🎒 Other Items',
          value: other.slice(0, 5).map(i => `• ${i.name}${i.value ? ` (${formatGold(i.value)})` : ''}`).join('\n') + (other.length > 5 ? `\n_...and ${other.length - 5} more_` : ''),
          inline: false
        });
      }

      if (items.length === 0) {
        fields.push({
          name: '🎒 Items',
          value: '_Your inventory is empty_',
          inline: false
        });
      }

      const embed = createInfoEmbed(
        `${character.name}'s Inventory`,
        `🔗 [View full details in web app](https://your-app-url.com/campaign/${campaignId})`
      );
      embed.fields = fields;

      await interaction.editReply({ embeds: [embed] });

    } catch (error) {
      console.error('Error in /inventory command:', error);
      await interaction.editReply({
        embeds: [createErrorEmbed(
          'Error',
          'Failed to load inventory. Please try again.'
        )]
      });
    }
  }
};
