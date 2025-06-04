const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('suggest')
    .setDescription('Submit a suggestion')
    .addStringOption(option =>
      option.setName('title')
        .setDescription('The title of your suggestion')
        .setRequired(true)
        .setMaxLength(100)
    )
    .addStringOption(option =>
      option.setName('suggestion')
        .setDescription('Your detailed suggestion')
        .setRequired(true)
        .setMaxLength(1000)
    ),

  async execute(interaction) {
    const title = interaction.options.getString('title');
    const suggestion = interaction.options.getString('suggestion');
    
    // Get suggestions channel ID from environment variable
    const suggestionsChannelId = process.env.SUGGESTIONS_CHANNEL_ID;
    
    if (!suggestionsChannelId) {
      return interaction.reply({
        content: '❌ Suggestions channel is not configured! Please contact an administrator.',
        ephemeral: true
      });
    }
    
    // Get the suggestions channel by ID
    const suggestionsChannel = interaction.guild.channels.cache.get(suggestionsChannelId);
    
    if (!suggestionsChannel) {
      return interaction.reply({
        content: '❌ Could not find the configured suggestions channel! Please contact an administrator.',
        ephemeral: true
      });
    }
    
    // Check if the bot has permission to send messages and add reactions in suggestions channel
    if (!suggestionsChannel.permissionsFor(interaction.guild.members.me).has(['SendMessages', 'EmbedLinks', 'AddReactions'])) {
      return interaction.reply({
        content: '❌ Bot does not have permission to send messages or add reactions in the suggestions channel!',
        ephemeral: true
      });
    }
    
    // Create the suggestion embed
    const suggestionEmbed = new EmbedBuilder()
      .setColor('#ff58f8') // Discord blurple color
      .setAuthor({
        name: `${interaction.user.displayName} has submitted a suggestion`,
        iconURL: interaction.user.displayAvatarURL({ dynamic: true })
      })
      .addFields(
        {
          name: `Title: ${title}`,
          value: `Suggestion: ${suggestion}`,
          inline: false
        },
        {
          name: 'Upvotes (%)',
          value: '0.00%',
          inline: false
        }
      )
      .setFooter({
        text: `Suggestion from ${interaction.user.tag}`,
        iconURL: interaction.user.displayAvatarURL({ dynamic: true })
      })
      .setTimestamp();
    
    try {
      // Send the suggestion to the suggestions channel
      const suggestionMessage = await suggestionsChannel.send({
        embeds: [suggestionEmbed]
      });
      
      // Add reactions for voting
      await suggestionMessage.react('👍');
      await suggestionMessage.react('👎');
      
      // Reply to the user
      await interaction.reply({
        content: `✅ Your suggestion has been submitted to <#${suggestionsChannelId}>!`,
        ephemeral: true
      });
      
    } catch (error) {
      console.error('Error sending suggestion:', error);
      await interaction.reply({
        content: '❌ There was an error submitting your suggestion. Please try again.',
        ephemeral: true
      });
    }
  },
};