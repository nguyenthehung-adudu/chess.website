// Nhạc nền
const music = document.getElementById("bg-music");
const toggleBtn = document.getElementById("toggle-music");

toggleBtn.addEventListener("click", () => {
  if (music.paused) {
    music.play();
    toggleBtn.textContent = "🔊 Tắt nhạc";
  } else {
    music.pause();
    toggleBtn.textContent = "🔈 Bật nhạc";
  }
});

// Chơi caro
document.querySelectorAll(".caro-board .cell").forEach(cell => {
  cell.addEventListener("click", () => {
    if (cell.textContent === "") {
      cell.textContent = "X"; // Có thể thêm turn switch sau
    }
  });
});
