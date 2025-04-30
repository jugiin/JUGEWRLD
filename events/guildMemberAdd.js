const { Events } = require('discord.js');
require('dotenv').config();
const embedUtils = require('../utils/welcome-embed');

// Get the default role ID from .env
const defaultRoleId = process.env.DEFAULT_ROLE_ID;

module.exports = {
  name: Events.GuildMemberAdd,
  async execute(member) {
    try {
      // Check if the member is pending (hasn't completed membership screening)
      const isPending = member.pending ?? false;
      
      // Only assign the role if the member is NOT pending (has completed screening)
      if (!isPending) {
        // Get the role by ID
        const role = member.guild.roles.cache.get(defaultRoleId);
        
        if (role) {
          // Add the role to the member
          await member.roles.add(role);
          console.log(`AUTOROLE: Role ${role.name} assigned to ${member.user.tag} (screening completed)`);

        } else {
          console.error(`AUTOROLE: Role with ID ${defaultRoleId} not found`);
        }
      } else {
        console.log(`AUTOROLE: NEW MEMBER, ${member.user.tag} pending screening.`);
      }

      // Create a welcome embed using the utility
      const welcomeEmbed = embedUtils.createWelcomeEmbed(member);
            
      // Send the welcome embed to welcome channel
      const welcomeChannelId = process.env.WELCOME_CHANNEL_ID;
      if (welcomeChannelId) {
        const welcomeChannel = member.guild.channels.cache.get(welcomeChannelId);
        if (welcomeChannel) {
          await welcomeChannel.send({content: `<@${member.user.id}>, has joined! 👋`, embeds: [welcomeEmbed] });
        }
      }

    } catch (error) {
      console.error(`AUTOROLE: Error assigning role to ${member.user.tag}:`, error);
    }
  },
};