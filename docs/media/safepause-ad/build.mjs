import { readFileSync, writeFileSync } from "node:fs";
const src = readFileSync("src.template", "utf8");
const fonts = readFileSync("assets/fonts.css", "utf8");
const app = readFileSync("app.js", "utf8");
const out = src
  .replace("/*FONTS*/", () => fonts)
  .replace("/*APP*/", () => app)
  .replace('https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js', "assets/gsap.min.js");
writeFileSync("index.html", out);
console.log("index.html", out.length);
