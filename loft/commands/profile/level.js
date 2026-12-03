module.exports = {
    name: "level",
    aliases: ["lvl"],
    category: "profile",
    code: async (ctx) => {
        const userDb = ctx.db.user;
        await ctx.reply(ctx.format.info(`You are at level ${userDb?.level || 0} with ${userDb?.xp || 0} XP out of 100 XP.`));
    }
};