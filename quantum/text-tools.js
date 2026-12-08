const { loft } = require('../xmd/commandHandler');
const axios = require('axios');
const XMD = require('../xmd/xmd');

const getContactMsg = (contactName, sender) => XMD.getContactMsg(contactName, sender);
//========================================================================================================================
//========================================================================================================================
//========================================================================================================================
//========================================================================================================================
//========================================================================================================================
//========================================================================================================================
//========================================================================================================================
//========================================================================================================================
//========================================================================================================================
//========================================================================================================================
//========================================================================================================================
//========================================================================================================================
//========================================================================================================================
//========================================================================================================================
//========================================================================================================================
//========================================================================================================================
//========================================================================================================================


loft({
  pattern: "fancy",
  aliases: ["fancytext", "font", "style", "fancystyle"],
  category: "tools",
  description: "Generate fancy text styles and select by number"
},
async (from, client, conText) => {
  const { q, mek, quotedMsg, reply } = conText;

  let text;
  if (q) {
    text = q;
  } else if (quotedMsg) {
    text = quotedMsg.conversation || quotedMsg.extendedTextMessage?.text;
    if (!text) return reply("❌ Could not extract quoted text.");
  } else {
    return reply("📌 Provide text or reply to a message.");
  }

  try {
    // First API: get all styles
    const apiUrl = XMD.FANCYTEXT.STYLES(text);
    const { data } = await axios.get(apiUrl, { timeout: 60000 });

    if (!data || !Array.isArray(data.styles)) {
      return reply("❌ Failed to fetch fancy styles.");
    }

    // Build numbered list showing actual fancy results (fallback to name if blank)
    let caption = `✨ Fancy styles for: *${data.input}*\n\n`;
    data.styles.forEach((style, i) => {
      caption += `${i + 1}. ${style.result || style.name}\n`;
    });
    caption += `\n📌 Reply with the style number to get the fancy text.`;

    const sent = await client.sendMessage(from, { text: caption }, { quoted: mek });
    const messageId = sent.key.id;

    // Listen for reply with number
    client.ev.on("messages.upsert", async (update) => {
      const msg = update.messages[0];
      if (!msg.message) return;

      const responseText = msg.message.conversation || msg.message.extendedTextMessage?.text;
      const isReply = msg.message.extendedTextMessage?.contextInfo?.stanzaId === messageId;
      const chatId = msg.key.remoteJid;

      if (!isReply) return;

      const num = parseInt(responseText.trim(), 10);
      if (isNaN(num) || num < 1 || num > data.styles.length) {
        return client.sendMessage(chatId, {
          text: `❌ Invalid style number. Reply with a number between 1 and ${data.styles.length}.`,
          quoted: msg
        });
      }

      try {
        // Second API: fix off-by-one by subtracting 1
        const index = num - 1;
        const styleUrl = XMD.FANCYTEXT.APPLY(text, index);
        const res = await axios.get(styleUrl, { timeout: 60000 });
        const styled = res.data?.result;

        if (!styled) {
          return client.sendMessage(chatId, {
            text: "❌ Failed to generate fancy text.",
            quoted: msg
          });
        }

        await client.sendMessage(chatId, { text: styled }, { quoted: msg });
      } catch (err) {
        console.error("Fancy error:", err);
        await client.sendMessage(chatId, {
          text: `❌ Error generating fancy text: ${err.message}`,
          quoted: msg
        });
      }
    });

  } catch (error) {
    console.error("Fancy text error:", error);
    reply("⚠️ An error occurred while fetching fancy styles.");
  }
});
    
//========================================================================================================================


