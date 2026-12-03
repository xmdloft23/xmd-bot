module.exports = {
    name: "transfer",
    aliases: ["tf", "sendcoin", "pay"],
    category: "profile",
    code: async (ctx) => {
        const target = await ctx.target();
        const coinAmount = parseInt(ctx.args[target.source === "quoted" ? 0 : 1], 10);
        if (!target || !coinAmount)
            return await ctx.reply({
                text: `${ctx.format.generateInstruction(["send"], ["text"])}\n` +
                    `${ctx.format.generateCmdExample(ctx.used, "@255778018545 8")}\n` +
                    ctx.format.generateNotes([
                        "Reply/quote a message to make the sender the target."
                    ]),
                mentions: ["255778018545@s.whatsapp.net"]
            });

        const senderDb = ctx.db.user;
        if (ctx.sender.isOwner() || senderDb?.premium) return await ctx.reply(ctx.format.info("Unlimited coins cannot be transferred."));
        if (coinAmount <= 0) return await ctx.reply(ctx.format.info("Coin amount cannot be less than or equal to 0!"));
        if (senderDb?.coin < coinAmount) return await ctx.reply(ctx.format.info("Insufficient coins for this transfer!"));
        if (ctx.checkOwner(target.jid)) return await ctx.reply(ctx.format.info("Cannot transfer coins to owner account!"));

        try {
            const targetDb = ctx.getDb("users", target.jid);
            targetDb.coin += coinAmount;
            senderDb.coin -= coinAmount;
            targetDb.save();
            senderDb.save();
            await ctx.reply(ctx.format.info(`Successfully transferred ${coinAmount} coins to that user!`));
        } catch (error) {
            await ctx.helper.handleError(ctx, error);
        }
    }
};