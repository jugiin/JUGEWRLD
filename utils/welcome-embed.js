const { EmbedBuilder } = require('discord.js');

const embedUtils = {
    /**
   * Converts a number to its ordinal form (1st, 2nd, 3rd, 4th, etc.)
   * @param {number} num - The number to convert
   * @returns {string} The number with its ordinal suffix
   */
  getOrdinalSuffix(num) {
    const lastDigit = num % 10;
    const lastTwoDigits = num % 100;
    
    // Handle special cases for 11th, 12th, 13th
    if (lastTwoDigits >= 11 && lastTwoDigits <= 13) {
      return num + 'th';
    }
    
    // Handle regular cases
    switch (lastDigit) {
      case 1:
        return num + 'st';
      case 2:
        return num + 'nd';
      case 3:
        return num + 'rd';
      default:
        return num + 'th';
    }
  },

  /**
   * Creates a welcome embed for a new member
   * @param {GuildMember} member - The Discord.js GuildMember object
   * @param {boolean} isPending - Whether the member is pending screening
   * @param {Role|null} assignedRole - The role assigned to the member (if any)
   * @returns {EmbedBuilder} The configured embed
   */
  createWelcomeEmbed(member) {
    const embed = new EmbedBuilder()
      .setColor('#ff58f8')
      .setTitle(`Welcome to JUGEWRLD!`)
      .setImage('https://cdn.discordapp.com/attachments/1264390082375188542/1373032293727469608/c683700b4c662fb8a2d52a81b96aec3d.gif?ex=6828ef78&is=68279df8&hm=5619928132c5490a3af1224ed15094d7871d06bee2dd967783712e31fe5853a7&')
      .setAuthor({
        name: `Yoo ${member.user.displayName}`,
        iconURL: member.user.displayAvatarURL({ dynamic: true })
      })
      .addFields(
        {
          name: "You'll be able to fully access the server once you:",
          value: "Read and accept our rules ➱ <#1264445797739794455>\nRead server info ➱ <#1264393639069749288>",
          inline: false
        },
        {
          name: "After you've done this:",
          value: "Say hello! ➱ <#1264177992889008242>",
          inline: false
        }
      )
      .setFooter({
        text: `You're the ${this.getOrdinalSuffix(member.guild.memberCount)} member!`,
        iconURL: member.guild.iconURL({ dynamic: true })
      });
    

    return embed;
  },

}

module.exports = embedUtils;