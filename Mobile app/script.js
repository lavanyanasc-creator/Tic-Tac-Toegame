const WIN_LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

const MARK_SVGS = {
  X: `<svg class="mark mark-x" viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <path d="M16 16L48 48M48 16L16 48" stroke="currentColor" stroke-width="8" stroke-linecap="round"/>
      </svg>`,
  O: `<svg class="mark mark-o" viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <circle cx="32" cy="32" r="18" stroke="currentColor" stroke-width="8"/>
      </svg>`,
};

const state = {
  board: Array(9).fill(null),
  currentPlayer: "X",
  mode: "pvp", // "pvp" | "ai"
  difficulty: "medium", // "easy" | "medium" | "hard"
  humanMark: "X",
  gameOver: false,
  winningLine: null,
  aiThinking: false,
  scores: { X: 0, O: 0, draw: 0 },
};

let aiTimerId = null;

const elements = {
  cells: Array.from(document.querySelectorAll(".cell")),
  modeButtons: Array.from(document.querySelectorAll("[data-mode]")),
  humanButtons: Array.from(document.querySelectorAll("[data-human]")),
  aiOptions: document.getElementById("aiOptions"),
  difficultySelect: document.getElementById("difficultySelect"),
  statusBanner: document.getElementById("statusBanner"),
  scoreX: document.getElementById("scoreX"),
  scoreO: document.getElementById("scoreO"),
  scoreDraw: document.getElementById("scoreDraw"),
  labelX: document.getElementById("labelX"),
  labelO: document.getElementById("labelO"),
  cardX: document.getElementById("cardX"),
  cardO: document.getElementById("cardO"),
  newRoundBtn: document.getElementById("newRoundBtn"),
  resetScoresBtn: document.getElementById("resetScoresBtn"),
};

function getAiMark() {
  return state.humanMark === "X" ? "O" : "X";
}

function getPlayerName(mark) {
  if (state.mode === "pvp") {
    return `Player ${mark}`;
  }
  return mark === state.humanMark ? `You (${mark})` : `AI (${mark})`;
}

function evaluateBoard(board) {
  for (const line of WIN_LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], line };
    }
  }
  if (board.every((cell) => cell !== null)) {
    return { winner: "draw", line: null };
  }
  return null;
}

function getAvailableMoves(board) {
  const moves = [];
  for (let i = 0; i < board.length; i += 1) {
    if (board[i] === null) moves.push(i);
  }
  return moves;
}

function minimax(board, depth, isMaximizing, aiMark, humanMark) {
  const result = evaluateBoard(board);
  if (result) {
    if (result.winner === aiMark) return 10 - depth;
    if (result.winner === humanMark) return depth - 10;
    return 0;
  }

  const moves = getAvailableMoves(board);
  let bestScore = isMaximizing ? -Infinity : Infinity;

  for (const idx of moves) {
    board[idx] = isMaximizing ? aiMark : humanMark;
    const score = minimax(board, depth + 1, !isMaximizing, aiMark, humanMark);
    board[idx] = null;
    bestScore = isMaximizing ? Math.max(bestScore, score) : Math.min(bestScore, score);
  }

  return bestScore;
}

function getBestMove(board, aiMark, humanMark) {
  const moves = getAvailableMoves(board);
  // Play center immediately on an empty board to avoid unnecessary recursion.
  if (moves.length === 9) return 4;

  let bestScore = -Infinity;
  let bestMoves = [];

  for (const idx of moves) {
    board[idx] = aiMark;
    const score = minimax(board, 0, false, aiMark, humanMark);
    board[idx] = null;

    if (score > bestScore) {
      bestScore = score;
      bestMoves = [idx];
    } else if (score === bestScore) {
      bestMoves.push(idx);
    }
  }

  return bestMoves[Math.floor(Math.random() * bestMoves.length)];
}

function findImmediateWinningMove(board, mark) {
  for (const idx of getAvailableMoves(board)) {
    board[idx] = mark;
    const result = evaluateBoard(board);
    board[idx] = null;
    if (result && result.winner === mark) return idx;
  }
  return null;
}

function chooseAiMove() {
  const moves = getAvailableMoves(state.board);
  if (moves.length === 0) return null;

  const aiMark = getAiMark();
  const humanMark = state.humanMark;

  if (state.difficulty === "easy") {
    return moves[Math.floor(Math.random() * moves.length)];
  }

  if (state.difficulty === "medium") {
    const winMove = findImmediateWinningMove(state.board, aiMark);
    if (winMove !== null) return winMove;

    const blockMove = findImmediateWinningMove(state.board, humanMark);
    if (blockMove !== null) return blockMove;

    if (state.board[4] === null && Math.random() < 0.7) return 4;
    return moves[Math.floor(Math.random() * moves.length)];
  }

  return getBestMove([...state.board], aiMark, humanMark);
}

