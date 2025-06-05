const { Events, MessageFlags, EmbedBuilder } = require('discord.js');

// Store votes in memory (consider using a database for persistence)
const votes = new Map(); // Format: messageId -> { upvotes: Set, downvotes: Set }

// Function to handle role assignment
async function handleRoleAssignment(interaction) {
  const roleId = interaction.customId.replace('role_', '');
  const role = interaction.guild.roles.cache.get(roleId);
  
  if (!role) {
    return interaction.reply({
      content: '❌ Role not found! The role may have been deleted.',
      ephemeral: true
    });
  }
  
  const member = interaction.member;
  
  try {
    if (member.roles.cache.has(roleId)) {
      // Remove role
      await member.roles.remove(role);
      await interaction.reply({
        content: `✅ Removed the **${role.name}** role!`,
        ephemeral: true
      });
    } else {
      // Add role
      await member.roles.add(role);
      await interaction.reply({
        content: `✅ Added the **${role.name}** role!`,
        ephemeral: true
      });
    }
  } catch (error) {
    console.error('Error assigning role:', error);
    await interaction.reply({
      content: '❌ Failed to assign role! I may not have permission or the role is higher than mine.',
      ephemeral: true
    });
  }
}

// Function to handle suggestion voting
async function handleSuggestionVote(interaction) {
  const messageId = interaction.message.id;
  const userId = interaction.user.id;
  const isUpvote = interaction.customId.startsWith('upvote_');
  
  // Initialize votes for this message if not exists
  if (!votes.has(messageId)) {
    votes.set(messageId, { upvotes: new Set(), downvotes: new Set() });
  }
  
  const messageVotes = votes.get(messageId);
  
  // Check if user already voted
  const hasUpvoted = messageVotes.upvotes.has(userId);
  const hasDownvoted = messageVotes.downvotes.has(userId);
  
  let responseMessage = '';
  
  if (isUpvote) {
    if (hasUpvoted) {
      // Remove upvote
      messageVotes.upvotes.delete(userId);
      responseMessage = '👍 Upvote removed!';
    } else {
      // Add upvote, remove downvote if exists
      messageVotes.upvotes.add(userId);
      messageVotes.downvotes.delete(userId);
      responseMessage = '👍 Upvoted!';
    }
  } else {
    if (hasDownvoted) {
      // Remove downvote
      messageVotes.downvotes.delete(userId);
      responseMessage = '👎 Downvote removed!';
    } else {
      // Add downvote, remove upvote if exists
      messageVotes.downvotes.add(userId);
      messageVotes.upvotes.delete(userId);
      responseMessage = '👎 Downvoted!';
    }
  }
  
  // Calculate vote counts and percentage
  const upvoteCount = messageVotes.upvotes.size;
  const downvoteCount = messageVotes.downvotes.size;
  const totalVotes = upvoteCount + downvoteCount;
  const percentage = totalVotes > 0 ? ((upvoteCount / totalVotes) * 100).toFixed(2) : '0.00';
  
  // Update the embed
  const originalEmbed = interaction.message.embeds[0];
  const updatedEmbed = new EmbedBuilder()
    .setColor(originalEmbed.color)
    .setAuthor(originalEmbed.author)
    .setTitle(originalEmbed.title)
    .setDescription(originalEmbed.description)
    .addFields(
      {
        name: 'Upvotes',
        value: upvoteCount.toString(),
        inline: true
      },
      {
        name: 'Downvotes',
        value: downvoteCount.toString(),
        inline: true
      },
      {
        name: 'Percentage',
        value: `${percentage}%`,
        inline: true
      }
    )
    .setFooter(originalEmbed.footer)
    .setTimestamp(new Date(originalEmbed.timestamp));
  
  // Update the message
  await interaction.update({
    embeds: [updatedEmbed],
    components: interaction.message.components
  });
  
  // Send ephemeral response
  await interaction.followUp({
    content: responseMessage,
    ephemeral: true
  });
}

module.exports = {
  name: Events.InteractionCreate,
  async execute(interaction) {
    // Handle button interactions
    if (interaction.isButton()) {
      try {
        // Handle role assignment buttons
        if (interaction.customId.startsWith('role_')) {
          await handleRoleAssignment(interaction);
          return;
        }
        
        // Handle suggestion votes
        if (interaction.customId.startsWith('upvote_') || interaction.customId.startsWith('downvote_')) {
          await handleSuggestionVote(interaction);
          return;
        }
        
        // Add other button handlers here if needed
        
      } catch (error) {
        console.error('Error handling button interaction:', error);
        if (interaction.replied || interaction.deferred) {
          await interaction.followUp({ 
            content: 'There was an error processing your vote!', 
            flags: MessageFlags.Ephemeral 
          });
        } else {
          await interaction.reply({ 
            content: 'There was an error processing your vote!', 
            flags: MessageFlags.Ephemeral 
          });
        }
      }
      return;
    }
    
    // Handle slash commands
    if (!interaction.isChatInputCommand()) return;
   
    const command = interaction.client.commands.get(interaction.commandName);
    if (!command) {
      console.error(`No command matching ${interaction.commandName} was found.`);
      return;
    }
   
    try {
      await command.execute(interaction);
    } catch (error) {
      console.error(error);
      if (interaction.replied || interaction.deferred) {
        await interaction.followUp({ 
          content: 'There was an error while executing this command!', 
          flags: MessageFlags.Ephemeral 
        });
      } else {
        await interaction.reply({ 
          content: 'There was an error while executing this command!', 
          flags: MessageFlags.Ephemeral 
        });
      }
    }
  },
};