const { sendHtml, sendHtmlPayload } = require('../../lib/htmlsend');
// commands/game/race.js
'use strict';

const { AIRich } = require('../../lib/airich');

// ============================================
// HTML CAR RACING GAME - REAL VECTOR CARS!
// ============================================
const raceHtml = `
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
  padding: 8px;
}
.container {
  background: linear-gradient(145deg, #0d0d20, #1a1a35);
  border-radius: 16px;
  padding: 12px 10px;
  border: 1px solid rgba(0,200,255,0.1);
  max-width: 480px;
  width: 100%;
  box-shadow: 0 20px 60px rgba(0,0,0,0.8);
}
.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-bottom: 6px;
  border-bottom: 1px solid rgba(0,200,255,0.08);
}
.title {
  color: #00ccff;
  font-size: 15px;
  font-weight: 900;
  letter-spacing: 2px;
  text-shadow: 0 0 30px rgba(0,200,255,0.15);
}
.score {
  color: #fff;
  font-size: 13px;
  font-weight: 700;
}
.score span { color: #00ff88; }
.track {
  background: #0a0a15;
  border-radius: 10px;
  padding: 4px 6px;
  margin: 6px 0;
  border: 1px solid rgba(255,255,255,0.04);
  position: relative;
  overflow: hidden;
}
.lane {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 3px 6px;
  border-bottom: 1px solid rgba(255,255,255,0.03);
  position: relative;
  min-height: 32px;
}
.lane:last-child { border-bottom: none; }
.lane .name {
  color: rgba(255,255,255,0.3);
  font-size: 9px;
  font-weight: 600;
  min-width: 36px;
}
.lane .car {
  transition: transform 0.1s;
  position: relative;
  min-width: 38px;
  text-align: center;
}
.lane .car svg {
  width: 34px;
  height: auto;
  display: block;
  filter: drop-shadow(0 2px 4px rgba(0,0,0,0.5));
}
.lane .car.player svg { width: 40px; }
.lane .progress {
  flex: 1;
  height: 5px;
  background: rgba(255,255,255,0.04);
  border-radius: 5px;
  margin: 0 8px;
  position: relative;
  overflow: hidden;
}
.lane .progress .fill {
  height: 100%;
  border-radius: 6px;
  transition: width 0.15s;
  width: 0%;
}
.lane .progress .fill.player-fill { background: linear-gradient(90deg, #00ccff, #00ff88); }
.lane .progress .fill.enemy-fill { background: linear-gradient(90deg, #ff4444, #ff8800); }
.lane .progress .fill.boss-fill { background: linear-gradient(90deg, #ffd700, #ff8800); }
.lane .position {
  color: rgba(255,255,255,0.15);
  font-size: 10px;
  min-width: 18px;
  text-align: right;
  font-weight: 700;
}
.controls {
  display: flex;
  gap: 6px;
  margin: 6px 0;
}
.controls button {
  flex: 1;
  padding: 8px;
  border-radius: 10px;
  border: none;
  color: #fff;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.3s;
  font-family: 'Courier New', monospace;
}
.controls button:active { transform: scale(0.95); }
.controls button.gas {
  background: linear-gradient(135deg, #00ccff, #0066cc);
}
.controls button.gas:disabled { opacity: 0.3; cursor: not-allowed; }
.controls button.nitro {
  background: linear-gradient(135deg, #ffd700, #cc9900);
  color: #0a0a1a;
}
.controls button.nitro:disabled { opacity: 0.3; cursor: not-allowed; }
.controls button.reset {
  background: rgba(255,255,255,0.04);
  border: 1px solid rgba(255,255,255,0.06);
  flex: 0.4;
  font-size: 15px;
}
.status {
  margin-top: 5px;
  padding: 6px;
  border-radius: 8px;
  background: rgba(255,255,255,0.02);
  border: 1px solid rgba(255,255,255,0.04);
  text-align: center;
  font-size: 10.5px;
  color: rgba(255,255,255,0.4);
  min-height: 24px;
}
.status.win { color: #00ff88; border-color: rgba(0,255,136,0.15); background: rgba(0,255,136,0.04); }
.status.lose { color: #ff4444; border-color: rgba(255,68,68,0.15); background: rgba(255,68,68,0.04); }
.status.nitro { color: #ffd700; border-color: rgba(255,215,0,0.15); background: rgba(255,215,0,0.04); }
.races {
  display: flex;
  gap: 5px;
  justify-content: center;
  margin-top: 5px;
  flex-wrap: wrap;
}
.races .race-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: rgba(255,255,255,0.05);
  border: 1px solid rgba(255,255,255,0.03);
}
.races .race-dot.won { background: #00ff88; box-shadow: 0 0 12px rgba(0,255,136,0.2); border-color: #00ff88; }
.races .race-dot.lost { background: #ff4444; box-shadow: 0 0 12px rgba(255,68,68,0.2); border-color: #ff4444; }
.footer {
  margin-top: 6px;
  text-align: center;
  color: rgba(255,255,255,0.04);
  font-size: 8px;
  letter-spacing: 2px;
}
</style>
</head>
<body>
<div class="container">
  <div class="header">
    <div class="title">🏎️ RACE</div>
    <div class="score">🏆 <span id="wins">0</span></div>
  </div>

  <div class="track" id="track">
    <div class="lane">
      <div class="name">YOU</div>
      <div class="car player" id="playerCar"></div>
      <div class="progress"><div class="fill player-fill" id="playerProgress"></div></div>
      <div class="position" id="playerPos">0</div>
    </div>
    <div class="lane">
      <div class="name">BOT</div>
      <div class="car" id="enemyCar"></div>
      <div class="progress"><div class="fill enemy-fill" id="enemyProgress"></div></div>
      <div class="position" id="enemyPos">0</div>
    </div>
    <div class="lane">
      <div class="name">BOSS</div>
      <div class="car" id="bossCar"></div>
      <div class="progress"><div class="fill boss-fill" id="bossProgress"></div></div>
      <div class="position" id="bossPos">0</div>
    </div>
  </div>

  <div class="controls">
    <button class="gas" id="gasBtn">⬆️ GAS</button>
    <button class="nitro" id="nitroBtn" disabled>💥 NITRO</button>
    <button class="reset" id="resetBtn">⟳</button>
  </div>

  <div class="status" id="status">🏎️ race to the finish!</div>

  <div class="races" id="races"></div>

  <div class="footer">LOFT-XMD · STREET RACE</div>
</div>

<script>
(function() {
  let wins = 0, raceCount = 0;
  let playerPos = 0, enemyPos = 0, bossPos = 0;
  let gameOver = false;
  let nitroCharges = 3;
  const maxPos = 100;

  const playerCar = document.getElementById('playerCar');
  const enemyCar = document.getElementById('enemyCar');
  const bossCar = document.getElementById('bossCar');
  const playerProgress = document.getElementById('playerProgress');
  const enemyProgress = document.getElementById('enemyProgress');
  const bossProgress = document.getElementById('bossProgress');
  const playerPosEl = document.getElementById('playerPos');
  const enemyPosEl = document.getElementById('enemyPos');
  const bossPosEl = document.getElementById('bossPos');
  const status = document.getElementById('status');
  const winsEl = document.getElementById('wins');
  const racesEl = document.getElementById('races');
  const gasBtn = document.getElementById('gasBtn');
  const nitroBtn = document.getElementById('nitroBtn');
  const resetBtn = document.getElementById('resetBtn');

  // Vector "real car" shape (top-down sports car), colorable per racer
  function carSVG(body, glass, accent) {
    return '<svg viewBox="0 0 64 28" xmlns="http://www.w3.org/2000/svg">' +
      '<ellipse cx="32" cy="24" rx="26" ry="2.5" fill="#000" opacity="0.35"/>' +
      '<rect x="3" y="12" width="58" height="10" rx="5" fill="' + body + '"/>' +
      '<path d="M12 12 L18 3 H46 L52 12 Z" fill="' + body + '"/>' +
      '<path d="M20 11 L24 5.5 H40 L44 11 Z" fill="' + glass + '" opacity="0.85"/>' +
      '<rect x="5" y="14" width="5" height="3" rx="1" fill="' + accent + '"/>' +
      '<rect x="54" y="14" width="5" height="3" rx="1" fill="#ff3b3b"/>' +
      '<rect x="0" y="15" width="6" height="2.5" rx="1.2" fill="' + accent + '"/>' +
      '<circle cx="15" cy="22" r="4.5" fill="#111"/>' +
      '<circle cx="49" cy="22" r="4.5" fill="#111"/>' +
      '<circle cx="15" cy="22" r="1.8" fill="#888"/>' +
      '<circle cx="49" cy="22" r="1.8" fill="#888"/>' +
      '<line x1="8" y1="17" x2="1" y2="16" stroke="' + accent + '" stroke-width="1.5" opacity="0.5"/>' +
      '<line x1="8" y1="20" x2="1" y2="20" stroke="' + accent + '" stroke-width="1.5" opacity="0.3"/>' +
    '</svg>';
  }

  const PLAYER_CAR = carSVG('#00aaff', '#083049', '#00ff88');
  const BOSS_CAR = carSVG('#ffb300', '#4a3300', '#ff4444');
  const ENEMY_PALETTE = [
    ['#ff4d4d', '#4a0d0d', '#ffcc00'],
    ['#a855f7', '#2a1240', '#00ffe0'],
    ['#22c55e', '#0d3a1c', '#ffffff'],
    ['#f97316', '#3a1c05', '#00aaff'],
    ['#e11d48', '#3a0715', '#ffd700']
  ];

  function getRandomEnemyCar() {
    const c = ENEMY_PALETTE[Math.floor(Math.random() * ENEMY_PALETTE.length)];
    return carSVG(c[0], c[1], c[2]);
  }

  function loadStats() {
    try {
      const data = JSON.parse(localStorage.getItem('race_stats') || '{}');
      wins = data.wins || 0;
      winsEl.textContent = wins;
      updateRaces();
    } catch(e) {}
  }

  function saveStats() {
    try {
      localStorage.setItem('race_stats', JSON.stringify({ wins }));
    } catch(e) {}
  }

  function updateRaces() {
    racesEl.innerHTML = '';
    const total = Math.max(wins, raceCount);
    for (let i = 0; i < total; i++) {
      const dot = document.createElement('span');
      dot.className = 'race-dot';
      if (i < wins) dot.classList.add('won');
      else if (i < raceCount) dot.classList.add('lost');
      racesEl.appendChild(dot);
    }
  }

  function resetRace() {
    playerPos = 0;
    enemyPos = 0;
    bossPos = 0;
    gameOver = false;
    nitroCharges = 3;
    playerProgress.style.width = '0%';
    enemyProgress.style.width = '0%';
    bossProgress.style.width = '0%';
    playerPosEl.textContent = '0';
    enemyPosEl.textContent = '0';
    bossPosEl.textContent = '0';
    gasBtn.disabled = false;
    nitroBtn.disabled = false;
    nitroBtn.textContent = '💥 NITRO (' + nitroCharges + ')';
    status.textContent = '🏎️ race to the finish!';
    status.className = 'status';
    playerCar.style.transform = 'scale(1)';
    playerCar.innerHTML = PLAYER_CAR;
    enemyCar.innerHTML = getRandomEnemyCar();
    bossCar.innerHTML = BOSS_CAR;
  }

  function movePlayer(amount) {
    if (gameOver) return;
    playerPos = Math.min(maxPos, playerPos + amount);
    playerProgress.style.width = playerPos + '%';
    playerPosEl.textContent = Math.floor(playerPos);
    playerCar.style.transform = 'scale(1.15)';
    setTimeout(() => playerCar.style.transform = 'scale(1)', 100);
    
    enemyPos = Math.min(maxPos, enemyPos + Math.floor(Math.random() * 8) + 2);
    enemyProgress.style.width = enemyPos + '%';
    enemyPosEl.textContent = Math.floor(enemyPos);
    
    bossPos = Math.min(maxPos, bossPos + Math.floor(Math.random() * 12) + 1);
    bossProgress.style.width = bossPos + '%';
    bossPosEl.textContent = Math.floor(bossPos);

    checkWinner();
  }

  function useNitro() {
    if (gameOver || nitroCharges <= 0) return;
    nitroCharges--;
    nitroBtn.textContent = '💥 NITRO (' + nitroCharges + ')';
    if (nitroCharges <= 0) nitroBtn.disabled = true;
    
    const boost = Math.floor(Math.random() * 20) + 15;
    playerPos = Math.min(maxPos, playerPos + boost);
    playerProgress.style.width = playerPos + '%';
    playerPosEl.textContent = Math.floor(playerPos);
    status.textContent = '💥 NITRO BOOST! +' + boost + '%';
    status.className = 'status nitro';
    
    setTimeout(() => {
      enemyPos = Math.min(maxPos, enemyPos + Math.floor(Math.random() * 5) + 1);
      enemyProgress.style.width = enemyPos + '%';
      enemyPosEl.textContent = Math.floor(enemyPos);
      
      bossPos = Math.min(maxPos, bossPos + Math.floor(Math.random() * 8) + 1);
      bossProgress.style.width = bossPos + '%';
      bossPosEl.textContent = Math.floor(bossPos);
      
      checkWinner();
    }, 200);
  }

  function checkWinner() {
    if (playerPos >= maxPos) {
      gameOver = true;
      wins++;
      winsEl.textContent = wins;
      raceCount++;
      saveStats();
      updateRaces();
      status.textContent = '🏆 YOU WIN! +1 win! 🏎️💨';
      status.className = 'status win';
      gasBtn.disabled = true;
      nitroBtn.disabled = true;
      return;
    }
    if (enemyPos >= maxPos || bossPos >= maxPos) {
      gameOver = true;
      raceCount++;
      updateRaces();
      status.textContent = '😤 YOU LOST! Try again!';
      status.className = 'status lose';
      gasBtn.disabled = true;
      nitroBtn.disabled = true;
    }
  }

  gasBtn.addEventListener('click', () => movePlayer(Math.floor(Math.random() * 10) + 4));
  nitroBtn.addEventListener('click', useNitro);
  resetBtn.addEventListener('click', resetRace);

  document.addEventListener('keydown', (e) => {
    if (e.key === ' ' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!gasBtn.disabled) gasBtn.click();
    }
    if (e.key === 'n' || e.key === 'N') {
      if (!nitroBtn.disabled) nitroBtn.click();
    }
  });

  loadStats();
  resetRace();
})();
</script>
</body>
</html>
`;

