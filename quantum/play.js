const axios = require('axios');
const { loft } = require('../xmd/commandHandler');
const s = require(__dirname + "/../config");
const XMD = require('../xmd/xmd');
const yts = require('yt-search');

const BOT_NAME = s.BOT || 'LOFT XMD';

// ── Prexzy APIs only (https://docs.prexzyapis.com) ───────────────────────────
// Every Prexzy answer is normalised by xmd/lib/prexzy.js, so `download_url` is always set.
const _ex = (d) => {
  const r = d?.result ?? d?.data ?? d;
  return r?.download_url || r?.url ||
    (Array.isArray(r?.qualities) ? (r.qualities.find(x => x?.url || x?.download_url) || {}).url : null) ||
    XMD.PREXZY.mediaUrl(r);
};

// ── Audio ─────────────────────────────────────────────────────────────────────
const audioApis = [
  { id: 1, fn: (u) => XMD.API.DOWNLOAD.YTMP3(u),            extract: _ex },
  { id: 2, fn: (u) => XMD.API.DOWNLOAD.AIO(u),              extract: _ex },
  { id: 3, fn: (u) => XMD.API.DOWNLOAD.BK9_TWITTER2(u),     extract: _ex },   // videodropper
];

// ── Video ─────────────────────────────────────────────────────────────────────
const videoApis = [
  { id: 1, fn: (u) => XMD.API.DOWNLOAD.YTMP4(u),            extract: _ex },
  { id: 2, fn: (u) => XMD.API.DOWNLOAD.AIO(u),              extract: _ex },
  { id: 3, fn: (u) => XMD.API.DOWNLOAD.BK9_TWITTER2(u),     extract: _ex },
];

// Fire all endpoints in parallel, collect working URLs
async function getUrlsWithEarlyReturn(apiList, videoUrl, timeoutMs = 25000) {
  return new Promise((resolve) => {
    const urls = [];
    let pending = apiList.length;
    let firstSent = false;
    let timer = null;

    const finish = () => {
      if (timer) clearTimeout(timer);
      resolve(urls);
    };

    for (const api of apiList) {
      axios.get(api.fn(videoUrl), { timeout: timeoutMs })
        .then(res => {
          const data = res.data;
          if (data?.success === false || data?.status === false || data?.status === 403 || data?.status === 400) return;
          const dlUrl = api.extract(data);
          if (dlUrl && typeof dlUrl === 'string' && dlUrl.startsWith('http')) {
            urls.push(dlUrl);
            if (!firstSent) {
              firstSent = true;
              timer = setTimeout(finish, 3000);
            }
          }
        })
        .catch(() => {})
        .finally(() => {
          pending--;
          if (pending === 0) finish();
        });
    }
  });
}

