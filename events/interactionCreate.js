const { Events, MessageFlags, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

module.exports = {
  name: Events.InteractionCreate,
  async execute(interaction) {
    // Handle slash commands
    if (interaction.isChatInputCommand()) {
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
          await interaction.followUp({ content: 'There was an error while executing this command!', flags: MessageFlags.Ephemeral });
        } else {
          await interaction.reply({ content: 'There was an error while executing this command!', flags: MessageFlags.Ephemeral });
        }
      }
    }
    
    // Handle button interactions
    if (interaction.isButton()) {
      // Handle suggestion voting buttons
      if (interaction.customId === 'upvote' || interaction.customId === 'downvote') {
        try {
          await handleSuggestionVote(interaction);
        } catch (error) {
          console.error('Error handling suggestion vote:', error);
          if (interaction.replied || interaction.deferred) {
            await interaction.followUp({ content: 'There was an error processing your vote!', flags: MessageFlags.Ephemeral });
          } else {
            await interaction.reply({ content: 'There was an error processing your vote!', flags: MessageFlags.Ephemeral });
          }
        }
      }
    }
  },
};

async function handleSuggestionVote(interaction) {
  const messageId = interaction.message.id;
  const userId = interaction.user.id;
  
  // Initialize suggestions storage if it doesn't exist
  if (!interaction.client.suggestions) {
    interaction.client.suggestions = new Map();
  }
  
  let suggestionData = interaction.client.suggestions.get(messageId);
  
  // If suggestion data doesn't exist, create it from the embed
  if (!suggestionData) {
    const embed = interaction.message.embeds[0];
    if (!embed || !embed.author) {
      return interaction.reply({
        content: '❌ Could not find suggestion data!',
        flags: MessageFlags.Ephemeral
      });
    }
    
    suggestionData = {
      authorId: null, // We can't recover this from the embed
      title: '',
      suggestion: '',
      upvotes: [],
      downvotes: [],
      status: 'Pending'
    };
    interaction.client.suggestions.set(messageId, suggestionData);
  }
  
  const isUpvote = interaction.customId === 'upvote';
  const { upvotes, downvotes } = suggestionData;
  
  // Remove user from both arrays first
  const upvoteIndex = upvotes.indexOf(userId);
  const downvoteIndex = downvotes.indexOf(userId);
  
  if (upvoteIndex > -1) upvotes.splice(upvoteIndex, 1);
  if (downvoteIndex > -1) downvotes.splice(downvoteIndex, 1);
  
  // Add user to the appropriate array
  if (isUpvote) {
    upvotes.push(userId);
  } else {
    downvotes.push(userId);
  }
  
  // Calculate percentages
  const totalVotes = upvotes.length + downvotes.length;
  const upvotePercentage = totalVotes > 0 ? ((upvotes.length / totalVotes) * 100).toFixed(2) : '0.00';
  
  // Update the embed
  const originalEmbed = interaction.message.embeds[0];
  const updatedEmbed = new EmbedBuilder()
    .setColor(originalEmbed.color)
    .setAuthor({
      name: originalEmbed.author.name,
      iconURL: originalEmbed.author.iconURL
    })
    .addFields(
      {
        name: originalEmbed.fields[0].name,
        value: originalEmbed.fields[0].value,
        inline: false
      },
      {
        name: 'Upvotes (%)',
        value: `${upvotePercentage}%`,
        inline: true
      },
      {
        name: 'Status',
        value: suggestionData.status,
        inline: true
      }
    )
    .setFooter({
      text: originalEmbed.footer?.text || '',
      iconURL: originalEmbed.footer?.iconURL
    })
    .setTimestamp(originalEmbed.timestamp);
  
  // Update the buttons with new counts
  const updatedButtons = new ActionRowBuilder()
    .addComponents(
      new ButtonBuilder()
        .setCustomId('upvote')
        .setLabel(`👍 ${upvotes.length}`)
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId('downvote')
        .setLabel(`👎 ${downvotes.length}`)
        .setStyle(ButtonStyle.Secondary)
    );
  
  await interaction.update({
    embeds: [updatedEmbed],
    components: [updatedButtons]
  });
}