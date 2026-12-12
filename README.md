# Live Stats for Presentations

A Figma plugin that turns slide text layers into a live poll dashboard. Layers named `stats:*` are updated over a WebSocket every time someone votes — during a talk, the slide counts up in front of the audience, no manual editing and no second screen.

Works in **Figma** and **Figma Slides** (`editorType: ["figma", "slides"]`).

![Data flow](docs/flow.svg)

## How it works

1. The plugin UI opens a WebSocket and subscribes to a poll id.
2. Your backend (or the bundled demo server) pushes `stats` messages with the current counts.
3. `code.js` finds every text layer whose name starts with `stats:` and rewrites its characters — total, question text or one option per layer.

The panel can be hidden: the connection and updates keep running while the audience only sees the slide.

## Quick start

### 1. Run the demo server

```bash
cd demo
npm install
npm start          # ws://localhost:3001, votes every 2.5 s
```

Press `1`, `2`, `3` in the terminal to add votes manually. `PORT`, `POLL_ID`, `QUESTION` and `AUTO_VOTE_MS` are read from the environment.

### 2. Load the plugin in Figma

1. **Resources** → **Plugins** → **Development** → **Import plugin from manifest…**
2. Pick `manifest.json` from this folder.
3. Run **Live Stats for Presentations** from **Plugins** → **Development**.

### 3. Prepare the slide

Add text layers named after the data you want to show:

| Layer name | Rendered value |
| --- | --- |
| `stats:total` | total number of answers |
| `stats:question` | poll question |
| `stats:yes` | option by id — `Да: 42 (58%)` |
| `stats:0`, `stats:1` | option by index in `optionIds` |

Then connect: enter `ws://localhost:3001` and the poll id (`poll-1` by default), press **Подключиться**. Both values are stored in `figma.clientStorage`, so the next run starts with the same settings.

## Message protocol

Server → plugin:

```json
{
  "type": "stats",
  "payload": {
    "pollId": "poll-1",
    "question": "Вам понравилось выступление?",
    "optionIds": ["yes", "no", "maybe"],
    "optionLabels": { "yes": "Да", "no": "Нет", "maybe": "Не знаю" },
    "counts": { "yes": 42, "no": 10, "maybe": 5 },
    "total": 57
  }
}
```

Plugin → server, on connect:

```json
{ "type": "subscribe", "pollId": "poll-1" }
```

`total` is optional — without it the plugin uses `0` and percentages stay at zero.

## Network access

`manifest.json` declares the domains the plugin may reach: `ws://localhost:3001`, `http://localhost:3001` and `wss://udwgrosh.local`. To point the plugin at your own server, add the host to `networkAccess.allowedDomains` — Figma requires the domain to be listed before the plugin can connect.

## Project layout

```
manifest.json   plugin entry point and network allow-list
code.js         main thread: layer lookup, font loading, character updates
ui.html         panel: URL/poll inputs, WebSocket client, settings bridge
demo/           Node WebSocket server generating simulated poll traffic
docs/flow.svg   data-flow diagram used in this README
```

CommonJS and inline styles on purpose: the plugin is loaded by Figma as-is, without a bundler.

## Limitations

- One text update per incoming message; on a slide with dozens of `stats:` layers a vote burst can be heavy — throttle on the server side if needed.
- Fonts of existing layers must be loadable by the current user; the plugin loads them from the layer's own font names.
- No auth: any client that can reach the WebSocket can subscribe.

## Roadmap

- [ ] Poll switcher in the panel (one connection, several polls)
- [ ] Percent / bar-chart layers (`stats:bar:<option>` using layer width)
- [ ] Reconnect with backoff
- [ ] A minimal voting page in `demo/` so the whole loop can be shown without a backend
