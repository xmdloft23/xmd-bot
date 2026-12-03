module.exports = {
    name: "claude",
    aliases: ["cl"],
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
            (senderDb.sessionId ||= {}).claude = ctx.helper.randomUUID();
            senderDb.save();
            return await ctx.reply(ctx.format.info("Conversation history has been reset successfully!"));
        }

        try {
            if (!senderDb.sessionId?.claude) {
                (senderDb.sessionId ||= {}).claude = ctx.helper.randomUUID();
                senderDb.save();
            }

            const params = {
                text: input,
                model: "claude-haiku-4-5",
                session_id: senderDb.sessionId.claude
            };
            if (!!ctx.isMedia(["image"])) {
                const uploadUrl = await ctx.msg.media.upload() || await ctx.quoted.media.upload();
                params.image = uploadUrl;
            }
            const result = await ctx.api.chat("/ai/mistral", input, params.image);
            await ctx.reply(result);
        } catch (error) {
            await ctx.helper.handleError(ctx, error, true);
        }
    }
};