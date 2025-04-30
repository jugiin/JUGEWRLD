const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('unban')
    .setDescription('Unban a user from the server')
    .addStringOption(option => 
      option.setName('userid')
        .setDescription('The ID of the user to unban')
        .setRequired(true))
    .addStringOption(option => 
      option.setName('reason')
        .setDescription('Reason for the unban')
        .setRequired(false))
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers), // Requires Ban Members permission
  
  async execute(interaction) {
    // Defer reply as ephemeral
    await interaction.deferReply({ ephemeral: true });
    
    try {
      const userId = interaction.options.getString('userid');
      const reason = interaction.options.getString('reason') || 'No reason provided';
      
      // Validate that the user ID is a valid format
      if (!/^\d{17,20}$/.test(userId)) {
        return interaction.editReply({
          content: 'Please provide a valid user ID. User IDs are typically 17-20 digit numbers.',
          ephemeral: true
        });
      }
      
      // Fetch ban list to check if the user is actually banned
      const banList = await interaction.guild.bans.fetch();
      const bannedUser = banList.find(ban => ban.user.id === userId);
      
      if (!bannedUser) {
        return interaction.editReply({
          content: `User with ID ${userId} is not banned from this server.`,
          ephemeral: true
        });
      }
      
      // Unban the user
      await interaction.guild.members.unban(userId, `${reason} (Unbanned by ${interaction.user.tag})`);
            
      // Send confirmation to the moderator
      await interaction.editReply({ content: `Successfully unbanned **${bannedUser.user.tag}** (${userId}) from the server.`, ephemeral: true });
      
      // Optional: Try to DM the user about their unban
      try {
        // Fetch the user
        const user = await interaction.client.users.fetch(userId);
        
        // Create unban notification embed
        const unbanEmbed = new EmbedBuilder()
          .setColor('#00FF00')
          .setTitle(`You have been unbanned from ${interaction.guild.name}`)
          .setDescription(`You can now rejoin the server.`)
          .addFields(
            { name: 'Reason', value: reason, inline: true },
            { name: 'Unbanned By', value: interaction.user.tag, inline: true },
            { name: 'Unban Date', value: `<t:${Math.floor(Date.now() / 1000)}:F>`, inline: false }
          )
          .setFooter({ text: `Server ID: ${interaction.guild.id}` })
          .setTimestamp();
        
        await user.send({ embeds: [unbanEmbed] });
        
        // Update the confirmation to indicate a DM was sent
        confirmationEmbed.addFields({
          name: 'DM Notification',
          value: 'Unban notification was sent to the user.',
          inline: false
        });
        
        await interaction.editReply({ embeds: [confirmationEmbed], ephemeral: true });
      } catch (error) {
        // Just log the error - not being able to DM shouldn't stop the command
        console.log(`Could not DM unban notification to ${userId}: ${error.message}`);
      }
      
      // Optional: Log the unban in a mod log channel
      const modLogChannelId = process.env.MOD_LOG_CHANNEL_ID;
      if (modLogChannelId) {
        const modLogChannel = interaction.guild.channels.cache.get(modLogChannelId);
        if (modLogChannel) {
          const logEmbed = new EmbedBuilder()
            .setColor('#00FF00')
            .setTitle('User Unbanned')
            .setDescription(`**${bannedUser.user.tag}** (${userId}) was unbanned from the server.`)
            .addFields(
              { name: 'Unbanned By', value: interaction.user.tag, inline: true },
              { name: 'Reason', value: reason, inline: true },
              { name: 'Previous Ban Reason', value: bannedUser.reason || 'No reason recorded', inline: false }
            )
            .setTimestamp();
          
          await modLogChannel.send({ embeds: [logEmbed] });
        }
      }
      
    } catch (error) {
      console.error('Error executing unban command:', error);
      await interaction.editReply({
        content: `There was an error trying to unban the user: ${error.message}`,
        ephemeral: true
      });
    }
  },
};