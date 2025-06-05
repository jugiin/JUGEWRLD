const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('reactionroles')
    .setDescription('Create a reaction role message with buttons')
    .addStringOption(option =>
      option.setName('title')
        .setDescription('Title of the reaction role embed')
        .setRequired(true)
        .setMaxLength(256)
    )
    .addStringOption(option =>
      option.setName('description')
        .setDescription('Description for the reaction role embed')
        .setRequired(true)
        .setMaxLength(2000)
    )
    .addChannelOption(option =>
      option.setName('channel')
        .setDescription('Channel to send the reaction role message (defaults to current channel)')
        .setRequired(false)
    )
    .addRoleOption(option =>
      option.setName('role1')
        .setDescription('First role to assign')
        .setRequired(true)
    )
    .addStringOption(option =>
      option.setName('emoji1')
        .setDescription('Emoji for first role (e.g., 🎮 or :gaming:)')
        .setRequired(true)
    )
    .addStringOption(option =>
      option.setName('label1')
        .setDescription('Button label for first role (defaults to role name)')
        .setRequired(false)
    )
    .addRoleOption(option =>
      option.setName('role2')
        .setDescription('Second role to assign')
        .setRequired(false)
    )
    .addStringOption(option =>
      option.setName('emoji2')
        .setDescription('Emoji for second role')
        .setRequired(false)
    )
    .addStringOption(option =>
      option.setName('label2')
        .setDescription('Button label for second role')
        .setRequired(false)
    )
    .addRoleOption(option =>
      option.setName('role3')
        .setDescription('Third role to assign')
        .setRequired(false)
    )
    .addStringOption(option =>
      option.setName('emoji3')
        .setDescription('Emoji for third role')
        .setRequired(false)
    )
    .addStringOption(option =>
      option.setName('label3')
        .setDescription('Button label for third role')
        .setRequired(false)
    )
    .addRoleOption(option =>
      option.setName('role4')
        .setDescription('Fourth role to assign')
        .setRequired(false)
    )
    .addStringOption(option =>
      option.setName('emoji4')
        .setDescription('Emoji for fourth role')
        .setRequired(false)
    )
    .addStringOption(option =>
      option.setName('label4')
        .setDescription('Button label for fourth role')
        .setRequired(false)
    )
    .addRoleOption(option =>
      option.setName('role5')
        .setDescription('Fifth role to assign')
        .setRequired(false)
    )
    .addStringOption(option =>
      option.setName('emoji5')
        .setDescription('Emoji for fifth role')
        .setRequired(false)
    )
    .addStringOption(option =>
      option.setName('label5')
        .setDescription('Button label for fifth role')
        .setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles),
    
  async execute(interaction) {
    // Check permissions
    if (!interaction.member.permissions.has(PermissionFlagsBits.ManageRoles)) {
      return interaction.reply({
        content: '❌ You need the "Manage Roles" permission to use this command!',
        ephemeral: true
      });
    }

    const title = interaction.options.getString('title');
    const description = interaction.options.getString('description');
    const targetChannel = interaction.options.getChannel('channel') || interaction.channel;

    // Collect roles and emojis
    const roleData = [];
    for (let i = 1; i <= 5; i++) {
      const role = interaction.options.getRole(`role${i}`);
      const emoji = interaction.options.getString(`emoji${i}`);
      const label = interaction.options.getString(`label${i}`);
      
      if (role && emoji) {
        // Check if bot can assign this role
        if (role.position >= interaction.guild.members.me.roles.highest.position) {
          return interaction.reply({
            content: `❌ I cannot assign the role ${role.name} because it's higher than or equal to my highest role!`,
            ephemeral: true
          });
        }
        
        // Check if role is @everyone
        if (role.id === interaction.guild.id) {
          return interaction.reply({
            content: '❌ Cannot assign the @everyone role!',
            ephemeral: true
          });
        }
        
        roleData.push({
          role,
          emoji: emoji.trim(),
          label: label || role.name
        });
      }
    }

    if (roleData.length === 0) {
      return interaction.reply({
        content: '❌ You must provide at least one role and emoji pair!',
        ephemeral: true
      });
    }

    // Check bot permissions in target channel
    const botPermissions = targetChannel.permissionsFor(interaction.guild.members.me);
    const requiredPermissions = ['SendMessages', 'EmbedLinks'];
    
    if (!botPermissions.has(requiredPermissions)) {
      return interaction.reply({
        content: `❌ I don't have the required permissions in ${targetChannel}! I need: ${requiredPermissions.join(', ')}`,
        ephemeral: true
      });
    }

    // Create embed
    const embed = new EmbedBuilder()
      .setColor('#ff58f8')
      .setTitle(title)
      .setDescription(description)
      .setFooter({
        text: 'Click the buttons below to get/remove roles!',
        iconURL: interaction.guild.iconURL()
      })
      .setTimestamp();

    // Add role information to embed
    let roleInfo = '';
    roleData.forEach(data => {
      roleInfo += `${data.emoji} **${data.role.name}** - ${data.role}\n`;
    });
    
    embed.addFields({
      name: 'Available Roles',
      value: roleInfo,
      inline: false
    });

    try {
      // Create buttons
      const buttons = roleData.map(data => 
        new ButtonBuilder()
          .setCustomId(`role_${data.role.id}`)
          .setLabel(data.label)
          .setEmoji(data.emoji)
          .setStyle(ButtonStyle.Primary)
      );

      // Discord allows max 5 buttons per row, max 5 rows
      const rows = [];
      for (let i = 0; i < buttons.length; i += 5) {
        const row = new ActionRowBuilder()
          .addComponents(buttons.slice(i, i + 5));
        rows.push(row);
      }

      // Send the message
      const reactionRoleMessage = await targetChannel.send({
        embeds: [embed],
        components: rows
      });

      await interaction.reply({
        content: `✅ Reaction role message created in ${targetChannel}!`,
        ephemeral: true
      });

    } catch (error) {
      console.error('Error creating reaction role message:', error);
      await interaction.reply({
        content: '❌ There was an error creating the reaction role message!',
        ephemeral: true
      });
    }
  },
};