const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('kick')
    .setDescription('Kick a user from the server')
    .addUserOption(option => 
      option.setName('user')
        .setDescription('The user to kick')
        .setRequired(true))
    .addStringOption(option => 
      option.setName('reason')
        .setDescription('Reason for the kick')
        .setRequired(false))
    .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers), // Requires Kick Members permission
  
  async execute(interaction) {
    // Defer reply as ephemeral
    await interaction.deferReply({ ephemeral: true });
    
    try {
      const targetUser = interaction.options.getUser('user');
      const reason = interaction.options.getString('reason') || 'No reason provided';
      
      // Get the target as a GuildMember
      const targetMember = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
      
      if (!targetMember) {
        return interaction.editReply({
          content: `Could not find user ${targetUser.tag} in this server.`,
          ephemeral: true
        });
      }
      
      // Check if the user can be kicked (bot permissions and role hierarchy)
      if (!targetMember.kickable) {
        return interaction.editReply({
          content: `I cannot kick ${targetUser.tag}. They may have a higher role than me or I lack permissions.`,
          ephemeral: true
        });
      }
      
      // Check if the command user is trying to kick someone with a higher role
      if (interaction.member.roles.highest.position <= targetMember.roles.highest.position) {
        return interaction.editReply({
          content: `You cannot kick ${targetUser.tag} as they have an equal or higher role than you.`,
          ephemeral: true
        });
      }
      
      // Create kick embed to DM to the user
      const kickEmbed = new EmbedBuilder()
        .setColor('#FF9900')
        .setTitle(`You have been kicked from ${interaction.guild.name}`)
        .setDescription(`**Reason:** ${reason}`)
        .addFields(
          { name: 'Kicked By', value: interaction.user.tag, inline: true },
          { name: 'Kick Date', value: `<t:${Math.floor(Date.now() / 1000)}:F>`, inline: true },
        )
        .setFooter({ text: `Server ID: ${interaction.guild.id}` })
        .setTimestamp();
      
      // Try to DM the user before kicking them
      try {
        await targetUser.send({ embeds: [kickEmbed] });
      } catch (error) {
        // If we can't DM them, just note it in the response
        console.log(`Could not DM kick notification to ${targetUser.tag}: ${error.message}`);
      }
      
      // Kick the user
      await targetMember.kick(`${reason} (Kicked by ${interaction.user.tag})`);
      
      // Send confirmation to the moderator
      await interaction.editReply({ content: `Successfully kicked **${targetUser.tag}** from the server.`, ephemeral: true });
      
      // Optional: Log the kick in a mod log channel
      const modLogChannelId = process.env.MOD_LOG_CHANNEL_ID;
      if (modLogChannelId) {
        const modLogChannel = interaction.guild.channels.cache.get(modLogChannelId);
        if (modLogChannel) {
          const logEmbed = new EmbedBuilder()
            .setColor('#FF9900')
            .setTitle('User Kicked')
            .setDescription(`**${targetUser.tag}** (${targetUser.id}) was kicked from the server.`)
            .addFields(
              { name: 'Kicked By', value: interaction.user.tag, inline: true },
              { name: 'Reason', value: reason, inline: true }
            )
            .setTimestamp();
          
          await modLogChannel.send({ embeds: [logEmbed] });
        }
      }
      
    } catch (error) {
      console.error('Error executing kick command:', error);
      await interaction.editReply({
        content: `There was an error trying to kick the user: ${error.message}`,
        ephemeral: true
      });
    }
  },
};