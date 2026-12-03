module.exports = {
    name: "chatgpt",
    aliases: ["gpt"],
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
                    `Type ${ctx.format.inlineCode(`${ctx.used.prefix + ctx.used.command} reset`)} to reset the conversation history.`,
                    "This AI can see images."
                ])
            );

        const senderDb = ctx.db.user;
        if (input.toLowerCase() === "reset") {
            (senderDb.sessionId ||= {}).chatgpt = ctx.helper.randomUUID();
            senderDb.save();
            return await ctx.reply(ctx.format.info("Conversation history has been reset successfully!"));
        }

        try {
            if (!senderDb.sessionId?.chatgpt) {
                (senderDb.sessionId ||= {}).chatgpt = ctx.helper.randomUUID();
                senderDb.save();
            }

            const params = {
                text: input,
                model: `gpt-5.4-${senderDb?.premium ? "mini" : "nano"}`,
                session_id: senderDb.sessionId.chatgpt
            };
            if (!!ctx.isMedia(["image"])) {
                const uploadUrl = await ctx.msg.media.upload() || await ctx.quoted.media.upload();
                params.image = uploadUrl;
            }
            const result = await ctx.api.chat("/ai/askgpt5", input, params.image);
            await ctx.reply(result);
        } catch (error) {
            await ctx.helper.handleError(ctx, error, true);
        }
    }
};