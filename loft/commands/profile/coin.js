module.exports = {
    name: "coin",
    aliases: ["koin", "balance", "bal"],
    category: "profile",
    code: async (ctx) => {
        if (ctx.sender.isOwner() || ctx.db.user?.premium) return await ctx.reply(ctx.format.info("You have unlimited coins."));
        await ctx.reply(ctx.format.info(`You have ${ctx.db.user.coin || 0} coins remaining.`));
    }
};