// commands/information/ping.js
const os = require("node:os");
const { AIRich } = require('../../lib/airich');

// ============================================
// HTML PING MONITOR - Live Dashboard
// ============================================
const pingHtml = `
<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
<style>
* { margin:0; padding:0; box-sizing:border-box; }
body { 
  background: #0a0a1a; 
  display: flex; 
  justify-content: center; 
  align-items: center; 
  min-height: 100vh; 
  font-family: 'Courier New', monospace;
  padding: 6px;
}
.dashboard {
  background: linear-gradient(145deg, #0d0d20, #1a1a35);
  border-radius: 14px;
  padding: 12px 10px;
  border: 1px solid rgba(100,200,255,0.08);
  max-width: 500px;
  width: 100%;
  box-shadow: 0 20px 60px rgba(0,0,0,0.8);
}
.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-bottom: 6px;
  border-bottom: 1px solid rgba(255,255,255,0.05);
}
.title {
  color: #00ccff;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 1.5px;
  text-transform: uppercase;
}
.status {
  color: #00ff88;
  font-size: 10px;
  display: flex;
  align-items: center;
  gap: 5px;
}
.dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #00ff88;
  animation: pulse 1.5s infinite;
}
@keyframes pulse {
  0% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.3; transform: scale(0.8); }
  100% { opacity: 1; transform: scale(1); }
}
.metric {
  margin-top: 8px;
  padding: 8px 10px;
  background: rgba(255,255,255,0.02);
  border-radius: 10px;
  border: 1px solid rgba(255,255,255,0.04);
}
.metric-label {
  color: rgba(255,255,255,0.35);
  font-size: 8.5px;
  text-transform: uppercase;
  letter-spacing: 1px;
  margin-bottom: 2px;
}
.metric-value {
  color: #fff;
  font-size: 17px;
  font-weight: 700;
  font-family: 'Courier New', monospace;
}
.metric-value .unit {
  color: rgba(255,255,255,0.3);
  font-size: 11px;
  font-weight: 400;
}
.row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
  margin-top: 6px;
}
.card {
  background: rgba(255,255,255,0.02);
  border-radius: 10px;
  padding: 8px 10px;
  border: 1px solid rgba(255,255,255,0.04);
}
.card-label {
  color: rgba(255,255,255,0.3);
  font-size: 8px;
  text-transform: uppercase;
  letter-spacing: 1px;
}
.card-value {
  color: #fff;
  font-size: 13px;
  font-weight: 600;
  margin-top: 2px;
  font-family: 'Courier New', monospace;
}
.footer {
  margin-top: 8px;
  text-align: center;
  color: rgba(255,255,255,0.15);
  font-size: 8.5px;
  letter-spacing: 1px;
}
.green { color: #00ff88; }
.cyan { color: #00ccff; }
.yellow { color: #ffcc00; }
.orange { color: #ff8800; }
.red { color: #ff4444; }
</style>
</head>
<body>
<div class="dashboard">
  <div class="header">
    <div class="title">⬡ SYSTEM MONITOR</div>
    <div class="status"><span class="dot"></span> LIVE</div>
  </div>

  <div class="metric">
    <div class="metric-label">Response Time</div>
    <div class="metric-value" id="pingVal">-- <span class="unit">ms</span></div>
  </div>

  <div class="row">
    <div class="card">
      <div class="card-label">Memory</div>
      <div class="card-value" id="memVal">--</div>
    </div>
    <div class="card">
      <div class="card-label">CPU Load</div>
      <div class="card-value" id="cpuVal">--</div>
    </div>
  </div>

  <div class="row">
    <div class="card">
      <div class="card-label">Uptime</div>
      <div class="card-value" id="uptimeVal">--</div>
    </div>
    <div class="card">
      <div class="card-label">API Ping</div>
      <div class="card-value" id="apiVal">-- <span class="unit">ms</span></div>
    </div>
  </div>

  <div class="card" style="margin-top:6px;">
    <div class="card-label">Platform</div>
    <div class="card-value" id="platformVal" style="font-size:11px;">--</div>
  </div>

  <div class="footer">LOFT-XMD · QUANTUM CORE v6.0</div>
</div>

<script>
(function() {
  function update(data) {
    const ping = document.getElementById('pingVal');
    const mem = document.getElementById('memVal');
    const cpu = document.getElementById('cpuVal');
    const uptime = document.getElementById('uptimeVal');
    const api = document.getElementById('apiVal');
    const platform = document.getElementById('platformVal');

    if (data.ping) ping.innerHTML = data.ping + ' <span class="unit">ms</span>';
    if (data.memory) mem.textContent = data.memory;
    if (data.cpu) cpu.textContent = data.cpu + '%';
    if (data.uptime) uptime.textContent = data.uptime;
    if (data.api) api.innerHTML = data.api + ' <span class="unit">ms</span>';
    if (data.platform) platform.textContent = data.platform;
  }

  // Receive updates from parent
  window.updatePing = update;
})();
</script>
</body>
</html>
`;

