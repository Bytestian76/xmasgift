export function powder(){
  // Only the edges of the sheet get a foreground flake.
  return `<div class="np-powder" aria-hidden="true">${"<i></i>".repeat(5)}</div>`;
}