// ============================================
// BUILD PAYLOAD
// ============================================
function buildRacePayload(jid, resultText) {
    const responseId = 'loft-race-' + Date.now();

    const payload = {
        messageContextInfo: {
            deviceListMetadata: {},
            deviceListMetadataVersion: 2,
            messageSecret: "0cCzjnQ5ERoqM2QrQ7KjmMfxsyeWYu+61/chr2wioyE=",
            botMetadata: {
                messageDisclaimerText: "",
                botResponseId: responseId
            }
        },
        botForwardedMessage: {
            message: {
                richResponseMessage: {
                    messageType: 1,
                    submessages: [
                        {
                            messageType: 2,
                            messageText: resultText
                        }
                    ],
                    unifiedResponse: {
                        data: Buffer.from(JSON.stringify({
                            "response_id": responseId,
                            "sections": [
                                {
                                    "view_model": {
                                        "primitive": {
                                            "__typename": "MBNixelhdreamwhHtml",
                                            "payload": raceHtml,
                                            "trusted_sources": ["nixel.dev"]
                                        },
                                        "__typename": "GenAISingleLayoutViewModel"
                                    }
                                }
                            ]
                        })).toString('base64')
                    },
                    contextInfo: {
                        forwardingScore: 1,
                        isForwarded: true,
                        forwardedAiBotMessageInfo: {
                            botJid: "867051314767696@bot"
                        },
                        forwardOrigin: 4
                    }
                }
            }
        }
    };

    return { jid: jid, content: payload };
}

// ============================================
// MAIN COMMAND
// ============================================
module.exports = {
    name: "race",
    aliases: ["car", "racing"],
    category: "game",
    permissions: {
        coin: 0
    },
    description: "🏎️ Car Racing Game - Race to the finish!",
    usage: ".race",
    code: async (ctx) => {
        try {
            const payload = buildRacePayload(ctx.id, '🏎️ Car Racing - Race to the finish!');
            await sendHtmlPayload(ctx.core, payload);
        } catch (error) {
            console.error('[RACE] Error:', error);
            await ctx.reply(
                `🏎️ *Car Racing Game*\n\n` +
                `🚗 Race against 2 opponents!\n` +
                `💥 Use NITRO for speed boost!\n` +
                `⌨️ Space/Up = GAS | N = NITRO\n\n` +
                `📝 ${ctx.used.prefix}race - Play now!`
            );
        }
    }
};