// ============================================
// BUILD HTML PING ITEM (no download prompt)
// ============================================
function buildPingItem(data) {
    const htmlWithData = pingHtml.replace(
        '</body>',
        `<script>
        (function() {
          setTimeout(function() {
            if (window.updatePing) {
              window.updatePing({
                ping: '${data.ping}',
                memory: '${data.memory}',
                cpu: '${data.cpu}',
                uptime: '${data.uptime}',
                api: '${data.api}',
                platform: '${data.platform}'
              });
            }
          }, 100);
        })();
        </script></body>`
    );

    return {
        __typename: 'MBNixelhdreamwhHtml',
        payload: htmlWithData,
        trusted_sources: ['nixel.dev']
    };
}

// ============================================
// HELPERS
// ============================================
const convertMsToDuration = (ms) => {
    if (!ms || ms < 0) return "0s";
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);
    
    if (days > 0) return `${days}d ${hours % 24}h ${minutes % 60}m`;
    if (hours > 0) return `${hours}h ${minutes % 60}m ${seconds % 60}s`;
    if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
    return `${seconds}s`;
};

const fmtRam = (bytes) => {
    const mb = bytes / 1024 / 1024;
    return mb >= 1024 ? `${(mb / 1024).toFixed(2)} GB` : `${mb.toFixed(0)} MB`;
};

const info = (text) => `ⓘ ${text}`;

// ============================================
// MAIN COMMAND
// ============================================
module.exports = {
    name: "ping",
    aliases: ["p", "latency", "pingpro"],
    category: "information",
    code: async (ctx) => {
        try {
            // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
            // COLLECT DATA
            // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
            const startTime = performance.now();
            const pongMsg = await ctx.reply(info("Measuring performance..."));

            const totalRam = os.totalmem();
            const freeRam = os.freemem();
            const usedRam = totalRam - freeRam;
            const ramPercent = ((usedRam / totalRam) * 100).toFixed(1);

            const cpus = os.cpus();
            const cpuCores = cpus.length;
            const loadAvg = os.loadavg()[0];
            const cpuLoad = Math.min((loadAvg / cpuCores) * 100, 100).toFixed(1);

            const platform = `${os.type()} ${os.arch()}`;
            const uptime = convertMsToDuration(Date.now() - ctx.me.readyAt);

            // API Ping
            const apiStart = performance.now();
            await fetch("https://httpbin.org/get").catch(() => null);
            const apiLatency = (performance.now() - apiStart).toFixed(0);

            const responseTime = (performance.now() - startTime).toFixed(0);

            await ctx.editMessage(ctx.id, pongMsg.key, info(`⬡ ${responseTime}ms`));

            // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
            // BUILD DATA
            // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
            const data = {
                ping: responseTime,
                memory: fmtRam(usedRam),
                cpu: cpuLoad,
                uptime: uptime,
                api: apiLatency,
                platform: platform
            };

            // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
            // SEND HTML + AIRICH
            // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
            try {
                const item = buildPingItem(data);
                await new AIRich(ctx.core)
                    .addSection(AIRich.newLayout('Single', item))
                    .send(ctx.id, { quoted: ctx._msg });
            } catch (htmlError) {
                console.warn('[PING] HTML fallback:', htmlError.message);
                
                // ── AIRich Fallback ──
                await new AIRich(ctx.core)
                    .setTitle('⬡ System Monitor')
                    .setSubtitle('Live Dashboard')
                    .addText(
                        `# ⬡ *System Status*\n\n` +
                        `┃ 📡 *Response:* ${responseTime} ms\n` +
                        `┃ 💾 *Memory:* ${fmtRam(usedRam)} / ${fmtRam(totalRam)}\n` +
                        `┃ 🖥️ *CPU:* ${cpuLoad}%\n` +
                        `┃ ⏱️ *Uptime:* ${uptime}\n` +
                        `┃ 🌐 *API:* ${apiLatency} ms\n` +
                        `┃ 💻 *Platform:* ${platform}`
                    )
                    .addImage(config.bot.thumbnail)
                    .setFooter(`⬡ ${config.bot.name} | System Monitor`)
                    .send(ctx.id, { quoted: ctx._msg });
            }

        } catch (error) {
            console.error('[PING] Error:', error);
            await ctx.reply('❌ Error measuring performance.');
        }
    }
};
