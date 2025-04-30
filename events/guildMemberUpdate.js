const { Events } = require('discord.js');
require('dotenv').config();
const embedUtils = require('../utils/welcome-embed');

// Get the default role ID from .env
const defaultRoleId = process.env.DEFAULT_ROLE_ID;

module.exports = {
  name: Events.GuildMemberUpdate,
  async execute(oldMember, newMember) {
    try {
      // Check if member went from pending to not pending
      if (oldMember.pending && !newMember.pending) {
        // This means they just completed the membership screening
        
        // Get the role by ID
        const role = newMember.guild.roles.cache.get(defaultRoleId);
        
        if (role) {
          // Add the role to the member
          await newMember.roles.add(role);
          console.log(`AUTOROLE UPDATE: Role ${role.name} assigned to ${newMember.user.tag}.`);
          
        } else {
          console.error(`AUTOROLE UPDATE: Role with ID ${defaultRoleId} not found`);
        }
      }

    } catch (error) {
      console.error(`AUTOROLE UPDATE: Error handling member update for ${newMember.user.tag}:`, error);
    }
  },
};