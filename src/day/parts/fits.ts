/** Whether a name takes no more than two lines below a box, as wide as one is on the smallest iPhone.
 * It is about the room it takes, not its letters: "Illi" is half as wide as "Wwww". */
export function fits(name: string): boolean {
  const measured = document.createElement("div");
  measured.className = "fits";
  for (const part of name.split(" ")) {
    const word = document.createElement("span");
    word.textContent = part;
    measured.append(word, " ");
  }
  (document.querySelector(".day") ?? document.body).append(measured);
  const enough = measured.scrollHeight <= measured.clientHeight;
  measured.remove();
  return enough;
}
