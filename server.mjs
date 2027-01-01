// FIXTURE for a Normascope privacy test. All data is fake.
import { createServer } from "node:http";
import { readFileSync } from "node:fs";

const page = (body, css = "") => `<!doctype html><html><head><title>Fixture</title><style>
  body { margin: 0; background: #fff; color: #333; font: 16px sans-serif; min-height: 420px }
  h1 { margin: 24px 40px; font-size: 22px }
  .private { position: absolute; left: 40px; top: 90px; width: 220px; height: 60px; background: #f0f; color: #a0a }
  #button { position: absolute; left: 40px; top: 260px; width: 180px; height: 48px }
  ${css}</style></head><body>${body}</body></html>`;

createServer((req, res) => {
  // Read on every request: the steps change content.json, not this file.
  const { step, button, notFound } = JSON.parse(readFileSync(new URL("content.json", import.meta.url), "utf8"));
  const other = `http://127.0.0.1:${req.socket.localPort}`; // another site than localhost
  const secret = `FIXTURE CANARY ${step}`;
  const mark = (attributes = "") => `<div class="private" data-norma-private ${attributes}>${secret}</div>`;
  const frame = (name, body, css) => page(`<h1>Fixture: ${name}</h1>${body}<div id="button" style="background:${button}"></div>`, css);
  const pages = {
    "/": () => frame("nothing private", ""),
    "/marked": () => frame("marked element", mark()),
    "/region": () => frame("configured region", mark().replace("data-norma-private", "")),
    "/all": () => frame("private all over", mark()).replace("<body>", "<body data-norma-private>"),
    "/component": () => frame("mark inside an open web component", `<fixture-card></fixture-card><script>
      customElements.define("fixture-card", class extends HTMLElement { connectedCallback() {
        this.attachShadow({ mode: "open" }).innerHTML = '<div data-norma-private style="position:absolute;left:40px;top:90px;width:220px;height:60px;background:#f0f;color:#a0a">${secret}</div>'; } });
      </script>`),
    "/same-site-frame": () => frame("mark inside a frame from this site", '<iframe src="/inside" style="position:absolute;left:0;top:70px;width:300px;height:120px;border:0"></iframe>'),
    "/inside": () => page(mark().replace('class="private"', 'class="private" style="top:20px"')),
    "/other-site-frame": () => frame("frame from another site, marked on its element", `<iframe data-norma-private src="${other}/inside" style="position:absolute;left:0;top:70px;width:300px;height:120px;border:0"></iframe>`),
    // The icon sits outside its element's box, as an icon font's glyph can.
    "/icon": () => frame("icon outside its box", mark('id="icon"'), "#icon::after { content: '\\25C6'; position: absolute; left: 226px; top: 4px; font-size: 40px; color: #f0f }"),
    "/text-shadow": () => frame("text shadow", mark('id="shadow"'), "#shadow { background: none; text-shadow: 0 34px 6px #f0f, 12px -20px 4px #f0f }"),
    "/filter": () => frame("filter", mark('id="filter"'), "#filter { filter: drop-shadow(16px 18px 9px #f0f) }"),
    // Step 6: says "not found" while content.json asks for it, so Approve baseline stops.
    "/stops": () => notFound ? page("<h1>404: this page could not be found.</h1>" + mark()) : frame("stops the approval", mark()),
  };
  const found = pages[new URL(req.url, "http://localhost").pathname];
  res.writeHead(found ? 200 : 404, { "content-type": "text/html; charset=utf-8" });
  res.end(found ? found() : "");
}).listen(Number(process.env.PORT ?? 3000), () => console.log("fixture app ready"));
