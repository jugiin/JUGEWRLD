const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('purge')
    .setDescription('Delete a specified number of messages from the current channel')
    .addIntegerOption(option => 
      option.setName('amount')
        .setDescription('Number of messages to delete (1-100)')
        .setMinValue(1)
        .setMaxValue(100)
        .setRequired(true))
    .addUserOption(option =>
      option.setName('user')
        .setDescription('Only delete messages from this user (optional)')
        .setRequired(false))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages), // Requires ManageMessages permission
  
  async execute(interaction) {
    // Defer reply as ephemeral to keep the response visible only to the command user
    await interaction.deferReply({ ephemeral: true });
    
    try {
      const amount = interaction.options.getInteger('amount');
      const user = interaction.options.getUser('user');
      const channel = interaction.channel;
      
      // Fetch messages
      const messages = await channel.messages.fetch({ limit: 100 });
      
      let messagesToDelete;
      
      // Filter messages if a user is specified
      if (user) {
        messagesToDelete = Array.from(messages.values())
          .filter(msg => msg.author.id === user.id)
          .slice(0, amount);
      } else {
        messagesToDelete = Array.from(messages.values()).slice(0, amount);
      }
      
      // Check if we have any messages to delete
      if (messagesToDelete.length === 0) {
        return interaction.editReply({
          content: user 
            ? `No recent messages found from ${user.tag} to delete.`
            : 'No messages found to delete.',
          ephemeral: true
        });
      }
      
      // Discord API only allows bulk deletion of messages that are less than 14 days old
      const twoWeeksAgo = Date.now() - (14 * 24 * 60 * 60 * 1000);
      const recentMessages = messagesToDelete.filter(msg => msg.createdTimestamp > twoWeeksAgo);
      const oldMessages = messagesToDelete.filter(msg => msg.createdTimestamp <= twoWeeksAgo);
      
      // Bulk delete recent messages
      if (recentMessages.length > 0) {
        await channel.bulkDelete(recentMessages);
      }
      
      // Delete older messages one by one (if any)
      for (const message of oldMessages) {
        await message.delete().catch(error => {
          console.error(`Failed to delete message ${message.id}:`, error);
        });
      }
      
      // Calculate how many messages were actually deleted
      const deletedCount = recentMessages.length + oldMessages.length;
      
      // Send confirmation
      await interaction.editReply({
        content: user
          ? `Successfully deleted ${deletedCount} message(s) from ${user.tag}.`
          : `Successfully deleted ${deletedCount} message(s).`,
        ephemeral: true
      });
      
    } catch (error) {
      console.error('Error executing purge command:', error);
      await interaction.editReply({
        content: 'There was an error trying to delete messages. Check console for details.',
        ephemeral: true
      });
    }
  },
};