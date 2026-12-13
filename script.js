const MAX_SIZE = 100;
const PASSES_TO_FULL = 10;
const INK = "43, 45, 44";
const ARROWS = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
const KNOB_ANGLES = { line: -50, shade: 0, colour: 50 };

const toy = document.querySelector("#toy");
const screen = document.querySelector("#screen");
const sizeBox = document.querySelector("#size-box");
const sizeInput = document.querySelector("#size");
const sizeNote = document.querySelector("#size-note");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

let size = 16;
let pen = "line";
let lastCell = null;
let lastPoint = null;
let cursor = null;

function makeElement(className) {
  const element = document.createElement("div");
  element.className = className;
  return element;
}

// Rows share the height and cells share the width, so any grid fills the same screen.
function makeGrid(newSize) {
  size = newSize;
  const rows = Array.from({ length: size }, () => {
    const row = makeElement("row");
    row.append(...Array.from({ length: size }, () => makeElement("cell")));
    return row;
  });
  screen.replaceChildren(...rows);
  lastCell = null;
  moveCursor(rows[Math.floor(size / 2)].children[Math.floor(size / 2)]);
}

function moveCursor(cell) {
  cursor?.classList.remove("cursor");
  cursor = cell;
  cursor.classList.add("cursor");
}

const randomColour = () => Array.from({ length: 3 }, () => Math.floor(Math.random() * 256)).join(", ");

function draw(cell) {
  if (pen === "line") {
    cell.dataset.passes = PASSES_TO_FULL;
    cell.style.backgroundColor = `rgb(${INK})`;
    return;
  }
  const passes = Math.min(Number(cell.dataset.passes ?? 0) + 1, PASSES_TO_FULL);
  cell.dataset.passes = passes;
  const colour = pen === "shade" ? INK : randomColour();
  cell.style.backgroundColor = `rgba(${colour}, ${passes / PASSES_TO_FULL})`;
}

function cellAt(x, y) {
  const element = document.elementFromPoint(x, y);
  return element?.classList.contains("cell") ? element : null;
}

// Browsers report a fast pointer as a few far-apart points, so fill in the cells between them.
function drawTo(event) {
  const box = screen.getBoundingClientRect();
  const from = lastCell ? lastPoint : { x: event.clientX, y: event.clientY };
  const distance = Math.hypot(event.clientX - from.x, event.clientY - from.y);
  const steps = Math.max(1, Math.ceil(distance / (box.width / size / 2)));
  for (let step = 1; step <= steps; step++) {
    const part = step / steps;
    const cell = cellAt(from.x + (event.clientX - from.x) * part, from.y + (event.clientY - from.y) * part);
    if (cell && cell !== lastCell) draw(cell);
    if (cell) lastCell = cell;
  }
  if (lastCell) moveCursor(lastCell);
  lastPoint = { x: event.clientX, y: event.clientY };
}

const liftPen = () => {
  lastCell = null;
};

screen.addEventListener("pointerdown", (event) => {
  if (screen.hasPointerCapture(event.pointerId)) screen.releasePointerCapture(event.pointerId);
  drawTo(event);
});
screen.addEventListener("pointermove", drawTo);
screen.addEventListener("pointerleave", liftPen);
screen.addEventListener("pointercancel", liftPen);

screen.addEventListener("keydown", (event) => {
  const move = ARROWS[event.key];
  if (!move) return;
  event.preventDefault();
  const rows = [...screen.children];
  const within = (place) => Math.min(Math.max(place, 0), size - 1);
  const row = within(rows.indexOf(cursor.parentElement) + move[0]);
  const column = within([...cursor.parentElement.children].indexOf(cursor) + move[1]);
  moveCursor(rows[row].children[column]);
  draw(cursor);
});

document.querySelector("#clear").addEventListener("click", () => {
  makeGrid(size);
  if (reducedMotion.matches) return;
  const shake = [0, -10, 9, -7, 5, -2, 0].map((x) => ({ transform: `translateX(${x}px) rotate(${x / 6}deg)` }));
  toy.animate(shake, { duration: 420, easing: "ease-out" });
});

document.querySelector(".pen-list").addEventListener("change", (event) => {
  pen = event.target.value;
  turnKnob();
});

function turnKnob() {
  document.querySelector("#pen-knob").style.transform = `rotate(${KNOB_ANGLES[pen]}deg)`;
}

function showNote(text, isError) {
  sizeNote.textContent = text;
  sizeNote.classList.toggle("bad", isError);
  sizeInput.setAttribute("aria-invalid", isError);
}

document.querySelector("#new").addEventListener("click", () => {
  sizeInput.value = size;
  showNote(`From 1 to ${MAX_SIZE}. This clears your drawing.`, false);
  sizeBox.showModal();
  sizeInput.select();
});

document.querySelector("#cancel").addEventListener("click", () => sizeBox.close());

document.querySelector("#size-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const entered = sizeInput.value.trim();
  const wanted = Number(entered);
  if (!/^\d+$/.test(entered) || wanted < 1 || wanted > MAX_SIZE) {
    showNote(`Choose a whole number from 1 to ${MAX_SIZE}.`, true);
    sizeInput.select();
    return;
  }
  makeGrid(wanted);
  sizeBox.close();
});

pen = document.querySelector("[name=pen]:checked").value;
turnKnob();
makeGrid(size);
