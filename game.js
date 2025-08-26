// --- Game Constants ---
const CANVAS_W = 480;
const CANVAS_H = 360;
const TILE = 48;
const PLAYER_SIZE = 32;
const FRIEND_SIZE = 28;
const GURU_SIZE = 36;
const LEVELS = [
  { friends: 2, guruSpeed: 1.2, patrols: 2 },
  { friends: 3, guruSpeed: 1.5, patrols: 3 },
  { friends: 4, guruSpeed: 1.8, patrols: 4 },
  { friends: 5, guruSpeed: 2.1, patrols: 5 },
];

// --- Game State ---
let level = 0;
let score = 0;
let running = false;
let player, friends, guru, cheatMode, caught, guruType;
let spotlightIdx = 0;
let spotlightTimer = 0;
let spotlightTarget = null;
let guruChasing = false;
let chaseStep = 0;
let playerInSpotlight = false;
let guruAlert = false;

// --- Canvas Setup ---
const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const startBtn = document.getElementById('start-btn');
const leaderboardBtn = document.getElementById('leaderboard-btn');
const levelInfo = document.getElementById('level-info');
const scoreInfo = document.getElementById('score-info');

// --- Modal Elements ---
const nameModal = document.getElementById('name-modal');
const leaderboardModal = document.getElementById('leaderboard-modal');
const playerNameInput = document.getElementById('player-name');
const saveScoreBtn = document.getElementById('save-score-btn');
const closeLeaderboardBtn = document.getElementById('close-leaderboard-btn');
const leaderboardList = document.getElementById('leaderboard-list');

// --- Leaderboard Functions ---
function getLeaderboard() {
  const leaderboard = localStorage.getItem('janganNyontekLeaderboard');
  return leaderboard ? JSON.parse(leaderboard) : [];
}

function saveLeaderboard(leaderboard) {
  localStorage.setItem('janganNyontekLeaderboard', JSON.stringify(leaderboard));
}

function addScore(name, score) {
  const leaderboard = getLeaderboard();
  const newScore = { name, score, date: new Date().toLocaleDateString() };
  leaderboard.push(newScore);
  leaderboard.sort((a, b) => b.score - a.score);
  leaderboard.splice(10); // Keep only top 10
  saveLeaderboard(leaderboard);
}

function showLeaderboard() {
  const leaderboard = getLeaderboard();
  leaderboardList.innerHTML = '';
  
  if (leaderboard.length === 0) {
    leaderboardList.innerHTML = '<p style="text-align: center; color: #888;">Belum ada skor tersimpan</p>';
    return;
  }
  
  leaderboard.forEach((entry, index) => {
    const item = document.createElement('div');
    item.className = 'leaderboard-item';
    item.innerHTML = `
      <span class="rank">${index + 1}</span>
      <span class="name">${entry.name}</span>
      <span class="score">${entry.score}</span>
    `;
    leaderboardList.appendChild(item);
  });
}

function showNameModal() {
  nameModal.style.display = 'block';
  playerNameInput.focus();
}

function hideNameModal() {
  nameModal.style.display = 'none';
  playerNameInput.value = '';
}

function showLeaderboardModal() {
  showLeaderboard();
  leaderboardModal.style.display = 'block';
}

function hideLeaderboardModal() {
  leaderboardModal.style.display = 'none';
}

// --- Utility ---
function randInt(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
function randomGuruType() { return Math.random() < 0.5 ? 'pria' : 'wanita'; }

// --- Entity Drawing ---
function drawPlayer(x, y) {
  ctx.save();
  ctx.font = '32px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('👦', x, y+8);
  ctx.restore();
}
function drawFriend(x, y) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, FRIEND_SIZE/2, 0, 2*Math.PI);
  ctx.fillStyle = '#43aa8b';
  ctx.fill();
  ctx.strokeStyle = '#155d27';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Teman', x, y+4);
  ctx.restore();
}
function drawGuru(x, y, type) {
  ctx.save();
  ctx.font = '36px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(type === 'pria' ? '👨‍🏫' : '👩‍🏫', x, y+10);
  // Tanda seru jika alert
  if (guruAlert) {
    ctx.font = 'bold 24px sans-serif';
    ctx.fillStyle = '#f44336';
    ctx.fillText('!', x+15, y-5);
  }
  ctx.restore();
}
function drawDesk(x, y) {
  ctx.save();
  ctx.fillStyle = '#b7e4c7';
  ctx.fillRect(x-22, y+12, 44, 12);
  ctx.restore();
}

function drawSpotlight(gx, gy, tx, ty, isRed) {
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.strokeStyle = isRed ? '#f44336' : '#fff200';
  ctx.lineWidth = 32;
  ctx.beginPath();
  ctx.moveTo(gx, gy);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.restore();
}

