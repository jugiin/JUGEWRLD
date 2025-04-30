const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ComponentType } = require('discord.js');

// Emoji options for poll choices
const EMOJI_OPTIONS = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔟'];

module.exports = {
  data: new SlashCommandBuilder()
    .setName('poll')
    .setDescription('Create a poll with up to 10 options')
    .addStringOption(option => 
      option.setName('question')
        .setDescription('The poll question')
        .setRequired(true))
    .addStringOption(option => 
      option.setName('option1')
        .setDescription('Poll option 1')
        .setRequired(true))
    .addStringOption(option => 
      option.setName('option2')
        .setDescription('Poll option 2')
        .setRequired(true))
    .addStringOption(option => 
      option.setName('option3')
        .setDescription('Poll option 3')
        .setRequired(false))
    .addStringOption(option => 
      option.setName('option4')
        .setDescription('Poll option 4')
        .setRequired(false))
    .addStringOption(option => 
      option.setName('option5')
        .setDescription('Poll option 5')
        .setRequired(false))
    .addStringOption(option => 
      option.setName('option6')
        .setDescription('Poll option 6')
        .setRequired(false))
    .addStringOption(option => 
      option.setName('option7')
        .setDescription('Poll option 7')
        .setRequired(false))
    .addStringOption(option => 
      option.setName('option8')
        .setDescription('Poll option 8')
        .setRequired(false))
    .addStringOption(option => 
      option.setName('option9')
        .setDescription('Poll option 9')
        .setRequired(false))
    .addStringOption(option => 
      option.setName('option10')
        .setDescription('Poll option 10')
        .setRequired(false))
    .addBooleanOption(option =>
      option.setName('multiple_votes')
        .setDescription('Allow users to vote for multiple options (default: false)')
        .setRequired(false)),
  
  async execute(interaction) {
    await interaction.deferReply();
    
    try {
      // Get poll question and options
      const question = interaction.options.getString('question');
      const allowMultipleVotes = interaction.options.getBoolean('multiple_votes') || false;
      
      // Collect all provided options
      const options = [];
      for (let i = 1; i <= 10; i++) {
        const option = interaction.options.getString(`option${i}`);
        if (option) options.push(option);
      }
      
      // Store votes
      const votes = new Map();
      for (let i = 0; i < options.length; i++) {
        votes.set(i.toString(), new Set()); // Use a Set to store unique user IDs
      }
      
      // Create the poll embed
      const pollEmbed = new EmbedBuilder()
        .setColor('#0099FF')
        .setTitle('📊 ' + question)
        .setDescription('Vote using the buttons below!')
        .setFooter({ 
          text: `Poll created by ${interaction.user.tag} | ${allowMultipleVotes ? 'Multiple votes allowed' : 'One vote per user'}`,
          iconURL: interaction.user.displayAvatarURL({ dynamic: true })
        })
        .setTimestamp();
      
      // Add options to the embed
      for (let i = 0; i < options.length; i++) {
        pollEmbed.addFields({
          name: `${EMOJI_OPTIONS[i]} Option ${i + 1}`,
          value: options[i],
          inline: false
        });
      }
      
      // Create voting buttons (up to 5 per row, max 2 rows)
      const rows = [];
      let currentRow = new ActionRowBuilder();
      
      for (let i = 0; i < options.length; i++) {
        const button = new ButtonBuilder()
          .setCustomId(`poll_option_${i}`)
          .setLabel(`Option ${i + 1}`)
          .setStyle(ButtonStyle.Primary)
          .setEmoji(EMOJI_OPTIONS[i]);
        
        currentRow.addComponents(button);
        
        // Create a new row after 5 buttons or at the end
        if (currentRow.components.length === 5 || i === options.length - 1) {
          rows.push(currentRow);
          if (i < options.length - 1) {
            currentRow = new ActionRowBuilder();
          }
        }
      }
      
      // Add results button
      const resultsButton = new ButtonBuilder()
        .setCustomId('poll_results')
        .setLabel('Show Results')
        .setStyle(ButtonStyle.Success);
      
      const endPollButton = new ButtonBuilder()
        .setCustomId('poll_end')
        .setLabel('End Poll')
        .setStyle(ButtonStyle.Danger);
      
      // Add control buttons to a separate row
      const controlRow = new ActionRowBuilder().addComponents(resultsButton, endPollButton);
      rows.push(controlRow);
      
      // Send the initial poll message
      const pollMessage = await interaction.editReply({
        embeds: [pollEmbed],
        components: rows
      });
      
      // Create collector for button interactions
      const collector = pollMessage.createMessageComponentCollector({
        componentType: ComponentType.Button,
        time: 24 * 60 * 60 * 1000 // 24 hours
      });
      
      // Handle button clicks
      collector.on('collect', async i => {
        // Verify the user who interacted is in the guild
        if (!i.guild.members.cache.has(i.user.id)) {
          return i.reply({ content: 'You must be in the server to vote!', ephemeral: true });
        }
        
        if (i.customId === 'poll_results') {
          // Show current results
          await showResults(i, votes, options, question, interaction.user);
          return;
        }
        
        if (i.customId === 'poll_end') {
          // Only allow the poll creator or admins to end the poll
          if (i.user.id !== interaction.user.id && !i.member.permissions.has('ADMINISTRATOR')) {
            return i.reply({ content: 'Only the poll creator or administrators can end this poll.', ephemeral: true });
          }
          
          // End the poll
          collector.stop('ended');
          return;
        }
        
        // Handle voting
        const optionId = i.customId.split('_')[2];
        
        // Check if user has already voted (if multiple votes aren't allowed)
        if (!allowMultipleVotes) {
          let hasVoted = false;
          for (const [, voters] of votes) {
            if (voters.has(i.user.id)) {
              hasVoted = true;
              break;
            }
          }
          
          if (hasVoted) {
            // Remove previous vote
            for (const [option, voters] of votes) {
              if (voters.has(i.user.id)) {
                voters.delete(i.user.id);
              }
            }
          }
        }
        
        // Add the vote
        votes.get(optionId).add(i.user.id);
        
        // Acknowledge the vote
        await i.reply({ 
          content: `Your vote for "${options[optionId]}" has been recorded.`, 
          ephemeral: true 
        });
        
        // Update the embed with new vote counts
        const updatedEmbed = updatePollEmbed(pollEmbed, votes, options);
        await interaction.editReply({
          embeds: [updatedEmbed],
          components: rows
        });
      });
      
      // When the collector ends (times out or is manually ended)
      collector.on('end', async (collected, reason) => {
        // Update the embed with final results
        const finalEmbed = updatePollEmbed(pollEmbed, votes, options);
        
        // Modify the embed to show it's ended
        finalEmbed.setColor('#808080')
          .setTitle(`📊 ${question} [ENDED]`)
          .setDescription('This poll has ended. Final results:');
        
        // Disable all buttons
        const disabledRows = rows.map(row => {
          const newRow = new ActionRowBuilder();
          row.components.forEach(component => {
            const newButton = ButtonBuilder.from(component).setDisabled(true);
            newRow.addComponents(newButton);
          });
          return newRow;
        });
        
        // Update the message with final results
        await interaction.editReply({
          embeds: [finalEmbed],
          components: disabledRows
        });
        
        // Announce the winner(s)
        const winners = determineWinners(votes);
        let winnerText = '';
        
        if (winners.length === 0) {
          winnerText = 'No votes were cast in this poll.';
        } else if (winners.length === 1) {
          winnerText = `The winning option is: **${options[winners[0]]}** with ${votes.get(winners[0]).size} vote(s)!`;
        } else {
          const winnerOptions = winners.map(w => `**${options[w]}**`).join(' and ');
          winnerText = `There is a tie between ${winnerOptions} with ${votes.get(winners[0]).size} vote(s) each!`;
        }
        
        // Send the winner announcement
        if (reason === 'ended') {
          await interaction.followUp({
            content: `The poll has ended! ${winnerText}`,
            allowedMentions: { parse: [] } // Prevent mentions
          });
        }
      });
      
      // Helper function to update the poll embed with current votes
      function updatePollEmbed(embed, votes, options) {
        const newEmbed = EmbedBuilder.from(embed);
        
        // Clear existing fields
        newEmbed.setFields([]);
        
        // Add updated fields with vote counts
        for (let i = 0; i < options.length; i++) {
          const voteCount = votes.get(i.toString()).size;
          newEmbed.addFields({
            name: `${EMOJI_OPTIONS[i]} Option ${i + 1} (${voteCount} vote${voteCount !== 1 ? 's' : ''})`,
            value: options[i],
            inline: false
          });
        }
        
        return newEmbed;
      }
      
      // Helper function to determine winners
      function determineWinners(votes) {
        let maxVotes = 0;
        let winners = [];
        
        for (const [option, voters] of votes) {
          const voteCount = voters.size;
          
          if (voteCount > maxVotes) {
            maxVotes = voteCount;
            winners = [option];
          } else if (voteCount === maxVotes && voteCount > 0) {
            winners.push(option);
          }
        }
        
        return winners;
      }
      
      // Helper function to show results to a user
      async function showResults(interaction, votes, options, question, pollCreator) {
        // Create results embed
        const resultsEmbed = new EmbedBuilder()
          .setColor('#00FF00')
          .setTitle(`Poll Results: ${question}`)
          .setDescription('Current voting results:')
          .setFooter({ 
            text: `Poll created by ${pollCreator.tag}`,
            iconURL: pollCreator.displayAvatarURL({ dynamic: true })
          })
          .setTimestamp();
        
        // Calculate total votes
        let totalVotes = 0;
        const voteCounts = [];
        
        for (let i = 0; i < options.length; i++) {
          const count = votes.get(i.toString()).size;
          totalVotes += count;
          voteCounts.push({ option: i, count });
        }
        
        // Sort options by vote count (highest first)
        voteCounts.sort((a, b) => b.count - a.count);
        
        // Add each option with vote count and percentage
        for (const { option, count } of voteCounts) {
          const percentage = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
          const progressBar = createProgressBar(percentage);
          
          resultsEmbed.addFields({
            name: options[option],
            value: `${count} vote${count !== 1 ? 's' : ''} (${percentage}%)\n${progressBar}`,
            inline: false
          });
        }
        
        // Add total votes
        resultsEmbed.addFields({
          name: 'Total Votes',
          value: `${totalVotes} vote${totalVotes !== 1 ? 's' : ''}`,
          inline: false
        });
        
        // Reply with results (only visible to the user who clicked)
        await interaction.reply({
          embeds: [resultsEmbed],
          ephemeral: true
        });
      }
      
      // Helper function to create a visual progress bar
      function createProgressBar(percentage) {
        const filledBlocks = Math.round(percentage / 10);
        const emptyBlocks = 10 - filledBlocks;
        
        return '█'.repeat(filledBlocks) + '░'.repeat(emptyBlocks);
      }
      
    } catch (error) {
      console.error('Error executing poll command:', error);
      
      // Handle any interaction errors
      if (interaction.replied || interaction.deferred) {
        await interaction.followUp({
          content: 'There was an error creating the poll. Please try again.',
          ephemeral: true
        });
      } else {
        await interaction.reply({
          content: 'There was an error creating the poll. Please try again.',
          ephemeral: true
        });
      }
    }
  },
};