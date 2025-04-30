const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');

// Muted role ID
const MUTED_ROLE_ID = '1264608859461521452';
// Default role to give to unmuted users
const DEFAULT_ROLE_ID = '1264666176152273078'; 

module.exports = {
  data: new SlashCommandBuilder()
    .setName('unmute')
    .setDescription('Unmute a user by removing the muted role and restoring their roles')
    .addUserOption(option => 
      option.setName('user')
        .setDescription('The user to unmute')
        .setRequired(true))
    .addStringOption(option => 
      option.setName('reason')
        .setDescription('Reason for the unmute')
        .setRequired(false))
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers), // Requires Moderate Members permission
  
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
      
      // Check if the user actually has the muted role
      if (!targetMember.roles.cache.has(MUTED_ROLE_ID)) {
        return interaction.editReply({
          content: `${targetUser.tag} is not currently muted.`,
          ephemeral: true
        });
      }
      
      // Check if the bot has permission to manage roles
      if (!interaction.guild.members.me.permissions.has(PermissionFlagsBits.ManageRoles)) {
        return interaction.editReply({
          content: `I don't have permission to manage roles in this server.`,
          ephemeral: true
        });
      }
      
      // Check if the muted role is higher than the bot's highest role
      const mutedRole = interaction.guild.roles.cache.get(MUTED_ROLE_ID);
      if (mutedRole && interaction.guild.members.me.roles.highest.position <= mutedRole.position) {
        return interaction.editReply({
          content: `I cannot unmute this user because the muted role is higher than or equal to my highest role.`,
          ephemeral: true
        });
      }
      
      // Check if the command user has permission to unmute the target
      if (interaction.member.roles.highest.position <= targetMember.roles.highest.position) {
        return interaction.editReply({
          content: `You cannot unmute ${targetUser.tag} as they have an equal or higher role than you.`,
          ephemeral: true
        });
      }
      
      // 1. Create unmute embed to DM to the user
      const unmuteEmbed = new EmbedBuilder()
        .setColor('#00FF00')
        .setTitle(`You have been unmuted in ${interaction.guild.name}`)
        .setDescription(`You can now send messages in the server again.`)
        .addFields(
          { name: 'Reason', value: reason, inline: true },
          { name: 'Unmuted By', value: interaction.user.tag, inline: true },
          { name: 'Unmute Date', value: `<t:${Math.floor(Date.now() / 1000)}:F>`, inline: false }
        )
        .setFooter({ text: `Server ID: ${interaction.guild.id}` })
        .setTimestamp();
      
      // Try to DM the user about their unmute
      try {
        await targetUser.send({ embeds: [unmuteEmbed] });
      } catch (error) {
        console.log(`Could not DM unmute notification to ${targetUser.tag}: ${error.message}`);
      }
      
      // 2. Remove the muted role
      await targetMember.roles.remove(MUTED_ROLE_ID);
      
      // 3. Restore roles - add the default role
      let restoredRoleNames = [];
      
      try {
        // OPTION 1: Add a default role that all unmuted users should get
        if (DEFAULT_ROLE_ID && DEFAULT_ROLE_ID !== '1234567890123456789') {
          const defaultRole = interaction.guild.roles.cache.get(DEFAULT_ROLE_ID);
          if (defaultRole) {
            await targetMember.roles.add(defaultRole);
            restoredRoleNames.push(defaultRole.name);
          } else {
            console.log(`Default role with ID ${DEFAULT_ROLE_ID} not found`);
          }
        }
         
      } catch (error) {
        console.error('Error restoring roles:', error);
      }
      
      // 5. Send confirmation to the moderator
      await interaction.editReply({ content: `Successfully unmuted **${targetUser.tag}** in the server.`, ephemeral: true });
      
      // 6. Optional: Log the unmute in a mod log channel
      const modLogChannelId = process.env.MOD_LOG_CHANNEL_ID;
      if (modLogChannelId) {
        const modLogChannel = interaction.guild.channels.cache.get(modLogChannelId);
        if (modLogChannel) {
          const logEmbed = new EmbedBuilder()
            .setColor('#00FF00')
            .setTitle('User Unmuted')
            .setDescription(`**${targetUser.tag}** (${targetUser.id}) was unmuted in the server.`)
            .addFields(
              { name: 'Unmuted By', value: interaction.user.tag, inline: true },
              { name: 'Reason', value: reason, inline: true },
              { name: 'Roles Restored', value: restoredRoleNames.length > 0 
                ? restoredRoleNames.join(', ') 
                : 'None', 
                inline: false 
              }
            )
            .setTimestamp();
          
          await modLogChannel.send({ embeds: [logEmbed] });
        }
      }
      
    } catch (error) {
      console.error('Error executing unmute command:', error);
      await interaction.editReply({
        content: `There was an error trying to unmute the user: ${error.message}`,
        ephemeral: true
      });
    }
  },
};