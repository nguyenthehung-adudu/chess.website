const boardEl = document.getElementById("chessboard");
const socket = io();

let role = window.role; // "white" hoặc "black"
let roomId = window.roomId;
let username = window.username;

let board = [];
let selectedCell = null;

// --- Khởi tạo bàn cờ ---
function initBoard() {
  board = [
    [
      { type: "r", color: "b" }, { type: "n", color: "b" }, { type: "b", color: "b" },
      { type: "q", color: "b" }, { type: "k", color: "b" }, { type: "b", color: "b" },
      { type: "n", color: "b" }, { type: "r", color: "b" }
    ],
    Array(8).fill({ type: "p", color: "b" }),
    ...Array(4).fill(Array(8).fill(null)),
    Array(8).fill({ type: "p", color: "w" }),
    [
      { type: "r", color: "w" }, { type: "n", color: "w" }, { type: "b", color: "w" },
      { type: "q", color: "w" }, { type: "k", color: "w" }, { type: "b", color: "w" },
      { type: "n", color: "w" }, { type: "r", color: "w" }
    ]
  ];
}

// --- Render bàn cờ ---
function renderBoard() {
  boardEl.innerHTML = "";
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const cell = document.createElement("div");
      cell.classList.add("cell");
      cell.dataset.row = row;
      cell.dataset.col = col;

      // màu ô
      if ((row + col) % 2 === 0) {
        cell.style.background = "#f0d9b5"; // sáng
      } else {
        cell.style.background = "#b58863"; // tối
      }

      // quân cờ
      const piece = board[row][col];
      if (piece) {
        cell.textContent = getPieceSymbol(piece);
        cell.style.color = piece.color === "w" ? "white" : "black";
      }

      cell.addEventListener("click", () => onCellClick(cell));
      boardEl.appendChild(cell);
    }
  }
}

// --- Biểu tượng quân cờ ---
function getPieceSymbol(piece) {
  const symbols = {
    p: "♙", r: "♖", n: "♘", b: "♗", q: "♕", k: "♔"
  };
  const symbolsBlack = {
    p: "♟", r: "♜", n: "♞", b: "♝", q: "♛", k: "♚"
  };
  return piece.color === "w" ? symbols[piece.type] : symbolsBlack[piece.type];
}

// --- Khi click vào ô ---
function onCellClick(cell) {
  const row = parseInt(cell.dataset.row);
  const col = parseInt(cell.dataset.col);
  const piece = board[row][col];

  if (selectedCell) {
    const fromRow = parseInt(selectedCell.dataset.row);
    const fromCol = parseInt(selectedCell.dataset.col);
    const movingPiece = board[fromRow][fromCol];

    if (isValidMove(movingPiece, fromRow, fromCol, row, col)) {
      // Ăn quân vua => kết thúc
      if (board[row][col] && board[row][col].type === "k") {
        alert(`${movingPiece.color === "w" ? "Trắng" : "Đen"} thắng!`);
      }

      // Thực hiện di chuyển
      board[row][col] = movingPiece;
      board[fromRow][fromCol] = null;

      socket.emit("move", {
        room: roomId,
        from: { row: fromRow, col: fromCol },
        to: { row, col },
        piece: movingPiece
      });

      clearHighlights();
      renderBoard();
      selectedCell = null;
    } else {
      clearHighlights();
      selectedCell = null;
    }
  } else {
    if (piece && ((role === "white" && piece.color === "w") || (role === "black" && piece.color === "b"))) {
      selectedCell = cell;
      highlightCell(cell, piece);
    }
  }
}

// --- Highlight ô được chọn ---
function highlightCell(cell, piece) {
  if (piece.color === "w") {
    cell.style.outline = "3px solid white"; // viền trắng
  } else {
    cell.style.outline = "3px solid yellow"; // viền vàng
  }
}

// --- Reset highlight ---
function clearHighlights() {
  const cells = document.querySelectorAll(".cell");
  cells.forEach(c => {
    const r = parseInt(c.dataset.row);
    const co = parseInt(c.dataset.col);
    c.style.outline = "none";
    c.style.background = ((r + co) % 2 === 0) ? "#f0d9b5" : "#b58863";
  });
}

// --- Luật đi cơ bản ---
function isValidMove(piece, fromRow, fromCol, toRow, toCol) {
  if (!piece) return false;

  const target = board[toRow][toCol];
  if (target && target.color === piece.color) return false;

  const dr = toRow - fromRow;
  const dc = toCol - fromCol;

  switch (piece.type) {
    case "p": // Pawn
      const dir = piece.color === "w" ? -1 : 1;
      if (dc === 0 && !target) {
        if (dr === dir) return true;
        if ((piece.color === "w" && fromRow === 6 && dr === -2 && !board[5][fromCol]) ||
            (piece.color === "b" && fromRow === 1 && dr === 2 && !board[2][fromCol])) {
          return true;
        }
      }
      if (Math.abs(dc) === 1 && dr === dir && target) return true;
      return false;

    case "r": // Rook
      if (dr !== 0 && dc !== 0) return false;
      return clearPath(fromRow, fromCol, toRow, toCol);

    case "n": // Knight
      return (Math.abs(dr) === 2 && Math.abs(dc) === 1) ||
             (Math.abs(dr) === 1 && Math.abs(dc) === 2);

    case "b": // Bishop
      if (Math.abs(dr) !== Math.abs(dc)) return false;
      return clearPath(fromRow, fromCol, toRow, toCol);

    case "q": // Queen
      if (dr === 0 || dc === 0 || Math.abs(dr) === Math.abs(dc)) {
        return clearPath(fromRow, fromCol, toRow, toCol);
      }
      return false;

    case "k": // King
      return Math.abs(dr) <= 1 && Math.abs(dc) <= 1;
  }
  return false;
}

// --- Kiểm tra đường đi thông thoáng ---
function clearPath(fromRow, fromCol, toRow, toCol) {
  const dr = Math.sign(toRow - fromRow);
  const dc = Math.sign(toCol - fromCol);
  let r = fromRow + dr, c = fromCol + dc;
  while (r !== toRow || c !== toCol) {
    if (board[r][c]) return false;
    r += dr; c += dc;
  }
  return true;
}

// --- Socket nhận di chuyển ---
socket.on("move", data => {
  const { from, to, piece } = data;
  board[to.row][to.col] = piece;
  board[from.row][from.col] = null;
  renderBoard();
});

// --- Join phòng ---
socket.emit("join_room", { room: roomId, username });

// --- Khởi tạo ---
initBoard();
renderBoard();
