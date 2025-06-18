const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, ComponentType } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('help')
        .setDescription('Shows all available bot commands')
        .addStringOption(option =>
            option.setName('command')
                .setDescription('Get detailed info about a specific command')
                .setAutocomplete(true)
                .addChoices(
                    { name: 'ban', value: 'ban' },
                    { name: 'dm', value: 'dm' },
                    { name: 'kick', value: 'kick' },
                    { name: 'mute', value: 'mute' },
                    { name: 'purge', value: 'purge' },
                    { name: 'unban', value: 'unban' },
                    { name: 'unmute', value: 'unmute' },
                    { name: 'warn', value: 'warn' },
                    { name: 'suggest', value: 'suggest' },
                    { name: 'reactionroles', value: 'reactionroles' },
                    { name: 'liveping', value: 'liveping' }
                )),
    
    async autocomplete(interaction) {
        const focusedValue = interaction.options.getFocused().toLowerCase();
        const commandNames = ['ban', 'dm', 'kick', 'mute', 'purge', 'unban', 'unmute', 'warn', 'suggest', 'reactionroles', 'liveping'];
        
        const filtered = commandNames
            .filter(cmd => cmd.startsWith(focusedValue))
            .map(cmd => ({ name: cmd, value: cmd }))
            .slice(0, 25);
        
        await interaction.respond(filtered);
    },

    async execute(interaction) {
        const specificCommand = interaction.options.getString('command');

        // Command information database
        const commandInfo = {
            ban: {
                name: 'ban',
                description: 'Ban a user from the server with optional message deletion',
                category: 'Moderation',
                usage: '/ban <user> [reason] [delete_days]',
                permissions: 'Ban Members',
                example: '/ban @BadUser Spamming 7',
                details: 'Permanently bans a user. `delete_days` (0-7) removes their recent messages.'
            },
            dm: {
                name: 'dm',
                description: 'Send a direct message to a user with optional embed formatting',
                category: 'Utility',
                usage: '/dm <user> <message> [embed] [title] [color]',
                permissions: 'Moderate Members',
                example: '/dm @User Hello there! true "Important" Blue',
                details: 'Send DMs as plain text or styled embeds with custom colors and titles.'
            },
            kick: {
                name: 'kick',
                description: 'Remove a user from the server (they can rejoin)',
                category: 'Moderation',
                usage: '/kick <user> [reason]',
                permissions: 'Kick Members',
                example: '/kick @User Breaking server rules',
                details: 'Kicks a user from the server. They can rejoin with a new invite.'
            },
            mute: {
                name: 'mute',
                description: 'Mute a user, delete their messages, and remove their roles',
                category: 'Moderation',
                usage: '/mute <user> [reason] [duration]',
                permissions: 'Moderate Members',
                example: '/mute @User Inappropriate behavior 24',
                details: 'Duration in hours (1-720). Leave empty for indefinite mute.'
            },
            purge: {
                name: 'purge',
                description: 'Bulk delete messages from the current channel',
                category: 'Moderation',
                usage: '/purge <amount> [user]',
                permissions: 'Manage Messages',
                example: '/purge 50 @User',
                details: 'Delete 1-100 messages. Optionally filter by specific user.'
            },
            unban: {
                name: 'unban',
                description: 'Remove a ban from a previously banned user',
                category: 'Moderation',
                usage: '/unban <userid> [reason]',
                permissions: 'Ban Members',
                example: '/unban 123456789012345678 Appeal accepted',
                details: 'Requires the exact Discord User ID of the banned user.'
            },
            unmute: {
                name: 'unmute',
                description: 'Unmute a user by removing muted role and restoring their roles',
                category: 'Moderation',
                usage: '/unmute <user> [reason]',
                permissions: 'Moderate Members',
                example: '/unmute @User Timeout completed',
                details: 'Removes mute role and restores the user\'s previous roles.'
            },
            warn: {
                name: 'warn',
                description: 'Warn a user and optionally delete their recent messages',
                category: 'Moderation',
                usage: '/warn <user> <reason> [delete_messages]',
                permissions: 'Moderate Members',
                example: '/warn @User Please follow chat rules 5',
                details: 'Issues a warning. `delete_messages` (0-100) removes recent messages.'
            },
            suggest: {
                name: 'suggest',
                description: 'Submit a suggestion with title and detailed description',
                category: 'Community',
                usage: '/suggest <title> <suggestion>',
                permissions: 'Send Messages',
                example: '/suggest "New Channel" "Add a music discussion channel"',
                details: 'Title max 100 chars, suggestion max 1000 chars.'
            },
            reactionroles: {
                name: 'reactionroles',
                description: 'Create interactive button-based reaction role system',
                category: 'Management',
                usage: '/reactionroles <title> <description> <role1> <emoji1> [options...]',
                permissions: 'Manage Roles',
                example: '/reactionroles "Choose Roles" "Pick your interests" @Gamer 🎮',
                details: 'Support up to 5 roles with custom emojis, labels, and target channel.'
            },
            liveping: {
                name: 'liveping',
                description: 'Check if streamer is live and send notification',
                category: 'Notifications',
                usage: '/liveping',
                permissions: 'Send Messages',
                example: '/liveping',
                details: 'Monitors streaming status and sends alerts when live.'
            }
        };

        // If user wants info about a specific command
        if (specificCommand) {
            const command = commandInfo[specificCommand];
            
            if (!command) {
                return await interaction.reply({
                    content: `❌ Command \`${specificCommand}\` not found!`,
                    ephemeral: true
                });
            }

            const commandEmbed = new EmbedBuilder()
                .setColor('#0099ff')
                .setTitle(`📖 Command Information: /${command.name}`)
                .setDescription(command.description)
                .addFields(
                    { name: '📝 Usage', value: `\`${command.usage}\``, inline: false },
                    { name: '📂 Category', value: command.category, inline: true },
                    { name: '🔒 Required Permission', value: command.permissions, inline: true },
                    { name: '💡 Example', value: `\`${command.example}\``, inline: false },
                    { name: 'ℹ️ Additional Info', value: command.details, inline: false }
                )
                .setTimestamp()
                .setFooter({ text: 'Tip: <required> [optional]' });

            return await interaction.reply({ embeds: [commandEmbed] });
        }

        // Group commands by category
        const categories = {
            'Moderation': ['ban', 'kick', 'mute', 'purge', 'unban', 'unmute', 'warn'],
            'Community': ['suggest'],
            'Management': ['reactionroles'],
            'Utility': ['dm'],
            'Notifications': ['liveping']
        };
        
        // Create main help embed
        const mainEmbed = new EmbedBuilder()
            .setColor('#0099ff')
            .setTitle('🤖 Bot Commands Help')
            .setDescription(`I have **11 commands** available across **5 categories**!\nUse the dropdown below to browse by category, or use \`/help <command>\` for detailed info.`)
            .setThumbnail(interaction.client.user.displayAvatarURL())
            .setTimestamp();

        // Add category overview
        let categoryOverview = '';
        for (const [categoryName, commands] of Object.entries(categories)) {
            const emoji = this.getCategoryEmoji(categoryName);
            categoryOverview += `${emoji} **${categoryName}** (${commands.length} commands)\n`;
        }
        
        mainEmbed.addFields({
            name: '📂 Command Categories',
            value: categoryOverview,
            inline: false
        });

        mainEmbed.addFields({
            name: '🔍 Quick Access',
            value: 'Type `/help ` and start typing a command name for autocomplete!',
            inline: false
        });

        // Create dropdown menu
        const selectMenu = new StringSelectMenuBuilder()
            .setCustomId('help-category-select')
            .setPlaceholder('📁 Choose a category to explore...')
            .setMinValues(1)
            .setMaxValues(1);

        // Add options for each category
        for (const [categoryName, commands] of Object.entries(categories)) {
            selectMenu.addOptions({
                label: categoryName,
                value: categoryName.toLowerCase(),
                description: `${commands.length} commands available`,
                emoji: this.getCategoryEmoji(categoryName)
            });
        }

        const row = new ActionRowBuilder().addComponents(selectMenu);

        const response = await interaction.reply({
            embeds: [mainEmbed],
            components: [row]
        });

        // Handle dropdown interactions
        const collector = response.createMessageComponentCollector({
            componentType: ComponentType.StringSelect,
            time: 300000 // 5 minutes
        });

        collector.on('collect', async (selectInteraction) => {
            if (selectInteraction.user.id !== interaction.user.id) {
                return await selectInteraction.reply({
                    content: '❌ This help menu is not for you!',
                    ephemeral: true
                });
            }

            const selectedCategory = selectInteraction.values[0];
            const categoryName = selectedCategory.charAt(0).toUpperCase() + selectedCategory.slice(1);
            const categoryCommands = categories[categoryName];

            const categoryEmbed = new EmbedBuilder()
                .setColor('#0099ff')
                .setTitle(`${this.getCategoryEmoji(categoryName)} ${categoryName} Commands`)
                .setDescription(`Here are all **${categoryCommands.length}** commands in the ${categoryName} category:`)
                .setTimestamp();

            // Add commands in a clean format
            let commandList = '';
            categoryCommands.forEach(commandName => {
                const cmd = commandInfo[commandName];
                commandList += `**/${cmd.name}** - ${cmd.description}\n`;
            });

            categoryEmbed.addFields({
                name: '📋 Available Commands',
                value: commandList,
                inline: false
            });

            categoryEmbed.setFooter({
                text: `Use /help <command> for detailed information • ${categoryCommands.length} commands in this category`
            });

            await selectInteraction.update({
                embeds: [categoryEmbed],
                components: [row]
            });
        });

        collector.on('end', async () => {
            // Disable the select menu after 5 minutes
            const disabledRow = new ActionRowBuilder()
                .addComponents(
                    StringSelectMenuBuilder.from(selectMenu)
                        .setDisabled(true)
                        .setPlaceholder('⏰ This menu has expired - run /help again')
                );

            try {
                await response.edit({ components: [disabledRow] });
            } catch (error) {
                // Message might have been deleted
                console.log('Could not disable help menu:', error.message);
            }
        });
    },

    // Get emoji for category
    getCategoryEmoji(category) {
        const emojis = {
            'moderation': '🔨',
            'community': '💬',
            'management': '⚙️',
            'utility': '🔧',
            'notifications': '🔔'
        };
        return emojis[category.toLowerCase()] || '📁';
    }
};