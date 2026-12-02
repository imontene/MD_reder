// Renders the prototype: embeds the fonts in the stylesheet (mdrender refuses file: URLs while
// printing) and converts libro.md with mdrender. Run from the repository root after
// `npm run build`:  node docs/prototipos/popular_science/render.mjs
// With PS_OUT=file.html it writes the HTML instead of libro.pdf (to inspect the markup).
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../../..");
const inter = path.join(root, "node_modules/inter-ui/web");

const css = readFileSync(path.join(here, "popular_science.css"), "utf8").replace(
  /url\("(fonts|inter)\/([^"]+\.woff2)"\)/g,
  (_, dir, file) => {
    const source = dir === "fonts" ? path.join(here, "fonts", file) : path.join(inter, file);
    return `url("data:font/woff2;base64,${readFileSync(source).toString("base64")}")`;
  },
);
const stylesheet = path.join(mkdtempSync(path.join(tmpdir(), "popular-science-")), "theme.css");
writeFileSync(stylesheet, css);

execFileSync(
  process.execPath,
  [
    path.join(root, "dist/bin.js"),
    path.join(here, "libro.md"),
    "--theme",
    "light",
    "--css",
    stylesheet,
    "--font",
    "inter",
    "--page-size",
    "Letter",
    "--no-page-numbers",
    "--toc-depth",
    "1",
    "--mermaid-theme",
    "neutral",
    ...(process.env.PS_OUT
      ? ["--format", "html", "-o", process.env.PS_OUT]
      : ["-o", path.join(here, "libro.pdf")]),
  ],
  { stdio: "inherit" },
);
