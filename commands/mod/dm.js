const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('dm')
    .setDescription('Send a direct message to a user')
    .addUserOption(option => 
      option.setName('user')
        .setDescription('The user to send a DM to')
        .setRequired(true))
    .addStringOption(option => 
      option.setName('message')
        .setDescription('The message to send')
        .setRequired(true))
    .addBooleanOption(option => 
      option.setName('embed')
        .setDescription('Send the message as an embed (default: false)')
        .setRequired(false))
    .addStringOption(option => 
      option.setName('title')
        .setDescription('Title for the embed (if embed is enabled)')
        .setRequired(false))
    .addStringOption(option => 
      option.setName('color')
        .setDescription('Color for the embed (hex code or common color name)')
        .setRequired(false)
        .addChoices(
          { name: 'Red', value: '#FF0000' },
          { name: 'Green', value: '#00FF00' },
          { name: 'Blue', value: '#0000FF' },
          { name: 'Yellow', value: '#FFFF00' },
          { name: 'Purple', value: '#800080' },
          { name: 'Orange', value: '#FFA500' },
          { name: 'Cyan', value: '#00FFFF' },
          { name: 'Pink', value: '#FFC0CB' }
        ))
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers), // Requires Moderate Members permission
  
  async execute(interaction) {
    // Defer reply as ephemeral so only the command user can see it
    await interaction.deferReply({ ephemeral: true });
    
    try {
      const targetUser = interaction.options.getUser('user');
      const message = interaction.options.getString('message');
      const useEmbed = interaction.options.getBoolean('embed') || false;
      const title = interaction.options.getString('title') || 'Message from Server Staff';
      const color = interaction.options.getString('color') || '#ff58f8'; // JUGEWRLD pink by default
      
      // Check if the user exists
      if (!targetUser) {
        return interaction.editReply({
          content: 'Could not find the specified user.',
          ephemeral: true
        });
      }
      
      // Try to send the DM
      try {
        if (useEmbed) {
          // Create an embed message
          const dmEmbed = new EmbedBuilder()
            .setColor(color)
            .setTitle(title)
            .setDescription(message)
            .setFooter({ 
              text: `Sent from ${interaction.guild.name} by ${interaction.user.tag}`,
              iconURL: interaction.guild.iconURL({ dynamic: true })
            })
            .setTimestamp();
          
          await targetUser.send({ embeds: [dmEmbed] });
        } else {
          // Send a regular message
          await targetUser.send(`**Message from ${interaction.user.tag} (${interaction.guild.name}):** ${message}`);
        }
         
        // Send confirmation to the moderator
        await interaction.editReply({ content: `Successfully sent a DM to **${targetUser.tag}**.`, ephemeral: true });
        
        // Optional: Log the DM in a mod log channel
        const modLogChannelId = process.env.MOD_LOG_CHANNEL_ID;
        if (modLogChannelId) {
          const modLogChannel = interaction.guild.channels.cache.get(modLogChannelId);
          if (modLogChannel) {
            const logEmbed = new EmbedBuilder()
              .setColor('#0099FF')
              .setTitle('Direct Message Sent')
              .setDescription(`A DM was sent to **${targetUser.tag}** (${targetUser.id}).`)
              .addFields(
                { name: 'Sent By', value: interaction.user.tag, inline: true },
                { name: 'Message Format', value: useEmbed ? 'Embed' : 'Plain text', inline: true },
                { name: 'Message Content', value: message.length > 1024 ? message.substring(0, 1021) + '...' : message }
              )
              .setTimestamp();
            
            await modLogChannel.send({ embeds: [logEmbed] });
          }
        }
        
      } catch (error) {
        // The user likely has DMs closed or has blocked the bot
        return interaction.editReply({
          content: `Could not send a DM to ${targetUser.tag}. They may have DMs closed or have blocked the bot.`,
          ephemeral: true
        });
      }
      
    } catch (error) {
      console.error('Error executing dm command:', error);
      await interaction.editReply({
        content: `There was an error trying to send the DM: ${error.message}`,
        ephemeral: true
      });
    }
  },
};