function updateCellAccessibility(cell, index, value) {
  const row = Math.floor(index / 3) + 1;
  const col = (index % 3) + 1;
  const content = value ? value : "empty";
  cell.setAttribute("aria-label", `Row ${row}, Column ${col}, ${content}`);
}

function render() {
  elements.cells.forEach((cell, idx) => {
    const value = state.board[idx];
    const nextMark = value || "";
    const isWinCell = state.winningLine ? state.winningLine.includes(idx) : false;

    if (cell.dataset.mark !== nextMark) {
      cell.dataset.mark = nextMark;
      cell.innerHTML = value ? MARK_SVGS[value] : "";
    }
    cell.classList.toggle("is-win", isWinCell);
    cell.disabled = Boolean(value) || state.gameOver || state.aiThinking;
    updateCellAccessibility(cell, idx, value);
  });

  elements.labelX.textContent = getPlayerName("X");
  elements.labelO.textContent = getPlayerName("O");
  elements.scoreX.textContent = String(state.scores.X);
  elements.scoreO.textContent = String(state.scores.O);
  elements.scoreDraw.textContent = String(state.scores.draw);

  elements.cardX.classList.toggle("is-turn", !state.gameOver && state.currentPlayer === "X");
  elements.cardO.classList.toggle("is-turn", !state.gameOver && state.currentPlayer === "O");

  elements.statusBanner.classList.remove("win", "draw");
  if (state.gameOver) {
    if (state.winningLine) {
      const winner = state.board[state.winningLine[0]];
      elements.statusBanner.textContent = `${getPlayerName(winner)} wins!`;
      elements.statusBanner.classList.add("win");
    } else {
      elements.statusBanner.textContent = "It's a draw!";
      elements.statusBanner.classList.add("draw");
    }
  } else if (state.aiThinking) {
    elements.statusBanner.textContent = `${getPlayerName(getAiMark())} is thinking...`;
  } else {
    elements.statusBanner.textContent = `${getPlayerName(state.currentPlayer)}'s turn`;
  }
}

function scheduleAiTurnIfNeeded() {
  if (
    state.mode !== "ai" ||
    state.gameOver ||
    state.currentPlayer !== getAiMark()
  ) {
    return;
  }

  state.aiThinking = true;
  render();

  aiTimerId = window.setTimeout(() => {
    aiTimerId = null;
    state.aiThinking = false;
    const move = chooseAiMove();
    if (move !== null) {
      applyMove(move);
    } else {
      render();
    }
  }, 320);
}

function applyMove(index) {
  if (state.gameOver || state.board[index] !== null) return;

  state.board[index] = state.currentPlayer;
  const outcome = evaluateBoard(state.board);

  if (outcome) {
    state.gameOver = true;
    state.winningLine = outcome.line;
    if (outcome.winner === "draw") {
      state.scores.draw += 1;
    } else {
      state.scores[outcome.winner] += 1;
    }
    render();
    return;
  }

  state.currentPlayer = state.currentPlayer === "X" ? "O" : "X";
  render();
  scheduleAiTurnIfNeeded();
}

function startNewRound() {
  if (aiTimerId !== null) {
    clearTimeout(aiTimerId);
    aiTimerId = null;
  }
  state.board.fill(null);
  state.currentPlayer = "X";
  state.gameOver = false;
  state.winningLine = null;
  state.aiThinking = false;
  render();
  scheduleAiTurnIfNeeded();
}

function resetScores() {
  state.scores = { X: 0, O: 0, draw: 0 };
  startNewRound();
}

function setMode(mode) {
  if (state.mode === mode) return;
  state.mode = mode;
  elements.modeButtons.forEach((btn) => {
    const active = btn.dataset.mode === mode;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", String(active));
  });
  elements.aiOptions.hidden = mode !== "ai";
  resetScores();
}

function setHumanMark(mark) {
  if (state.humanMark === mark) return;
  state.humanMark = mark;
  elements.humanButtons.forEach((btn) => {
    const active = btn.dataset.human === mark;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", String(active));
  });
  resetScores();
}

elements.cells.forEach((cell) => {
  cell.addEventListener("click", () => {
    if (state.aiThinking) return;
    if (state.mode === "ai" && state.currentPlayer !== state.humanMark) return;
    const index = Number(cell.dataset.index);
    applyMove(index);
  });
});

elements.modeButtons.forEach((btn) => {
  btn.addEventListener("click", () => setMode(btn.dataset.mode));
});

elements.humanButtons.forEach((btn) => {
  btn.addEventListener("click", () => setHumanMark(btn.dataset.human));
});

elements.difficultySelect.addEventListener("change", (event) => {
  state.difficulty = event.target.value;
  startNewRound();
});

elements.newRoundBtn.addEventListener("click", startNewRound);
elements.resetScoresBtn.addEventListener("click", resetScores);

render();
