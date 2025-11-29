import { SlashCommandBuilder } from 'discord.js';
import { createInfoEmbed, createErrorEmbed } from '../utils/discord-helpers.js';

export default {
  data: new SlashCommandBuilder()
    .setName('item')
    .setDescription('Look up item details from D&D 5e or Pathfinder APIs')
    .addStringOption(option =>
      option
        .setName('name')
        .setDescription('Item name to search for')
        .setRequired(true)
        .setAutocomplete(true)
    )
    .addStringOption(option =>
      option
        .setName('system')
        .setDescription('Game system (default: D&D 5e)')
        .setRequired(false)
        .addChoices(
          { name: 'D&D 5e', value: 'dnd5e' },
          { name: 'Pathfinder 2e', value: 'pf2e' },
          { name: 'Pathfinder 1e', value: 'pf1e' }
        )
    ),

  async autocomplete(interaction) {
    const focusedValue = interaction.options.getFocused();
    const system = interaction.options.getString('system') || 'dnd5e';

    if (!focusedValue || focusedValue.length < 2) {
      return await interaction.respond([]);
    }

    try {
      let results = [];

      if (system === 'dnd5e') {
        // D&D 5e API: https://www.dnd5eapi.co/
        const response = await fetch(`https://www.dnd5eapi.co/api/magic-items?name=${encodeURIComponent(focusedValue)}`);
        const data = await response.json();

        results = (data.results || []).map(item => ({
          name: item.name,
          value: item.index
        }));
      } else if (system === 'pf2e') {
        // Pathfinder 2e: Use hardcoded common items
        const commonItems = [
          'Potion of Healing', 'Bag of Holding', 'Wand of Magic Missiles',
          'Cloak of Resistance', 'Ring of Protection', 'Amulet of Natural Armor'
        ];
        results = commonItems
          .filter(name => name.toLowerCase().includes(focusedValue.toLowerCase()))
          .map(name => ({ name, value: name.toLowerCase().replace(/\s+/g, '-') }));
      } else if (system === 'pf1e') {
        // Pathfinder 1e: Use local database
        results = [
          { name: 'Potion of Cure Light Wounds', value: 'cure-light-wounds' },
          { name: 'Wand of Magic Missile', value: 'wand-magic-missile' }
        ].filter(item => item.name.toLowerCase().includes(focusedValue.toLowerCase()));
      }

      await interaction.respond(results.slice(0, 25));

    } catch (error) {
      console.error('Autocomplete error:', error);
      await interaction.respond([]);
    }
  },

  async execute(interaction) {
    await interaction.deferReply();

    try {
      const itemName = interaction.options.getString('name');
      const system = interaction.options.getString('system') || 'dnd5e';

      if (system === 'dnd5e') {
        // Fetch from D&D 5e API
        const response = await fetch(`https://www.dnd5eapi.co/api/magic-items/${itemName}`);

        if (!response.ok) {
          return await interaction.editReply({
            embeds: [createErrorEmbed(
              'Item Not Found',
              `Could not find "${itemName}" in the D&D 5e database.\n\nTry searching with autocomplete.`
            )]
          });
        }

        const item = await response.json();

        const fields = [];

        // Rarity
        if (item.rarity) {
          fields.push({
            name: '🏷️ Rarity',
            value: item.rarity.name,
            inline: true
          });
        }

        // Type
        if (item.equipment_category) {
          fields.push({
            name: '📦 Type',
            value: item.equipment_category.name,
            inline: true
          });
        }

        // Description
        if (item.desc && item.desc.length > 0) {
          const description = item.desc.join('\n\n');
          fields.push({
            name: '📖 Description',
            value: description.length > 1024 ? description.substring(0, 1021) + '...' : description,
            inline: false
          });
        }

        // Variants
        if (item.variants && item.variants.length > 0) {
          fields.push({
            name: '🔀 Variants',
            value: item.variants.map(v => v.name).join(', '),
            inline: false
          });
        }

        const embed = createInfoEmbed(
          item.name,
          `🎲 D&D 5e Magic Item\n\n🔗 [View on D&D 5e API](https://www.dnd5eapi.co${item.url})`
        );
        embed.fields = fields;

        await interaction.editReply({ embeds: [embed] });

      } else if (system === 'pf2e') {
        // Basic Pathfinder 2e response (would integrate with Archives of Nethys in production)
        await interaction.editReply({
          embeds: [createInfoEmbed(
            itemName.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
            `🎲 Pathfinder 2e Item\n\nFor full details, visit [Archives of Nethys](https://2e.aonprd.com/Equipment.aspx?ID=1)\n\n_Note: Full API integration coming soon_`
          )]
        });

      } else if (system === 'pf1e') {
        // Basic Pathfinder 1e response
        await interaction.editReply({
          embeds: [createInfoEmbed(
            itemName.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
            `🎲 Pathfinder 1e Item\n\nFor full details, visit [d20PFSRD](https://www.d20pfsrd.com/)\n\n_Note: Using local item database_`
          )]
        });
      }

    } catch (error) {
      console.error('Error in /item command:', error);
      await interaction.editReply({
        embeds: [createErrorEmbed(
          'Error',
          'Failed to look up item. Please try again.'
        )]
      });
    }
  }
};
