const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const templatePath = path.join(root, "src", "index.template.html");
const cssPath = path.join(root, "styles.css");
const wordsPath = path.join(root, "data", "words.js");
const appPath = path.join(root, "app.js");
const outPath = path.join(root, "index.html");

const template = fs.readFileSync(templatePath, "utf8");
const css = fs.readFileSync(cssPath, "utf8").trim();
const wordsJs = fs.readFileSync(wordsPath, "utf8").trim();
const appJs = fs.readFileSync(appPath, "utf8").trim();

const safeJs = (code) => code.replace(/<\/script>/gi, "<\\/script>");

const output = template
  .replace("<!-- INLINE_CSS -->", `<style>\n${css}\n  </style>`)
  .replace(
    "<!-- INLINE_SCRIPTS -->",
    `<script>\n${safeJs(wordsJs)}\n  </script>\n  <script>\n${safeJs(appJs)}\n  </script>`
  );

if (output.includes("<!-- INLINE_CSS -->") || output.includes("<!-- INLINE_SCRIPTS -->")) {
  throw new Error("Failed to inject inline CSS or scripts into index.html");
}

fs.writeFileSync(outPath, output, "utf8");
console.log(`Built self-contained index.html (${Buffer.byteLength(output, "utf8")} bytes)`);
