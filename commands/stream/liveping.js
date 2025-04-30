const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const axios = require('axios');
require('dotenv').config();

// Get environment variables
const twitchClientID = process.env.TWITCH_CLIENT_ID;
const twitchSecret = process.env.TWITCH_SECRET;
const twitchStreamer = process.env.STREAMER_NAME;
const pfpLink = process.env.JUGIN_PFP_LINK;

// Variable to store the Twitch access token
let twitchToken = null;

/**
 * Gets a new OAuth token from Twitch
 * @returns {Promise<string>} The access token
 */
async function getTwitchToken() {
  try {
    const response = await axios.post(
      `https://id.twitch.tv/oauth2/token?client_id=${twitchClientID}&client_secret=${twitchSecret}&grant_type=client_credentials`
    );
    return response.data.access_token;
  } catch (error) {
    console.error('Error getting Twitch token:', error);
    throw new Error('Failed to get Twitch authorization token');
  }
}

/**
 * Check if a Twitch streamer is live
 * @param {string} streamerName - The Twitch username to check
 * @param {string} clientId - Twitch API client ID
 * @param {string} token - Twitch API access token
 * @returns {Promise<{isLive: boolean, streamData: object|null, error: string|null}>}
 */
async function checkStreamStatus(streamerName, clientId, token) {
  try {
    // Get current stream status from Twitch API
    const response = await axios.get(`https://api.twitch.tv/helix/streams?user_login=${streamerName}`, {
      headers: {
        'Client-ID': clientId,
        'Authorization': `Bearer ${token}`
      }
    });

    // Process the response
    const result = {
      isLive: false,
      streamData: null,
      error: null
    };

    if (response.data.data.length > 0) {
      // Stream is live
      result.isLive = true;
      result.streamData = response.data.data[0];
    }

    return result;
  } catch (error) {
    console.error('Error checking stream status:', error.message);
    
    // Check if the error is due to an invalid token
    if (error.response && (error.response.status === 401 || error.response.status === 403)) {
      return {
        isLive: false,
        streamData: null,
        error: 'Invalid token'
      };
    }
    
    return {
      isLive: false,
      streamData: null,
      error: error.message
    };
  }
}

/**
 * Send a live notification
 * @param {object} streamInfo - The stream data from Twitch API
 * @param {object} interaction - The Discord interaction object
 */
async function sendLiveNotification(streamInfo, interaction) {
  const streamUrl = `https://twitch.tv/${twitchStreamer}`;
  const discordChannelID = process.env.DISCORD_CHANNEL_ID;
  
  const twitchLiveEmbed = new EmbedBuilder()
		.setColor('#ff58f8')
		.setTitle(`${streamInfo.title || 'No title available'}`)
		.setURL(streamUrl)
		.setThumbnail(pfpLink)
		.addFields(
				{name: 'Category:', value: `\`${streamInfo.game_name || 'No category available'}\``, inline: true},
				{name: 'Viewers:', value: `\`${streamInfo.viewer_count || 'No views available'}\``, inline: true},
		)
		.setImage(`https://static-cdn.jtvnw.net/previews-ttv/live_user_${twitchStreamer}-1920x1080.jpg`);
  
  // Create a button that links to the stream
  const row = new ActionRowBuilder()
    .addComponents(
      new ButtonBuilder()
        .setLabel('Watch Stream')
        .setStyle(ButtonStyle.Link)
        .setURL(streamUrl)
        .setEmoji('🔴')
    );
  
  // Get the channel from client
  const channel = interaction.client.channels.cache.get(discordChannelID);
  
  if (channel) {
    // Send to the specified channel instead of replying to interaction
    await channel.send({
      content: `YOO @everyone, LOCK IN GANG! **Jugin** MIGHT be live rn:bangbang: \n ⬇⬇⬇`,
      embeds: [twitchLiveEmbed],
      components: [row]
    });
    
    // Let the user know notification was sent
    await interaction.editReply(`Live notification sent to <#${discordChannelID}>!`);
  } else {
    // Channel not found
    await interaction.editReply(`Error: Could not find channel with ID ${discordChannelID}`);
  }
}

//export the slash command
module.exports = {
  data: new SlashCommandBuilder()
    .setName('liveping')
    .setDescription('Checks if streamer is live and sends a notification if true.'),
  
  async execute(interaction) {
    await interaction.deferReply(); // Defer the reply with ephemeral flag so only command user sees it
    
    try {
      // First, ensure we have a valid Twitch token
      if (!twitchToken) {
        twitchToken = await getTwitchToken();
      }
      
      // Check if the streamer is live
      const streamStatus = await checkStreamStatus(twitchStreamer, twitchClientID, twitchToken);
      
      if (streamStatus.error === 'Invalid token') {
        // Token might have expired, get a new one and try again
        twitchToken = await getTwitchToken();
        const retryStatus = await checkStreamStatus(twitchStreamer, twitchClientID, twitchToken);
        
        if (retryStatus.error) {
          return await interaction.editReply(`Error checking stream status: ${retryStatus.error}`);
        }
        
        // Continue with the retry status
        if (retryStatus.isLive) {
          await sendLiveNotification(retryStatus.streamData, interaction);
          return;
        } else {
          return await interaction.editReply(`${twitchStreamer} is currently offline.`);
        }
      }
      
      if (streamStatus.error) {
        return await interaction.editReply(`Error checking stream status: ${streamStatus.error}`);
      }
      
      if (streamStatus.isLive) {
        await sendLiveNotification(streamStatus.streamData, interaction);
      } else {
        await interaction.editReply(`${twitchStreamer} is currently offline.`);
      }
      
    } catch (error) {
      console.error('Error in checklive command:', error);
      await interaction.editReply('An error occurred while checking the stream status.');
    }
  },
};