import { readdirSync, readFileSync } from "node:fs";

const FOLDER = "src/day/styles/";

/** Every rule of Day, without the comments, for the tests that watch over them. */
export const readStyles = () =>
  readdirSync(FOLDER)
    .filter((file) => file.endsWith(".css") && file !== "index.css")
    .map((file) => readFileSync(FOLDER + file, "utf8"))
    .join("\n")
    .replace(/\/\*[\s\S]*?\*\//g, "");