const extractVideoId = (url) => {
  const match = url.match(/(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/i);
  return match ? match[1] : null;
};

async function searchVideo(q) {
  let videoUrl, videoTitle, videoThumbnail, videoDuration, videoViews, videoChannel, videoId;

  if (q.match(/(youtube\.com|youtu\.be)/i)) {
    videoUrl = q;
    videoId = extractVideoId(q);
    if (!videoId) return null;
    videoTitle = "YouTube Media";
    videoThumbnail = XMD.EXTERNAL?.YOUTUBE_THUMB?.(videoId) || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
    videoDuration = "Unknown";
    videoViews = "Unknown";
    videoChannel = "Unknown";
  } else {
    let videos = null;

    // Prexzy search first, then yt-search as a reliable fallback.
    try {
      const r = await axios.get(XMD.API.SEARCH.YOUTUBE(q), { timeout: 20000 });
      const root = r.data?.result ?? r.data?.data ?? r.data;
      const nested = root?.results ?? root?.videos ?? root?.items ?? root?.data ?? root;
      videos = Array.isArray(nested) ? nested : (Array.isArray(nested?.results) ? nested.results : null);
    } catch (e) {
      console.error('[LOFT] Prexzy YouTube search failed:', e.message);
    }

    if (!Array.isArray(videos) || !videos.length) {
      try {
        const result = await yts(q);
        videos = result?.videos || [];
      } catch (e) {
        console.error('[LOFT] YouTube search fallback failed:', e.message);
      }
    }
    if (!Array.isArray(videos) || videos.length === 0) return null;

    const v = videos[0];
    videoUrl = v.url || v.link || v.video_url || (v.videoId || v.id ? `https://www.youtube.com/watch?v=${v.videoId || v.id}` : null);
    videoId = v.videoId || v.id || extractVideoId(videoUrl || '');
    videoTitle = v.name || v.title || v.judul || 'YouTube Media';
    videoThumbnail = v.thumbnail || v.thumbnailUrl || v.thumb || v.image || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
    videoDuration = v.timestamp || v.duration?.timestamp || v.duration?.toString?.() || 'Unknown';
    videoViews = v.views || v.viewCount || v.view || 'Unknown';
    videoChannel = v.author?.name || v.author || v.channel?.name || v.channel || v.owner || 'Unknown';
    if (!videoUrl || !videoId) return null;
  }

  return { videoUrl, videoTitle, videoThumbnail, videoDuration, videoViews, videoChannel, videoId };
}

// ─── AUDIO COMMAND ───────────────────────────────────────────────────────────

loft({
  pattern: "play",
  aliases: ["song", "music", "yta", "audio"],
  category: "Downloader",
  description: "Search and download audio from YouTube"
},
async (from, client, conText) => {
  const { q, mek, reply } = conText;
  if (!q) return reply("Please provide a search query or YouTube URL");

  try {
    const info = await searchVideo(q);
    if (!info) return reply("❌ No results found for: " + q);

    const { videoUrl, videoTitle, videoThumbnail, videoDuration, videoViews, videoChannel, videoId } = info;

    await client.sendMessage(from, { react: { text: "⏳", key: mek.key } });
    await client.sendMessage(from, {
      text: `🎵 *Downloading audio...*\n\n*${videoTitle}*\n🎬 ${videoChannel} | ⏱️ ${videoDuration}\n\n_Please wait..._`
    }, { quoted: mek });

    const urls = await getUrlsWithEarlyReturn(audioApis, videoUrl);
    if (!urls.length) {
      await client.sendMessage(from, { react: { text: "❌", key: mek.key } });
      return reply("❌ Failed to download audio. Please try again.");
    }

    const contextInfo = {
      externalAdReply: {
        title: videoTitle,
        body: `${videoChannel} | ${videoDuration} | ${videoViews} views`,
        mediaType: 2,
        thumbnailUrl: videoThumbnail,
        mediaUrl: `https://www.youtube.com/watch?v=${videoId}`,
        sourceUrl: `https://www.youtube.com/watch?v=${videoId}`,
        renderLargerThumbnail: true,
        showAdAttribution: false
      }
    };

    let sent = false;
    for (let i = 0; i < urls.length && !sent; i++) {
      try {
        const media = await axios.get(urls[i], {
          responseType: 'arraybuffer',
          timeout: 120000,
          maxContentLength: 100 * 1024 * 1024,
          maxRedirects: 5,
          headers: { Accept: 'audio/*, application/octet-stream, */*' }
        });
        const audioBuffer = Buffer.from(media.data || []);
        const contentType = String(media.headers?.['content-type'] || '').toLowerCase();
        if (!audioBuffer.length || contentType.includes('text/html') || contentType.includes('application/json')) {
          throw new Error('The download endpoint did not return an audio file');
        }
        await client.sendMessage(from, {
          audio: audioBuffer,
          mimetype: contentType.includes('ogg') ? 'audio/ogg; codecs=opus' : 'audio/mpeg',
          fileName: `${String(videoTitle).replace(/[^\\w.-]+/g, '_').slice(0, 80) || 'song'}.mp3`,
          contextInfo
        });
        sent = true;
      } catch (e) {
        console.error(`[LOFT] Audio URL ${i + 1} failed: ${e.message}`);
      }
    }

    if (!sent) {
      await client.sendMessage(from, { react: { text: "❌", key: mek.key } });
      return reply("❌ Failed to send audio. Please try again.");
    }

    await client.sendMessage(from, { react: { text: "✅", key: mek.key } });

  } catch (error) {
    console.error("[LOFT] Audio command error:", error.message);
    await client.sendMessage(from, { react: { text: "❌", key: mek.key } }).catch(() => {});
    reply("❌ Failed to send audio. Please try again.");
  }
});

// ─── VIDEO COMMAND ────────────────────────────────────────────────────────────

loft({
  pattern: "video",
  aliases: ["ytmp4", "ytv", "vid"],
  category: "Downloader",
  description: "Search and download video from YouTube"
},
async (from, client, conText) => {
  const { q, mek, reply } = conText;
  if (!q) return reply("Please provide a search query or YouTube URL");

  try {
    const info = await searchVideo(q);
    if (!info) return reply("❌ No results found for: " + q);

    const { videoUrl, videoTitle, videoThumbnail, videoDuration, videoViews, videoChannel, videoId } = info;

    await client.sendMessage(from, { react: { text: "⏳", key: mek.key } });
    await client.sendMessage(from, {
      text: `🎬 *Downloading video...*\n\n*${videoTitle}*\n🎬 ${videoChannel} | ⏱️ ${videoDuration}\n\n_Please wait..._`
    }, { quoted: mek });

    const urls = await getUrlsWithEarlyReturn(videoApis, videoUrl);
    if (!urls.length) {
      await client.sendMessage(from, { react: { text: "❌", key: mek.key } });
      return reply("❌ Failed to download video. Please try again.");
    }

    const fileName = `${videoTitle}`.replace(/[^\w\s.-]/gi, '').trim() || 'video';
    const contextInfo = {
      externalAdReply: {
        title: videoTitle,
        body: `${videoChannel} | ${videoDuration} | ${videoViews} views`,
        mediaType: 2,
        thumbnailUrl: videoThumbnail,
        mediaUrl: `https://www.youtube.com/watch?v=${videoId}`,
        sourceUrl: `https://www.youtube.com/watch?v=${videoId}`,
        renderLargerThumbnail: true,
        showAdAttribution: false
      }
    };

    const WA_VIDEO_LIMIT = 64 * 1024 * 1024;
    let videoBuffer = null;
    let fileSizeBytes = 0;
    let sendAsDocument = false;

    for (let i = 0; i < urls.length; i++) {
      const tryUrl = urls[i];
      try {
        try {
          const head = await axios.head(tryUrl, { timeout: 8000, maxRedirects: 5 });
          const size = parseInt(head.headers['content-length'] || '0', 10);
          fileSizeBytes = size;
          if (size > 0 && size > WA_VIDEO_LIMIT) sendAsDocument = true;
        } catch { /* HEAD optional */ }

        const dlRes = await axios.get(tryUrl, {
          responseType: 'arraybuffer',
          timeout: 180000,
          maxContentLength: 2 * 1024 * 1024 * 1024
        });
        videoBuffer = Buffer.from(dlRes.data);
        if (videoBuffer.length > WA_VIDEO_LIMIT) sendAsDocument = true;
        console.log(`[LOFT] Video buffered from URL ${i + 1}: ${(videoBuffer.length / 1024 / 1024).toFixed(1)} MB`);
        break;
      } catch (dlErr) {
        console.error(`[LOFT] Buffer failed for URL ${i + 1}: ${dlErr.message}`);
      }
    }

    if (!videoBuffer) {
      await client.sendMessage(from, { react: { text: "❌", key: mek.key } });
      return reply("❌ Failed to download video. All sources failed — please try again.");
    }

    let sent = false;
    if (sendAsDocument) {
      const sizeLabel = fileSizeBytes ? ` • ${(fileSizeBytes / 1024 / 1024).toFixed(0)} MB` : '';
      try {
        await client.sendMessage(from, {
          document: videoBuffer,
          mimetype: "video/mp4",
          fileName: `${fileName}.mp4`,
          caption: `*${videoTitle}*\n🎬 ${videoChannel} | ⏱️ ${videoDuration}${sizeLabel}\n\n_File too large for inline playback — download to watch_`
        });
        sent = true;
      } catch (e) {
        console.error(`[LOFT] Document send failed: ${e.message}`);
      }
    } else {
      const videoPayload = {
        video: videoBuffer,
        mimetype: "video/mp4",
        caption: `*${videoTitle}*`,
        fileName: `${fileName}.mp4`,
        gifPlayback: false
      };
      try {
        await client.sendMessage(from, { ...videoPayload, contextInfo });
        sent = true;
      } catch (e1) {
        try {
          await client.sendMessage(from, videoPayload);
          sent = true;
        } catch (e2) {
          console.error(`[LOFT] Video send failed: ${e2.message}`);
        }
      }
    }

    if (!sent) {
      await client.sendMessage(from, { react: { text: "❌", key: mek.key } });
      return reply("❌ Failed to send video. Please try again.");
    }

    await client.sendMessage(from, { react: { text: "✅", key: mek.key } });

  } catch (error) {
    console.error("[LOFT] Video command error:", error.message);
    await client.sendMessage(from, { react: { text: "❌", key: mek.key } }).catch(() => {});
    reply("❌ Failed to send video. Please try again.");
  }
});