// --- Layout ---
function getFriendPositions(n) {
  const pos = [];
  for (let i=0; i<n; i++) {
    pos.push({ x: 120 + i*70, y: 220 });
  }
  return pos;
}

// --- Game Logic ---
function resetGame() {
  running = false;
  caught = false;
  cheatMode = false;
  guruChasing = false;
  chaseStep = 0;
  playerInSpotlight = false;
  guruAlert = false;
  player = { x: CANVAS_W/2, y: 320, vx: 0, vy: 0 };
  friends = getFriendPositions(LEVELS[level].friends).map(p => ({...p, cheated: false}));
  guruType = randomGuruType();
  guru = { x: 60, y: 80 };
  spotlightIdx = 0;
  spotlightTimer = 0;
  spotlightTarget = friends[0];
  updateUI();
  drawAll();
}

function updateUI() {
  levelInfo.textContent = `Level: ${level+1}`;
  scoreInfo.textContent = `Skor: ${score}`;
}

function drawAll() {
  ctx.clearRect(0,0,CANVAS_W,CANVAS_H);
  // Draw desks
  friends.forEach(f => drawDesk(f.x, f.y));
  // Draw spotlight
  if (spotlightTarget) {
    let isRed = playerInSpotlight || (caught && guruChasing);
    drawSpotlight(guru.x, guru.y, spotlightTarget.x, spotlightTarget.y, isRed);
  }
  // Draw player
  drawPlayer(player.x, player.y);
  // Draw friends
  friends.forEach(f => drawFriend(f.x, f.y));
  // Draw guru
  drawGuru(guru.x, guru.y, guruType);
  // Draw board
  ctx.save();
  ctx.fillStyle = '#fff';
  ctx.fillRect(160, 20, 160, 32);
  ctx.strokeStyle = '#333';
  ctx.strokeRect(160, 20, 160, 32);
  ctx.font = 'bold 16px sans-serif';
  ctx.fillStyle = '#333';
  ctx.textAlign = 'center';
  ctx.fillText('Ujian Nasional', 240, 42);
  ctx.restore();
  // If caught
  if (caught && !guruChasing) {
    ctx.save();
    ctx.globalAlpha = 0.7;
    ctx.fillStyle = '#f44336';
    ctx.fillRect(0,0,CANVAS_W,CANVAS_H);
    ctx.globalAlpha = 1;
    ctx.font = 'bold 32px sans-serif';
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.fillText('Ketahuan Nyontek!', CANVAS_W/2, CANVAS_H/2-10);
    ctx.font = '18px sans-serif';
    ctx.fillText('Guru menjewer kamu!', CANVAS_W/2, CANVAS_H/2+20);
    ctx.restore();
  }
  if (caught && guruChasing && chaseStep >= 1) {
    ctx.save();
    ctx.globalAlpha = 0.7;
    ctx.fillStyle = '#f44336';
    ctx.fillRect(0,0,CANVAS_W,CANVAS_H);
    ctx.globalAlpha = 1;
    ctx.font = 'bold 32px sans-serif';
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.fillText('Ketahuan Nyontek!', CANVAS_W/2, CANVAS_H/2-10);
    ctx.font = '18px sans-serif';
    ctx.fillText('Guru menjewer kamu!', CANVAS_W/2, CANVAS_H/2+20);
    ctx.restore();
  }
}

function startGame() {
  level = 0;
  score = 0;
  nextLevel();
}

function nextLevel() {
  if (level >= LEVELS.length) {
    showWin();
    return;
  }
  resetGame();
  running = true;
  requestAnimationFrame(gameLoop);
}

function showWin() {
  running = false;
  ctx.save();
  ctx.clearRect(0,0,CANVAS_W,CANVAS_H);
  ctx.font = 'bold 28px sans-serif';
  ctx.fillStyle = '#2d6a4f';
  ctx.textAlign = 'center';
  ctx.fillText('Selamat!', CANVAS_W/2, CANVAS_H/2-10);
  ctx.font = '18px sans-serif';
  ctx.fillText('Kamu lulus dengan jujur!', CANVAS_W/2, CANVAS_H/2+20);
  ctx.restore();
  
  // Check if this is a high score
  const leaderboard = getLeaderboard();
  const isHighScore = leaderboard.length < 10 || score > leaderboard[leaderboard.length - 1].score;
  
  if (isHighScore) {
    setTimeout(() => {
      showNameModal();
    }, 2000);
  }
}

function gameLoop() {
  if (!running) return;
  update();
  drawAll();
  if (!caught || (guruChasing && chaseStep < 1)) requestAnimationFrame(gameLoop);
}