loft({
  pattern: "tts",
  aliases: ["say"],
  category: "tools",
  description: "Convert text to speech. Optional voice: .tts sam Hello"
},
async (from, client, conText) => {
  const { q, mek, quotedMsg, reply } = conText;

  let text;
  let voice = 'en';
  if (q) {
    text = q.trim();
    // Optional voice prefix: .tts sam Hello, or .tts adult-female--1-american-english-truvoice Hello
    const match = text.match(/^(\S+)\s+([\s\S]+)$/i);
    const validVoices = new Set([
      'adult-female--1-american-english-truvoice', 'adult-female--2-american-english-truvoice',
      'adult-male--1-american-english-truvoice', 'adult-male--2-american-english-truvoice',
      'adult-male--3-american-english-truvoice', 'adult-male--4-american-english-truvoice',
      'adult-male--5-american-english-truvoice', 'adult-male--6-american-english-truvoice',
      'adult-male--7-american-english-truvoice', 'adult-male--8-american-english-truvoice',
      'female-whisper', 'male-whisper', 'mary', 'mary-for-telephone', 'mary-in-hall',
      'mary-in-space', 'mary-in-stadium', 'mike', 'mike-for-telephone', 'mike-in-hall',
      'mike-in-space', 'mike-in-stadium', 'robosoft-five', 'robosoft-four',
      'robosoft-one', 'robosoft-six', 'robosoft-three', 'robosoft-two', 'sam'
    ]);
    if (match && validVoices.has(match[1].toLowerCase())) {
      voice = match[1].toLowerCase();
      text = match[2].trim();
    }
  } else if (quotedMsg) {
    text = quotedMsg.conversation || quotedMsg.extendedTextMessage?.text;
    if (!text) return reply("❌ Could not extract quoted text.");
  } else {
    return reply("📌 Reply to a message with text or provide text directly.");
  }

  try {
    const media = await XMD.PREXZY.fetchMedia(XMD.API.AI.TEXT2SPEECH(text, voice), { timeout: 60000 });
    await client.sendMessage(from, {
      audio: media.buffer ? media.buffer : { url: media.url },
      mimetype: "audio/mpeg",
      ptt: false
    }, { quoted: mek });

  } catch (error) {
    console.error("TTS error:", error);
    reply("⚠️ An error occurred while generating speech.");
  }
});
//========================================================================================================================
//
loft({
  pattern: "langcodes",
  aliases: ["langcode", "langs"],
  category: "tools",
  description: "List available language codes for translation"
},
async (from, client, conText) => {
  const { reply } = conText;

  try {
    const url = XMD.LANGCODE_JSON;
    const { data } = await axios.get(url, { timeout: 100000 });

    const payload = data?.result ?? data?.data ?? data;\n    const langs = Array.isArray(payload) ? payload : (Array.isArray(payload?.languages) ? payload.languages : (Array.isArray(data?.languages) ? data.languages : []));
    if (langs.length === 0) {
      return reply("❌ No language codes found.");
    }

    // Build list: code → name
    const list = langs.map(l => `${l.code} → ${l.name}`).join("\n");

    reply(`🌐 Available Language Codes:\n\n${list}`);
  } catch (err) {
    console.error("Langcodes error:", err);
    reply("❌ Failed to fetch language codes.");
  }
});
//========================================================================================================================
loft({
  pattern: "translate",
  aliases: ["trt", "tl"],
  category: "tools",
  description: "Translate quoted text into target language"
},
async (from, client, conText) => {
  const { q, quotedMsg, reply } = conText;

  if (!quotedMsg) {
    return reply("📌 Reply to a message with `.translate <langcode>`");
  }

  if (!q || typeof q !== "string") {
    return reply("❌ Missing target language code. Example: `.translate en`");
  }

  try {
    // Extract text from quoted message
    const text = quotedMsg.conversation || quotedMsg.extendedTextMessage?.text;
    if (!text) {
      return reply("❌ Could not extract quoted text.");
    }

    // Call translate API
    const apiUrl = XMD.TRANSLATE(text, q);
    const { data } = await axios.get(apiUrl, { timeout: 100000 });

    const result = data?.result;
    if (!result?.translatedText) {
      return reply("❌ Translation failed.");
    }

    // Reply with translated text only
    reply(result.translatedText);
  } catch (err) {
    console.error("Translate error:", err);
    reply("❌ Error translating text.");
  }
});
