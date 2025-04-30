const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('warn')
    .setDescription('Warn a user and delete their recent messages in this channel')
    .addUserOption(option => 
      option.setName('user')
        .setDescription('The user to warn')
        .setRequired(true))
    .addStringOption(option => 
      option.setName('reason')
        .setDescription('Reason for the warning')
        .setRequired(true))
    .addIntegerOption(option => 
      option.setName('delete_messages')
        .setDescription('Number of messages to delete (0-100)')
        .setMinValue(0)
        .setMaxValue(100)
        .setRequired(false))
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers), // Requires Moderate Members permission
  
  async execute(interaction) {
    // Defer reply as ephemeral
    await interaction.deferReply({ ephemeral: true });
    
    try {
      const targetUser = interaction.options.getUser('user');
      const reason = interaction.options.getString('reason');
      const deleteCount = interaction.options.getInteger('delete_messages') || 0;
      
      // Get the target as a GuildMember
      const targetMember = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
      
      if (!targetMember) {
        return interaction.editReply({
          content: `Could not find user ${targetUser.tag} in this server.`,
          ephemeral: true
        });
      }
      
      // Check if the command user has permission to warn the target (role hierarchy)
      if (interaction.member.roles.highest.position <= targetMember.roles.highest.position) {
        return interaction.editReply({
          content: `You cannot warn ${targetUser.tag} as they have an equal or higher role than you.`,
          ephemeral: true
        });
      }
      
      // Create warning embed to DM to the user
      const warnEmbed = new EmbedBuilder()
        .setColor('#FFCC00')
        .setTitle(`You have been warned in ${interaction.guild.name}`)
        .setDescription(`**Reason:** ${reason}`)
        .addFields(
          { name: 'Warned By', value: interaction.user.tag, inline: true },
          { name: 'Warning Date', value: `<t:${Math.floor(Date.now() / 1000)}:F>`, inline: true },
          { name: 'Channel', value: `<#${interaction.channelId}>`, inline: false }
        )
        .setFooter({ text: `Server ID: ${interaction.guild.id}` })
        .setTimestamp();
      
      // Add field about message deletion if applicable
      if (deleteCount > 0) {
        warnEmbed.addFields(
          { name: 'Message Deletion', value: `${deleteCount} of your recent messages in that channel have been removed.`, inline: false }
        );
      }
      
      // Try to DM the user with the warning
      let dmSent = false;
      try {
        await targetUser.send({ embeds: [warnEmbed] });
        dmSent = true;
      } catch (error) {
        console.log(`Could not DM warning notification to ${targetUser.tag}: ${error.message}`);
      }
      
      // Delete messages if requested
      let deletedMessages = 0;
      if (deleteCount > 0) {
        try {
          // Fetch recent messages in the channel
          const messages = await interaction.channel.messages.fetch({ limit: 100 });
          
          // Filter messages by the target user
          const userMessages = messages.filter(msg => msg.author.id === targetUser.id);
          
          // Take only the requested number of messages
          const messagesToDelete = userMessages.first(deleteCount);
          
          if (messagesToDelete.length > 0) {
            // Filter for messages less than 14 days old (bulk deletable)
            const bulkDeletable = messagesToDelete.filter(msg => {
              return Date.now() - msg.createdTimestamp < 14 * 24 * 60 * 60 * 1000;
            });
            
            // Delete in bulk if possible
            if (bulkDeletable.length > 1) {
              await interaction.channel.bulkDelete(bulkDeletable);
              deletedMessages += bulkDeletable.length;
            }
            
            // Delete any remaining messages individually
            const remaining = messagesToDelete.filter(msg => {
              return Date.now() - msg.createdTimestamp >= 14 * 24 * 60 * 60 * 1000;
            });
            
            for (const message of remaining) {
              await message.delete().catch(() => {});
              deletedMessages++;
            }
          }
        } catch (error) {
          console.error('Error deleting messages:', error);
        }
      }
            
      // Send confirmation to the moderator
      await interaction.editReply({ content: `Successfully warned **${targetUser.tag}** in the server.`, ephemeral: true });
      
      // Optional: Log the warning in a mod log channel
      const modLogChannelId = process.env.MOD_LOG_CHANNEL_ID;
      if (modLogChannelId) {
        const modLogChannel = interaction.guild.channels.cache.get(modLogChannelId);
        if (modLogChannel) {
          const logEmbed = new EmbedBuilder()
            .setColor('#FFCC00')
            .setTitle('User Warned')
            .setDescription(`**${targetUser.tag}** (${targetUser.id}) was warned.`)
            .addFields(
              { name: 'Warned By', value: interaction.user.tag, inline: true },
              { name: 'Reason', value: reason, inline: true },
              { name: 'Channel', value: `<#${interaction.channelId}>`, inline: false }
            )
            .setTimestamp();
          
          if (deleteCount > 0) {
            logEmbed.addFields(
              { name: 'Messages Deleted', value: `${deletedMessages} message(s)`, inline: false }
            );
          }
          
          await modLogChannel.send({ embeds: [logEmbed] });
        }
      }
      
    } catch (error) {
      console.error('Error executing warn command:', error);
      await interaction.editReply({
        content: `There was an error trying to warn the user: ${error.message}`,
        ephemeral: true
      });
    }
  },
};