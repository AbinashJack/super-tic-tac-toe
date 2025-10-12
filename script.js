const gameContainer = document.getElementById('game-container');
const status = document.getElementById('status');
const resetBtn = document.getElementById('reset');
let currentPlayer = 'X';
let activeBoard = null;
let smallBoards = Array(9).fill(null).map(() => Array(9).fill(''));
let bigBoard = Array(9).fill('');

// --- Simple sound helper using Web Audio API ---
const AudioCtx = window.AudioContext || window.webkitAudioContext;
const audioCtx = AudioCtx ? new AudioCtx() : null;

function playTone(frequency = 440, type = 'sine', duration = 0.08, gain = 0.08) {
    if (!audioCtx) return;
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = type;
    o.frequency.value = frequency;
    g.gain.value = gain;
    o.connect(g);
    g.connect(audioCtx.destination);
    o.start();
    o.stop(audioCtx.currentTime + duration);
}

function playMoveSound() { playTone(880, 'sine', 0.06, 0.06); }
function playInvalidSound() { playTone(220, 'square', 0.12, 0.06); }
function playSmallWinSound() { playTone(660, 'triangle', 0.18, 0.09); }
function playBigWinSound() { playTone(1320, 'sawtooth', 0.4, 0.14); }
function playResetSound() { playTone(520, 'sine', 0.12, 0.08); }

// Create the game board
function initBoard() {
    gameContainer.innerHTML = '';
    for (let i = 0; i < 9; i++) {
        const board = document.createElement('div');
        board.className = 'small-board';
        board.dataset.index = i;
        for (let j = 0; j < 9; j++) {
            const cell = document.createElement('div');
            cell.className = 'cell';
            cell.dataset.index = j;
            cell.onclick = () => makeMove(i, j);
            board.appendChild(cell);
        }
        gameContainer.appendChild(board);
    }
    updateBoards();
}

// Handle a move
function makeMove(boardIdx, cellIdx) {
    // invalid move checks
    if (bigBoard[boardIdx] || smallBoards[boardIdx][cellIdx] || (activeBoard !== null && activeBoard !== boardIdx)) {
        playInvalidSound();
        return;
    }

    // place move
    smallBoards[boardIdx][cellIdx] = currentPlayer;
    updateCell(boardIdx, cellIdx);
    playMoveSound();

    // did this small board get won?
    if (checkSmallWin(boardIdx)) {
        bigBoard[boardIdx] = currentPlayer;
        // fill all cells in that small board with the winner char
        for (let k = 0; k < 9; k++) smallBoards[boardIdx][k] = currentPlayer;
        // update DOM for all cells in that board
        const boardEl = document.querySelectorAll('.small-board')[boardIdx];
        Array.from(boardEl.children).forEach((c, idx) => {
            c.textContent = currentPlayer;
            c.classList.remove('disabled');
        });
        boardEl.classList.add('won');
        playSmallWinSound();
    }

    // next active board logic
    activeBoard = bigBoard[cellIdx] ? null : cellIdx;

    // check for overall win
    if (checkBigWin()) {
        status.textContent = `${currentPlayer} wins!`;
        // highlight big win boards
        highlightBigWin(currentPlayer);
        disableAll();
        playBigWinSound();
        return;
    }

    // switch player
    currentPlayer = currentPlayer === 'X' ? 'O' : 'X';
    status.textContent = `${currentPlayer}'s turn | ${activeBoard === null ? 'Any' : activeBoard + 1}`;
    updateBoards();
}

// Update a cell’s display
function updateCell(boardIdx, cellIdx) {
    const board = gameContainer.children[boardIdx];
    const cell = board.children[cellIdx];
    cell.textContent = smallBoards[boardIdx][cellIdx];
}

// Check for a small board win
function checkSmallWin(boardIdx) {
    const b = smallBoards[boardIdx];
    const wins = [
        [0,1,2], [3,4,5], [6,7,8], // Rows
        [0,3,6], [1,4,7], [2,5,8], // Columns
        [0,4,8], [2,4,6]           // Diagonals
    ];
    return wins.some(w => w.every(i => b[i] === currentPlayer));
}

// Check for a big board win
function checkBigWin() {
    const wins = [
        [0,1,2], [3,4,5], [6,7,8], // Rows
        [0,3,6], [1,4,7], [2,5,8], // Columns
        [0,4,8], [2,4,6]           // Diagonals
    ];
    return wins.some(w => w.every(i => bigBoard[i] === currentPlayer));
}

// Update playable boards
function updateBoards() {
    Array.from(gameContainer.children).forEach((board, idx) => {
        const cells = board.children;
        Array.from(cells).forEach(cell => {
            cell.classList.toggle('disabled', bigBoard[idx] || (activeBoard !== null && activeBoard !== idx));
        });
    });
}

// Disable all cells
function disableAll() {
    document.querySelectorAll('.cell').forEach(cell => cell.classList.add('disabled'));
}

function highlightBigWin(winner) {
    // add a class to the overall game container to allow CSS animation
    document.getElementById('game').classList.add('big-win');
    // change all chars to the winning char for nicer effect
    document.querySelectorAll('.cell').forEach(cell => {
        const parentBoard = cell.parentElement;
        const idx = Number(parentBoard.dataset.index);
        if (bigBoard[idx]) {
            cell.textContent = winner;
        }
    });
}

// Reset the game
function resetGame() {
    currentPlayer = 'X';
    activeBoard = null;
    smallBoards = Array(9).fill(null).map(() => Array(9).fill(''));
    bigBoard = Array(9).fill('');
    status.textContent = `${currentPlayer}'s turn | Any`;
    // clear big-win class if present
    document.getElementById('game').classList.remove('big-win');
    playResetSound();
    initBoard();
}

// Set up event listener and start
resetBtn.onclick = resetGame;
initBoard();