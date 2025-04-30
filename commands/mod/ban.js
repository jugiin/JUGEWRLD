const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('ban')
    .setDescription('Ban a user from the server')
    .addUserOption(option => 
      option.setName('user')
        .setDescription('The user to ban')
        .setRequired(true))
    .addStringOption(option => 
      option.setName('reason')
        .setDescription('Reason for the ban')
        .setRequired(false))
    .addIntegerOption(option => 
      option.setName('delete_days')
        .setDescription('Number of days of messages to delete (0-7)')
        .setMinValue(0)
        .setMaxValue(7)
        .setRequired(false))
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers), // Requires Ban Members permission
  
  async execute(interaction) {
    // Defer reply as ephemeral so only the moderator can see it
    await interaction.deferReply({ ephemeral: true });
    
    try {
      const targetUser = interaction.options.getUser('user');
      const reason = interaction.options.getString('reason') || 'No reason provided';
      const deleteDays = interaction.options.getInteger('delete_days') || 1;
      
      // Get the target as a GuildMember
      const targetMember = interaction.guild.members.cache.get(targetUser.id);
      
      // Check if the user can be banned (bot permissions and role hierarchy)
      if (targetMember) {
        // Check if the bot can ban the user
        if (!targetMember.bannable) {
          return interaction.editReply({
            content: `I cannot ban ${targetUser.tag}. They may have a higher role than me or I lack permissions.`,
            ephemeral: true
          });
        }
        
        // Check if the command user is trying to ban someone with a higher role
        if (interaction.member.roles.highest.position <= targetMember.roles.highest.position) {
          return interaction.editReply({
            content: `You cannot ban ${targetUser.tag} as they have an equal or higher role than you.`,
            ephemeral: true
          });
        }
      }
      
      // Create ban embed to DM to the user
      const banEmbed = new EmbedBuilder()
        .setColor('#FF0000')
        .setTitle(`You have been banned from ${interaction.guild.name}`)
        .setDescription(`**Reason:** ${reason}`)
        .addFields(
          { name: 'Banned By', value: interaction.user.tag, inline: true },
          { name: 'Ban Date', value: `<t:${Math.floor(Date.now() / 1000)}:F>`, inline: true },
        )
        .setFooter({ text: `Server ID: ${interaction.guild.id}` })
        .setTimestamp();
      
      // Try to DM the user before banning them
      try {
        await targetUser.send({ embeds: [banEmbed] });
      } catch (error) {
        // If we can't DM them, just note it in the response
        console.log(`Could not DM ban notification to ${targetUser.tag}: ${error.message}`);
      }
      
      // Ban the user
      await interaction.guild.members.ban(targetUser, { 
        deleteMessageDays: deleteDays,
        reason: `${reason} (Banned by ${interaction.user.tag})` 
      });
      
      // Send confirmation to the moderator
      await interaction.editReply({ content: `Successfully banned **${targetUser.tag}** from the server.`, ephemeral: true });
      
      // Optional: Log the ban in a mod log channel
      const modLogChannelId = process.env.MOD_LOG_CHANNEL_ID;
      if (modLogChannelId) {
        const modLogChannel = interaction.guild.channels.cache.get(modLogChannelId);
        if (modLogChannel) {
          const logEmbed = new EmbedBuilder()
            .setColor('#FF0000')
            .setTitle('User Banned')
            .setDescription(`**${targetUser.tag}** (${targetUser.id}) was banned from the server.`)
            .addFields(
              { name: 'Banned By', value: interaction.user.tag, inline: true },
              { name: 'Reason', value: reason, inline: true },
              { name: 'Messages Deleted', value: `${deleteDays} day(s)`, inline: true }
            )
            .setTimestamp();
          
          await modLogChannel.send({ embeds: [logEmbed] });
        }
      }
      
    } catch (error) {
      console.error('Error executing ban command:', error);
      await interaction.editReply({
        content: `There was an error trying to ban the user: ${error.message}`,
        ephemeral: true
      });
    }
  },
};