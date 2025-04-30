const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');

// Muted role ID
const MUTED_ROLE_ID = '1264608859461521452';

module.exports = {
  data: new SlashCommandBuilder()
    .setName('mute')
    .setDescription('Mute a user, delete their messages, and remove their roles')
    .addUserOption(option => 
      option.setName('user')
        .setDescription('The user to mute')
        .setRequired(true))
    .addStringOption(option => 
      option.setName('reason')
        .setDescription('Reason for the mute')
        .setRequired(false))
    .addIntegerOption(option => 
      option.setName('duration')
        .setDescription('Mute duration in hours (leave empty for indefinite)')
        .setMinValue(1)
        .setMaxValue(720) // Max 30 days
        .setRequired(false))
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers), // Requires Moderate Members permission
  
  async execute(interaction) {
    // Defer reply as ephemeral
    await interaction.deferReply({ ephemeral: true });
    
    try {
      const targetUser = interaction.options.getUser('user');
      const reason = interaction.options.getString('reason') || 'No reason provided';
      const duration = interaction.options.getInteger('duration'); // In hours, undefined if not provided
      
      // Get the target as a GuildMember
      const targetMember = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
      
      if (!targetMember) {
        return interaction.editReply({
          content: `Could not find user ${targetUser.tag} in this server.`,
          ephemeral: true
        });
      }
      
      // Check if the user can be moderated (bot permissions and role hierarchy)
      if (!targetMember.moderatable) {
        return interaction.editReply({
          content: `I cannot mute ${targetUser.tag}. They may have a higher role than me or I lack permissions.`,
          ephemeral: true
        });
      }
      
      // Check if the command user is trying to mute someone with a higher role
      if (interaction.member.roles.highest.position <= targetMember.roles.highest.position) {
        return interaction.editReply({
          content: `You cannot mute ${targetUser.tag} as they have an equal or higher role than you.`,
          ephemeral: true
        });
      }
      
      // Store original roles before removing them
      const originalRoles = [...targetMember.roles.cache.filter(role => 
        role.id !== interaction.guild.id // Filter out @everyone role
      ).keys()];
      
      // 1. Create mute embed to DM to the user
      const muteEmbed = new EmbedBuilder()
        .setColor('#FF9900')
        .setTitle(`You have been muted in ${interaction.guild.name}`)
        .setDescription(`**Reason:** ${reason}`)
        .addFields(
          { name: 'Muted By', value: interaction.user.tag, inline: true },
          { name: 'Mute Date', value: `<t:${Math.floor(Date.now() / 1000)}:F>`, inline: true },
        )
        .setFooter({ text: `Server ID: ${interaction.guild.id}` })
        .setTimestamp();
      
      // Add duration field if provided
      if (duration) {
        const endTime = Math.floor((Date.now() + (duration * 60 * 60 * 1000)) / 1000);
        muteEmbed.addFields(
          { name: 'Duration', value: `${duration} hour(s)`, inline: true },
          { name: 'Expires', value: `<t:${endTime}:R>`, inline: true }
        );
      } else {
        muteEmbed.addFields(
          { name: 'Duration', value: 'Indefinite', inline: true }
        );
      }
      
      // Try to DM the user before muting them
      try {
        await targetUser.send({ embeds: [muteEmbed] });
      } catch (error) {
        console.log(`Could not DM mute notification to ${targetUser.tag}: ${error.message}`);
      }
      
      // 2. Delete the user's messages from the past day
      const oneDayAgo = Date.now() - (24 * 60 * 60 * 1000);
      let deletedMessages = 0;
      
      // Get all text channels in the guild
      const textChannels = interaction.guild.channels.cache.filter(
        channel => channel.type === 0 // 0 is GUILD_TEXT
      );
      
      // Process message deletion in all channels
      for (const [, channel] of textChannels) {
        try {
          // Fetch recent messages in chunks
          let lastId = null;
          let keepFetching = true;
          
          while (keepFetching) {
            const options = { limit: 100 };
            if (lastId) options.before = lastId;
            
            const messages = await channel.messages.fetch(options);
            if (messages.size === 0) break;
            
            lastId = messages.last().id;
            
            // Filter messages by author and timestamp
            const messagesToDelete = messages.filter(
              msg => msg.author.id === targetUser.id && msg.createdTimestamp > oneDayAgo
            );
            
            if (messagesToDelete.size === 0) {
              keepFetching = false;
              continue;
            }
            
            // Delete messages in bulk when possible
            if (messagesToDelete.size > 1) {
              const bulkDeletable = messagesToDelete.filter(
                msg => Date.now() - msg.createdTimestamp < 14 * 24 * 60 * 60 * 1000 // Less than 14 days old
              );
              
              if (bulkDeletable.size > 0) {
                await channel.bulkDelete(bulkDeletable);
                deletedMessages += bulkDeletable.size;
              }
              
              // Delete older messages individually
              const oldMessages = messagesToDelete.filter(
                msg => Date.now() - msg.createdTimestamp >= 14 * 24 * 60 * 60 * 1000
              );
              
              for (const [, message] of oldMessages) {
                await message.delete().catch(() => {}); // Ignore errors on individual deletes
                deletedMessages++;
              }
            } else if (messagesToDelete.size === 1) {
              // Delete single message
              await messagesToDelete.first().delete().catch(() => {});
              deletedMessages++;
            }
            
            // Stop fetching if we got less than 100 messages
            if (messages.size < 100) {
              keepFetching = false;
            }
          }
        } catch (error) {
          console.error(`Error deleting messages in ${channel.name}:`, error);
        }
      }
      
      // 3. Remove all roles from the user
      await targetMember.roles.remove(originalRoles)
        .catch(error => console.error('Error removing roles:', error));
      
      // 4. Add the muted role
      await targetMember.roles.add(MUTED_ROLE_ID)
        .catch(error => {
          console.error('Error adding muted role:', error);
          return interaction.editReply({
            content: `There was an error adding the muted role. Please check if the role ID (${MUTED_ROLE_ID}) is correct.`,
            ephemeral: true
          });
        });
              
        // Set up timeout to auto-unmute if duration was provided
        // Note: This only works if the bot stays online
        setTimeout(async () => {
          try {
            const memberToUnmute = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
            if (memberToUnmute) {
              // Remove muted role
              await memberToUnmute.roles.remove(MUTED_ROLE_ID);
              // Restore original roles if desired (uncomment the next line)
              // await memberToUnmute.roles.add(originalRoles.filter(roleId => roleId !== MUTED_ROLE_ID));
              
              // Optional: Log the auto-unmute
              const modLogChannelId = process.env.MOD_LOG_CHANNEL_ID;
              if (modLogChannelId) {
                const modLogChannel = interaction.guild.channels.cache.get(modLogChannelId);
                if (modLogChannel) {
                  await modLogChannel.send({
                    embeds: [
                      new EmbedBuilder()
                        .setColor('#00FF00')
                        .setTitle('User Auto-Unmuted')
                        .setDescription(`**${targetUser.tag}** (${targetUser.id}) has been automatically unmuted after their mute duration expired.`)
                        .setTimestamp()
                    ]
                  });
                }
              }
            }
          } catch (error) {
            console.error('Error during auto-unmute:', error);
          }
        }, duration * 60 * 60 * 1000);
      
      
      // 6. Send confirmation to the moderator
      await interaction.editReply({ content: `Successfully muted **${targetUser.tag}** in the server.`, ephemeral: true });
      
      // 7. Optional: Log the mute in a mod log channel
      const modLogChannelId = process.env.MOD_LOG_CHANNEL_ID;
      if (modLogChannelId) {
        const modLogChannel = interaction.guild.channels.cache.get(modLogChannelId);
        if (modLogChannel) {
          const logEmbed = new EmbedBuilder()
            .setColor('#FF9900')
            .setTitle('User Muted')
            .setDescription(`**${targetUser.tag}** (${targetUser.id}) was muted in the server.`)
            .addFields(
              { name: 'Muted By', value: interaction.user.tag, inline: true },
              { name: 'Reason', value: reason, inline: true },
              { name: 'Messages Deleted', value: `${deletedMessages} message(s)`, inline: false }
            )
            .setTimestamp();
          
          if (duration) {
            const endTime = Math.floor((Date.now() + (duration * 60 * 60 * 1000)) / 1000);
            logEmbed.addFields(
              { name: 'Duration', value: `${duration} hour(s)`, inline: true },
              { name: 'Expires', value: `<t:${endTime}:R>`, inline: true }
            );
          } else {
            logEmbed.addFields(
              { name: 'Duration', value: 'Indefinite', inline: true }
            );
          }
          
          await modLogChannel.send({ embeds: [logEmbed] });
        }
      }
      
    } catch (error) {
      console.error('Error executing mute command:', error);
      await interaction.editReply({
        content: `There was an error trying to mute the user: ${error.message}`,
        ephemeral: true
      });
    }
  },
};