const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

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
   
    // Check if the bot has permission to send messages and embed links in suggestions channel
    if (!suggestionsChannel.permissionsFor(interaction.guild.members.me).has(['SendMessages', 'EmbedLinks'])) {
      return interaction.reply({
        content: '❌ Bot does not have permission to send messages or embed links in the suggestions channel!',
        ephemeral: true
      });
    }
   
    // Create the suggestion embed
    const suggestionEmbed = new EmbedBuilder()
      .setColor('#ff58f8') // JUGEWRLD Embed colour
      .setAuthor({
        name: `${interaction.user.displayName} has made a suggestion!`,
        iconURL: interaction.user.displayAvatarURL({ dynamic: true })
      })
      .setTitle(`${title}`)
      .setDescription(`${suggestion}`)
      .addFields(
        {
          name: 'Upvotes',
          value: '0',
          inline: true
        },
        {
          name: 'Downvotes',
          value: '0',
          inline: true
        },
        {
          name: 'Percentage',
          value: '0.00%',
          inline: true
        }
      )
      .setFooter({
        text: `Suggestion from ${interaction.user.tag}`,
        iconURL: interaction.user.displayAvatarURL({ dynamic: true })
      })
      .setTimestamp();
   
    // Create buttons for voting
    const voteButtons = new ActionRowBuilder()
      .addComponents(
        new ButtonBuilder()
          .setCustomId(`upvote_${Date.now()}`)
          .setLabel('👍 Upvote')
          .setStyle(ButtonStyle.Success),
        new ButtonBuilder()
          .setCustomId(`downvote_${Date.now()}`)
          .setLabel('👎 Downvote')
          .setStyle(ButtonStyle.Danger)
      );
   
    try {
      // Send the suggestion to the suggestions channel
      const suggestionMessage = await suggestionsChannel.send({
        embeds: [suggestionEmbed],
        components: [voteButtons]
      });
     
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