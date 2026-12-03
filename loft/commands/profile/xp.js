module.exports = {
    name: "xp",
    aliases: ["exp", "experience"],
    category: "profile",
    code: async (ctx) => {
        const userDb = ctx.db.user;
        await ctx.reply(ctx.format.info(`You have ${userDb?.xp || 0} XP and are at level ${userDb?.level || 0}.`));
    }
};