function update() {
  if (caught && guruChasing) {
    // Guru bergerak ke player
    let dx = player.x - guru.x;
    let dy = player.y - guru.y;
    let dist = Math.sqrt(dx*dx+dy*dy);
    if (dist > 2) {
      guru.x += dx/dist * 3.5;
      guru.y += dy/dist * 3.5;
    } else {
      chaseStep = 1;
      guruChasing = false;
      setTimeout(() => {
        resetGame();
        // Check if this is a high score
        const leaderboard = getLeaderboard();
        const isHighScore = leaderboard.length < 10 || score > leaderboard[leaderboard.length - 1].score;
        
        if (isHighScore) {
          showNameModal();
        }
      }, 1800);
    }
    return;
  }
  // Player movement
  player.x += player.vx;
  player.y += player.vy;
  // Batas gerak
  player.x = Math.max(PLAYER_SIZE/2, Math.min(CANVAS_W-PLAYER_SIZE/2, player.x));
  player.y = Math.max(PLAYER_SIZE/2, Math.min(CANVAS_H-PLAYER_SIZE/2, player.y));
  // Spotlight logic: ganti target tiap 2 detik
  spotlightTimer += 1/60;
  if (spotlightTimer > 2) {
    spotlightIdx = (spotlightIdx+1)%friends.length;
    spotlightTarget = friends[spotlightIdx];
    spotlightTimer = 0;
  }
  // Cek player di spotlight
  playerInSpotlight = isPlayerInSpotlight();
  // Guru alert jika player di spotlight
  guruAlert = playerInSpotlight;
  // Jika player masuk spotlight, guru langsung mengejar dan game over
  if (playerInSpotlight && !caught) {
    caught = true;
    guruChasing = true;
    chaseStep = 0;
    return;
  }
  // Cek berhasil ke meja teman
  checkFriendReached();
}

function isPlayerInSpotlight() {
  // Cek apakah player berada di jalur spotlight (dalam radius 24px dari garis guru->meja teman)
  if (!spotlightTarget) return false;
  let gx = guru.x, gy = guru.y;
  let tx = spotlightTarget.x, ty = spotlightTarget.y;
  let px = player.x, py = player.y;
  // Hitung jarak titik ke garis
  let A = px - gx;
  let B = py - gy;
  let C = tx - gx;
  let D = ty - gy;
  let dot = A*C + B*D;
  let len_sq = C*C + D*D;
  let param = len_sq !== 0 ? dot / len_sq : -1;
  let xx, yy;
  if (param < 0) { xx = gx; yy = gy; }
  else if (param > 1) { xx = tx; yy = ty; }
  else { xx = gx + param * C; yy = gy + param * D; }
  let dx = px - xx;
  let dy = py - yy;
  let dist = Math.sqrt(dx*dx + dy*dy);
  // Spotlight hanya aktif di antara guru dan meja
  let inSegment = param >= 0 && param <= 1;
  return dist < 24 && inSegment;
}

function checkFriendReached() {
  // Cek apakah player berhasil mencapai meja teman
  for (let f of friends) {
    if (!f.cheated && Math.abs(player.x-f.x)<36 && Math.abs(player.y-f.y)<36) {
      f.cheated = true;
      score++;
      updateUI();
      // Semua teman sudah dicheat? Next level
      if (friends.every(ff=>ff.cheated)) {
        level++;
        setTimeout(nextLevel, 1200);
      }
      break;
    }
  }
}

// --- Input ---
document.addEventListener('keydown', e => {
  if (!running || caught) return;
  
  // Prevent default untuk spasi dan enter agar tidak mempengaruhi scroll
  if (e.key === ' ' || e.key === 'Enter') {
    e.preventDefault();
  }
  
  // Movement controls
  if (e.key==='ArrowLeft'||e.key==='a') player.vx = -2.5;
  if (e.key==='ArrowRight'||e.key==='d') player.vx = 2.5;
  if (e.key==='ArrowUp'||e.key==='w') player.vy = -2.5;
  if (e.key==='ArrowDown'||e.key==='s') player.vy = 2.5;
  
  // Cheat action
  if (e.key===' ' && !cheatMode) {
    cheatMode = true;
    setTimeout(() => {
      cheatMode = false;
    }, 700);
  }
});

document.addEventListener('keyup', e => {
  if (e.key==='ArrowLeft'||e.key==='a'||e.key==='ArrowRight'||e.key==='d') player.vx = 0;
  if (e.key==='ArrowUp'||e.key==='w'||e.key==='ArrowDown'||e.key==='s') player.vy = 0;
});

// --- Event Listeners ---
startBtn.onclick = startGame;
leaderboardBtn.onclick = showLeaderboardModal;
saveScoreBtn.onclick = () => {
  const name = playerNameInput.value.trim();
  if (name) {
    addScore(name, score);
    hideNameModal();
    resetGame();
  }
};
closeLeaderboardBtn.onclick = hideLeaderboardModal;

// Enter key untuk save score
playerNameInput.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') {
    saveScoreBtn.click();
  }
});

// --- Inisialisasi ---
resetGame(); 