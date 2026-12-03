module.exports = {
    name: "deepseek",
    aliases: ["ds"],
    category: "ai",
    permissions: {
        coin: 10
    },
    code: async (ctx) => {
        const input = ctx.text || ctx.quoted?.body;
        if (!input)
            return await ctx.reply(
                `${ctx.format.generateInstruction(["send"], ["text"])}\n` +
                `${ctx.format.generateCmdExample(ctx.used, "what is evangelion?")}\n` +
                ctx.format.generateNotes([
                    `Type ${ctx.format.inlineCode(`${ctx.used.prefix + ctx.used.command} reset`)} to reset the conversation history.`
                ])
            );

        const senderDb = ctx.db.user;
        if (input.toLowerCase() === "reset") {
            (senderDb.sessionId ||= {}).deepseek = ctx.helper.randomUUID();
            senderDb.save();
            return await ctx.reply(ctx.format.info("Conversation history has been reset successfully!"));
        }

        try {
            if (!senderDb.sessionId?.deepseek) {
                (senderDb.sessionId ||= {}).deepseek = ctx.helper.randomUUID();
                senderDb.save();
            }
            const result = await ctx.api.chat("/ai/aiserv", input);
            await ctx.reply(result);
        } catch (error) {
            await ctx.helper.handleError(ctx, error, true);
        }
    }
};