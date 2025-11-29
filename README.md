# D20 Loot Tracker - Discord Bot

Discord companion bot for [D20 Loot Tracker](https://github.com/connorprovines-code/d20-loot-tracker-front-end) - manage your campaign loot directly from Discord during gameplay!

## Features

### Phase 1 (MVP) ✅
- `/campaign set <id>` - Link Discord channel to a campaign
- `/join <character>` - Link your Discord account to a character
- `/leave` - Unlink from your character
- `/loot add <item>` - Add loot to party pool during gameplay
- `/inventory` - View your character's items
- `/party` - View party loot pool and shared gold
- `/gold add/subtract <amount>` - Manage your character's gold
- `/gold balance` - Check your gold

### Phase 2 ✅
- `/claim <item> <item>` - Claim an item from party loot
- `/use <consumable> <consumable>` - Track consumable usage and charges
- `/attune list/add/remove <item>` - Manage attunement slots
- `/trade <item> <to-player> <item> @player` - Trade items between players
- `/item <name> <name>` - Look up item details from D&D/Pathfinder APIs

## Setup

### Prerequisites
- Node.js 18+ installed
- Discord bot created ([Discord Developer Portal](https://discord.com/developers/applications))
- Supabase project with D20 Loot Tracker backend
- Your campaign already created in the web app

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/connorprovines-code/d20-loot-tracker-discord-bot.git
   cd d20-loot-tracker-discord-bot
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables**
   ```bash
   cp .env.example .env
   ```

   Edit `.env` and add your credentials:
   ```env
   DISCORD_BOT_TOKEN=your_discord_bot_token
   DISCORD_CLIENT_ID=your_discord_application_id
   SUPABASE_URL=your_supabase_url
   SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
   ```

   **⚠️ Important**: Use the SUPABASE_SERVICE_ROLE_KEY, not the anon key!

4. **Run database migration**

   Execute `migrations/001_add_discord_linking.sql` in your Supabase SQL editor:
   ```sql
   -- This adds discord_user_id column to players table
   ```

5. **Deploy slash commands to Discord**
   ```bash
   npm run deploy-commands
   ```

6. **Start the bot**
   ```bash
   npm start
   ```

   For development with auto-restart:
   ```bash
   npm run dev
   ```

### Discord Bot Setup

1. Go to [Discord Developer Portal](https://discord.com/developers/applications)
2. Create a new application (or use existing)
3. Go to "Bot" section
   - Reset token and copy it (for `DISCORD_BOT_TOKEN`)
   - Enable "Message Content Intent" (required)
4. Go to "OAuth2" section
   - Copy "Application ID" (for `DISCORD_CLIENT_ID`)
   - Under "OAuth2 URL Generator":
     - Scopes: `bot`, `applications.commands`
     - Bot Permissions:
       - Send Messages
       - Embed Links
       - Read Message History
       - Use Slash Commands
       - Manage Channels (for `/campaign set`)
5. Copy the generated URL and invite the bot to your Discord server

## Usage

### For DMs (Setting Up)

1. **Create your campaign in the web app first**
   - Go to https://your-app-url.com
   - Create a campaign
   - Add all player characters (by name)
   - Copy the campaign ID from the URL

2. **Link your Discord channel to the campaign**
   ```
   /campaign set campaign-id:<paste-campaign-id>
   ```

3. **Tell players to link their accounts**
   - Players use `/join character:<character-name>`
   - Example: `/join character:Ragnar the Barbarian`

### For Players (In-Game)

**First time setup:**
```
/join character:YourCharacterName
```

**During gameplay:**
```
# Add loot as you find it
/loot add name:Potion of Healing value:50

/loot add name:Longsword +1 value:2000 consumable:False

/loot add name:450gp value:450

# Check what you have
/inventory

# Check party loot pool
/party

# Manage your gold
/gold add amount:100 reason:sold gems
/gold subtract amount:25 reason:bought rations
/gold balance
```

**Common workflows:**
```
# Found treasure during combat
DM: /loot add name:Potion of Greater Healing value:150 quantity:3
DM: /loot add name:1200gp value:1200

# Player wants to claim an item (do this in web app for now, Phase 2 will add /claim)

# Player buys something
Player: /gold subtract amount:50 reason:bought rope and pitons

# Check inventory before next session
Player: /inventory
```

## Architecture

```
Discord Bot ←→ Supabase (PostgreSQL) ←→ Web App
                     ↓
              Real-time sync
```

- **Discord Bot**: Handles in-game commands
- **Supabase Backend**: Shared database (RLS bypassed via service role)
- **Web App**: Campaign management, detailed views, complex operations

### Data Flow

1. Player uses `/loot add` in Discord
2. Bot writes to Supabase `items` table
3. Supabase Realtime broadcasts change
4. Web app updates instantly
5. Other Discord bots (if any) get real-time updates

## Command Reference

| Command | Description | Example |
|---------|-------------|---------|
| `/campaign set` | Link channel to campaign (requires Manage Channels) | `/campaign set 123e4567-e89b...` |
| `/campaign unset` | Unlink channel from campaign | `/campaign unset` |
| `/join` | Link your Discord to a character | `/join Ragnar` |
| `/leave` | Unlink from character | `/leave` |
| `/loot add` | Add item to party loot | `/loot add Potion of Healing 50` |
| `/inventory` | View your items | `/inventory` |
| `/party` | View party loot pool | `/party` |
| `/gold add` | Add gold to your character | `/gold add 100` |
| `/gold subtract` | Subtract gold (buying items) | `/gold subtract 25 rations` |
| `/gold balance` | Check your gold | `/gold balance` |

## Permissions

The bot needs these Discord permissions:
- **Send Messages** - Reply to commands
- **Embed Links** - Show formatted responses
- **Read Message History** - Process commands
- **Use Slash Commands** - Register commands
- **Manage Channels** - Set campaign ID in channel topic (DM only)

## Troubleshooting

**Bot not responding to commands:**
- Make sure bot is online (`npm start`)
- Check bot has required permissions
- Verify commands were deployed (`npm run deploy-commands`)

**"No Campaign Linked" error:**
- Use `/campaign set <campaign-id>` first
- Make sure you have "Manage Channels" permission
- Check the channel topic contains "Campaign: <uuid>"

**"Character not found" error:**
- Character must already exist in the web app
- Character names are case-insensitive
- Ask your DM to add the character first

**"Already linked" error:**
- Use `/leave` to unlink from current character
- Then `/join` with new character name

**Supabase errors:**
- Check `.env` has correct SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY
- Make sure migration was run (discord_user_id column exists)
- Verify Supabase project is not paused

## Development

### Project Structure
```
d20-loot-tracker-discord-bot/
├── src/
│   ├── commands/           # Slash command implementations
│   │   ├── campaign.js     # /campaign command
│   │   ├── join.js         # /join command
│   │   ├── leave.js        # /leave command
│   │   ├── loot.js         # /loot command
│   │   ├── inventory.js    # /inventory command
│   │   ├── party.js        # /party command
│   │   └── gold.js         # /gold command
│   ├── config/
│   │   └── supabase.js     # Supabase client setup
│   ├── utils/
│   │   ├── discord-helpers.js   # Discord formatting utilities
│   │   └── supabase-helpers.js  # Database query helpers
│   ├── index.js            # Bot entry point
│   └── deploy-commands.js  # Command registration script
├── migrations/
│   └── 001_add_discord_linking.sql
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

### Adding New Commands

1. Create new file in `src/commands/`
2. Export object with `data` (SlashCommandBuilder) and `execute` (function)
3. Restart bot or run `npm run deploy-commands`

Example:
```javascript
import { SlashCommandBuilder } from 'discord.js';

export default {
  data: new SlashCommandBuilder()
    .setName('ping')
    .setDescription('Replies with Pong!'),

  async execute(interaction) {
    await interaction.reply('Pong!');
  }
};
```

## Contributing

This bot is part of the D20 Loot Tracker ecosystem:
- Frontend: [d20-loot-tracker-front-end](https://github.com/connorprovines-code/d20-loot-tracker-front-end)
- Backend: [D20-Loot-tracker-back-end](https://github.com/connorprovines-code/D20-Loot-tracker-back-end)
- Discord Bot: [d20-loot-tracker-discord-bot](https://github.com/connorprovines-code/d20-loot-tracker-discord-bot) (this repo)

## License

MIT

## Support

For issues specific to the Discord bot, open an issue in this repo.

For general D20 Loot Tracker questions, see the [main documentation](https://github.com/connorprovines-code/d20-loot-tracker-front-end).
