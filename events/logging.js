const { EmbedBuilder, AuditLogEvent } = require('discord.js');

// Configuration
const LOG_CHANNEL_ID = process.env.MOD_LOG_CHANNEL_ID; // Replace with your log channel ID

// Helper function to get log channel
async function getLogChannel(guild) {
    return guild.channels.cache.get(LOG_CHANNEL_ID);
}

module.exports = (client) => {
    // Message Edit Logging
    client.on('messageUpdate', async (oldMessage, newMessage) => {
        // Ignore bot messages, embeds, and non-content changes
        if (newMessage.author.bot || !oldMessage.content || !newMessage.content) return;
        if (oldMessage.content === newMessage.content) return;

        const logChannel = await getLogChannel(newMessage.guild);
        if (!logChannel) return;

        const embed = new EmbedBuilder()
            .setColor('#FFA500') // Orange for edits
            .setTitle('📝 Message Edited')
            .addFields(
                { name: 'Author', value: `${newMessage.author.tag} (${newMessage.author.id})`, inline: true },
                { name: 'Channel', value: `${newMessage.channel}`, inline: true },
                { name: 'Jump to Message', value: `[Click Here](${newMessage.url})`, inline: true },
                { name: 'Before', value: oldMessage.content.length > 1024 ? oldMessage.content.substring(0, 1021) + '...' : oldMessage.content },
                { name: 'After', value: newMessage.content.length > 1024 ? newMessage.content.substring(0, 1021) + '...' : newMessage.content }
            )
            .setTimestamp()
            .setFooter({ text: `Message ID: ${newMessage.id}` });

        logChannel.send({ embeds: [embed] });
    });

    // Message Delete Logging
    client.on('messageDelete', async (message) => {
        if (message.author?.bot) return;
        if (!message.content && !message.attachments.size && !message.embeds.length) return;

        const logChannel = await getLogChannel(message.guild);
        if (!logChannel) return;

        const embed = new EmbedBuilder()
            .setColor('#FF0000') // Red for deletions
            .setTitle('🗑️ Message Deleted')
            .addFields(
                { name: 'Author', value: message.author ? `${message.author.tag} (${message.author.id})` : 'Unknown User', inline: true },
                { name: 'Channel', value: `${message.channel}`, inline: true },
                { name: 'Deleted At', value: `<t:${Math.floor(Date.now() / 1000)}:R>`, inline: true }
            )
            .setTimestamp()
            .setFooter({ text: `Message ID: ${message.id}` });

        if (message.content) {
            embed.addFields({ 
                name: 'Content', 
                value: message.content.length > 1024 ? message.content.substring(0, 1021) + '...' : message.content 
            });
        }

        if (message.attachments.size > 0) {
            const attachments = message.attachments.map(att => `${att.name} (${att.size} bytes)`).join('\n');
            embed.addFields({ name: 'Attachments', value: attachments.length > 1024 ? attachments.substring(0, 1021) + '...' : attachments });
        }

        if (message.embeds.length > 0) {
            embed.addFields({ name: 'Embeds', value: `${message.embeds.length} embed(s)` });
        }

        logChannel.send({ embeds: [embed] });
    });

    // Bulk Message Delete Logging
    client.on('messageDeleteBulk', async (messages, channel) => {
        const logChannel = await getLogChannel(channel.guild);
        if (!logChannel) return;

        const embed = new EmbedBuilder()
            .setColor('#8B0000') // Dark red for bulk deletions
            .setTitle('🗑️ Bulk Message Delete')
            .addFields(
                { name: 'Channel', value: `${channel}`, inline: true },
                { name: 'Messages Deleted', value: messages.size.toString(), inline: true },
                { name: 'Deleted At', value: `<t:${Math.floor(Date.now() / 1000)}:R>`, inline: true }
            )
            .setTimestamp()
            .setFooter({ text: 'Bulk Delete Event' });

        // Show some of the deleted messages if available
        const messageList = messages
            .filter(msg => msg.content || msg.attachments.size > 0)
            .first(5)
            .map(msg => `**${msg.author?.tag || 'Unknown'}:** ${msg.content || '[Attachment]'}`)
            .join('\n');

        if (messageList) {
            embed.addFields({ 
                name: 'Sample Messages', 
                value: messageList.length > 1024 ? messageList.substring(0, 1021) + '...' : messageList 
            });
        }

        logChannel.send({ embeds: [embed] });
    });

    // Member Leave Logging (excluding kicks/bans which you already handle)
    client.on('guildMemberRemove', async (member) => {
        const logChannel = await getLogChannel(member.guild);
        if (!logChannel) return;

        // Check if it was a kick or ban (skip if so, since you handle those)
        try {
            const kickLogs = await member.guild.fetchAuditLogs({
                type: AuditLogEvent.MemberKick,
                limit: 1
            });
            const banLogs = await member.guild.fetchAuditLogs({
                type: AuditLogEvent.MemberBanAdd,
                limit: 1
            });
            
            const kickLog = kickLogs.entries.first();
            const banLog = banLogs.entries.first();
            
            // Skip if this was a recent kick or ban (your commands handle these)
            if ((kickLog && kickLog.target.id === member.id && Date.now() - kickLog.createdTimestamp < 10000) ||
                (banLog && banLog.target.id === member.id && Date.now() - banLog.createdTimestamp < 10000)) {
                return;
            }
        } catch (error) {
            // Continue with logging if audit log check fails
        }

        const embed = new EmbedBuilder()
            .setColor('#FF0000') // Red for leaves
            .setTitle('📤 Member Left')
            .addFields(
                { name: 'User', value: `${member.user.tag} (${member.user.id})`, inline: true },
                { name: 'Joined Server', value: member.joinedAt ? `<t:${Math.floor(member.joinedTimestamp / 1000)}:R>` : 'Unknown', inline: true },
                { name: 'Member Count', value: member.guild.memberCount.toString(), inline: true }
            )
            .setThumbnail(member.user.displayAvatarURL())
            .setTimestamp()
            .setFooter({ text: 'Member Left' });

        // Show their roles if they had any
        if (member.roles.cache.size > 1) { // More than @everyone
            const roles = member.roles.cache
                .filter(role => role.id !== member.guild.id)
                .map(role => role.name)
                .join(', ');
            embed.addFields({ name: 'Roles', value: roles.length > 1024 ? roles.substring(0, 1021) + '...' : roles });
        }

        logChannel.send({ embeds: [embed] });
    });

    // Role Update Logging
    client.on('guildMemberUpdate', async (oldMember, newMember) => {
        const logChannel = await getLogChannel(newMember.guild);
        if (!logChannel) return;

        // Check for role changes
        const oldRoles = oldMember.roles.cache;
        const newRoles = newMember.roles.cache;
        
        const addedRoles = newRoles.filter(role => !oldRoles.has(role.id));
        const removedRoles = oldRoles.filter(role => !newRoles.has(role.id));
        
        // Check for nickname changes
        const nicknameChanged = oldMember.nickname !== newMember.nickname;
        
        if (addedRoles.size === 0 && removedRoles.size === 0 && !nicknameChanged) return;

        const embed = new EmbedBuilder()
            .setColor('#0099FF') // Blue for member updates
            .setTitle('👤 Member Updated')
            .addFields(
                { name: 'User', value: `${newMember.user.tag} (${newMember.user.id})`, inline: true }
            )
            .setThumbnail(newMember.user.displayAvatarURL())
            .setTimestamp()
            .setFooter({ text: 'Member Updated' });

        if (addedRoles.size > 0) {
            embed.addFields({ 
                name: '➕ Roles Added', 
                value: addedRoles.map(role => role.name).join(', '), 
                inline: false 
            });
        }
        
        if (removedRoles.size > 0) {
            embed.addFields({ 
                name: '➖ Roles Removed', 
                value: removedRoles.map(role => role.name).join(', '), 
                inline: false 
            });
        }

        if (nicknameChanged) {
            embed.addFields({
                name: '📝 Nickname Changed',
                value: `**Before:** ${oldMember.nickname || 'None'}\n**After:** ${newMember.nickname || 'None'}`,
                inline: false
            });
        }

        logChannel.send({ embeds: [embed] });
    });

    // Channel Create/Delete/Update Logging
    client.on('channelCreate', async (channel) => {
        if (!channel.guild) return;
        
        const logChannel = await getLogChannel(channel.guild);
        if (!logChannel) return;

        const embed = new EmbedBuilder()
            .setColor('#00FF00') // Green for creation
            .setTitle('📝 Channel Created')
            .addFields(
                { name: 'Channel', value: `${channel} (${channel.name})`, inline: true },
                { name: 'Type', value: channel.type.toString(), inline: true },
                { name: 'ID', value: channel.id, inline: true }
            )
            .setTimestamp()
            .setFooter({ text: 'Channel Created' });

        logChannel.send({ embeds: [embed] });
    });

    client.on('channelDelete', async (channel) => {
        if (!channel.guild) return;
        
        const logChannel = await getLogChannel(channel.guild);
        if (!logChannel || logChannel.id === channel.id) return; // Don't log if log channel was deleted

        const embed = new EmbedBuilder()
            .setColor('#FF0000') // Red for deletion
            .setTitle('🗑️ Channel Deleted')
            .addFields(
                { name: 'Channel', value: `#${channel.name}`, inline: true },
                { name: 'Type', value: channel.type.toString(), inline: true },
                { name: 'ID', value: channel.id, inline: true }
            )
            .setTimestamp()
            .setFooter({ text: 'Channel Deleted' });

        logChannel.send({ embeds: [embed] });
    });

    client.on('channelUpdate', async (oldChannel, newChannel) => {
        if (!newChannel.guild) return;
        
        const logChannel = await getLogChannel(newChannel.guild);
        if (!logChannel) return;

        const changes = [];
        
        if (oldChannel.name !== newChannel.name) {
            changes.push(`**Name:** ${oldChannel.name} → ${newChannel.name}`);
        }
        
        if (oldChannel.topic !== newChannel.topic) {
            changes.push(`**Topic:** ${oldChannel.topic || 'None'} → ${newChannel.topic || 'None'}`);
        }
        
        if (changes.length === 0) return;

        const embed = new EmbedBuilder()
            .setColor('#FFA500') // Orange for updates
            .setTitle('📝 Channel Updated')
            .addFields(
                { name: 'Channel', value: `${newChannel}`, inline: true },
                { name: 'Changes', value: changes.join('\n'), inline: false }
            )
            .setTimestamp()
            .setFooter({ text: 'Channel Updated' });

        logChannel.send({ embeds: [embed] });
    });

    // Server Updates (Guild events)
    client.on('guildUpdate', async (oldGuild, newGuild) => {
        const logChannel = await getLogChannel(newGuild);
        if (!logChannel) return;

        const changes = [];
        
        if (oldGuild.name !== newGuild.name) {
            changes.push(`**Name:** ${oldGuild.name} → ${newGuild.name}`);
        }
        
        if (oldGuild.iconURL() !== newGuild.iconURL()) {
            changes.push(`**Icon:** Changed`);
        }
        
        if (changes.length === 0) return;

        const embed = new EmbedBuilder()
            .setColor('#800080') // Purple for server updates
            .setTitle('🏰 Server Updated')
            .addFields({ name: 'Changes', value: changes.join('\n') })
            .setTimestamp()
            .setFooter({ text: 'Server Updated' });

        if (newGuild.iconURL()) {
            embed.setThumbnail(newGuild.iconURL());
        }

        logChannel.send({ embeds: [embed] });
    });

    console.log('📝 Logging system initialized');
};