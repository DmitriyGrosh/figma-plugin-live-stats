#!/usr/bin/env node
/**
 * Demo WebSocket server for the "Live Stats for Presentations" Figma plugin.
 *
 * Simulates a poll, broadcasts stats to every subscribed plugin and lets you
 * add votes manually from the terminal (keys 1..N).
 *
 * Usage:
 *   npm install
 *   npm start
 *   PORT=4000 QUESTION="Lunch?" npm start
 */

const readline = require("node:readline");
const { WebSocketServer } = require("ws");

const PORT = Number(process.env.PORT || 3001);
const POLL_ID = process.env.POLL_ID || "poll-1";
const QUESTION = process.env.QUESTION || "Вам понравилось выступление?";
const AUTO_VOTE_MS = Number(process.env.AUTO_VOTE_MS || 2500);

const OPTIONS = [
  { id: "yes", label: "Да" },
  { id: "no", label: "Нет" },
  { id: "maybe", label: "Не знаю" },
];

const counts = Object.fromEntries(OPTIONS.map((option) => [option.id, 0]));
const clients = new Set();

function payload() {
  const total = OPTIONS.reduce((sum, option) => sum + counts[option.id], 0);

  return {
    pollId: POLL_ID,
    question: QUESTION,
    optionIds: OPTIONS.map((option) => option.id),
    optionLabels: Object.fromEntries(
      OPTIONS.map((option) => [option.id, option.label]),
    ),
    counts: { ...counts },
    total,
  };
}

function send(socket, data) {
  if (socket.readyState === 1) {
    socket.send(JSON.stringify({ type: "stats", payload: data }));
  }
}

function broadcast() {
  const data = payload();
  for (const socket of clients) {
    send(socket, data);
  }
}

function vote(optionId) {
  if (!(optionId in counts)) {
    console.log(`Unknown option "${optionId}". Available: ${Object.keys(counts).join(", ")}`);
    return;
  }

  counts[optionId] += 1;
  const data = payload();
  const line = OPTIONS.map((option) => `${option.id}=${data.counts[option.id]}`).join(" ");
  console.log(`vote: ${optionId}  (${line}, total=${data.total})`);
  broadcast();
}

const server = new WebSocketServer({ port: PORT });

server.on("connection", (socket, request) => {
  clients.add(socket);
  console.log(`client connected: ${request.socket.remoteAddress} (${clients.size} total)`);

  send(socket, payload());

  socket.on("message", (raw) => {
    let message;

    try {
      message = JSON.parse(raw.toString());
    } catch {
      console.log("ignored non-JSON message");
      return;
    }

    if (message.type === "subscribe") {
      console.log(`subscribed to poll "${message.pollId || "poll-1"}"`);
      send(socket, payload());
    }
  });

  socket.on("close", () => {
    clients.delete(socket);
    console.log(`client disconnected (${clients.size} left)`);
  });
});

server.on("listening", () => {
  console.log(`Live Stats demo server: ws://localhost:${PORT}`);
  console.log(`poll: ${POLL_ID} — "${QUESTION}"`);
  console.log(`options: ${OPTIONS.map((option, index) => `${index + 1}=${option.label}`).join("  ")}`);
  console.log("Press 1..3 to add a vote, Ctrl+C to stop.");
  console.log(`Auto votes every ${AUTO_VOTE_MS} ms while a plugin is connected.`);
});

setInterval(() => {
  if (clients.size === 0) {
    return;
  }

  const option = OPTIONS[Math.floor(Math.random() * OPTIONS.length)];
  vote(option.id);
}, AUTO_VOTE_MS);

readline
  .createInterface({ input: process.stdin, output: process.stdout })
  .on("line", (line) => {
    const index = Number(line.trim()) - 1;
    const option = OPTIONS[index];

    if (option) {
      vote(option.id);
    }
  });
