const { Events, EmbedBuilder } = require('discord.js');

// Handler for reaction add
const reactionAdd = {
  name: Events.MessageReactionAdd,
  async execute(reaction, user) {
    await handleReactionChange(reaction, user);
  },
};

// Handler for reaction remove  
const reactionRemove = {
  name: Events.MessageReactionRemove,
  async execute(reaction, user) {
    await handleReactionChange(reaction, user);
  },
};

async function handleReactionChange(reaction, user) {
  // Handle partial reactions
  if (reaction.partial) {
    try {
      await reaction.fetch();
    } catch (error) {
      console.error('Something went wrong when fetching the reaction:', error);
      return;
    }
  }
  
  // Ignore bot reactions
  if (user.bot) return;
  
  // Check if this is in the suggestions channel and has an embed
  const suggestionsChannelId = process.env.SUGGESTIONS_CHANNEL_ID;
  if (reaction.message.channel.id !== suggestionsChannelId) return;
  if (!reaction.message.embeds.length) return;
  
  // Only handle thumbs up/down reactions
  if (reaction.emoji.name !== '👍' && reaction.emoji.name !== '👎') return;
  
  await updateSuggestionPercentage(reaction.message);
}

async function updateSuggestionPercentage(message) {
  try {
    const upvoteReaction = message.reactions.cache.get('👍');
    const downvoteReaction = message.reactions.cache.get('👎');
    
    // Get reaction counts (subtract 1 for bot's reaction)
    const upvotes = upvoteReaction ? Math.max(0, upvoteReaction.count - 1) : 0;
    const downvotes = downvoteReaction ? Math.max(0, downvoteReaction.count - 1) : 0;
    
    // Calculate percentage
    const totalVotes = upvotes + downvotes;
    const upvotePercentage = totalVotes > 0 ? ((upvotes / totalVotes) * 100).toFixed(2) : '0.00';
    
    // Update the embed
    const originalEmbed = message.embeds[0];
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
          inline: false
        }
      )
      .setFooter({
        text: originalEmbed.footer?.text || '',
        iconURL: originalEmbed.footer?.iconURL
      })
      .setTimestamp(originalEmbed.timestamp);
    
    await message.edit({ embeds: [updatedEmbed] });
  } catch (error) {
    console.error('Error updating suggestion percentage:', error);
  }
}

module.exports = { reactionAdd, reactionRemove };