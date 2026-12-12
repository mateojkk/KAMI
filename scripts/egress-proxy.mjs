// Egress proxy for the grader sandbox.
//
// Entrant builds legitimately need package registries (npm / Go module
// proxies), but nothing else on the internet. This tiny HTTP CONNECT
// proxy tunnels only to an allowlist of registry hosts and refuses
// everything else with 403, so sandboxed entrant code cannot reach
// arbitrary internet hosts (or cloud metadata endpoints) from inside
// the container. The grader passes it to containers as http(s)_proxy
// via the container bridge gateway.

import http from "node:http";
import { pathToFileURL } from "node:url";
import net from "node:net";
import dns from "node:dns";

export const EGRESS_ALLOWLIST = [
  "registry.npmjs.org",
  "registry.yarnpkg.com",
  "proxy.golang.org",
  "sum.golang.org",
  "storage.googleapis.com",
  "github.com",
  "codeload.github.com",
  "objects.githubusercontent.com",
  "pypi.org",
  "files.pythonhosted.org",
];

// Resolve via explicit public DNS: sandbox-sidecar containers can be
// dual-homed (internal + external networks) where the system resolver
// fails external names. The tunnel itself is raw TCP — TLS SNI/Host
// stay end-to-end — so dialing a resolved IP is safe. Only ever called
// for allowlisted hosts.
const upstreamResolver = new dns.promises.Resolver();
upstreamResolver.setServers(["1.1.1.1", "8.8.8.8"]);

async function connectUpstream(host, port) {
  let target = host;
  try {
    const addrs = await upstreamResolver.resolve4(host);
    if (addrs.length) target = addrs[0];
  } catch {
    try {
      const addrs6 = await upstreamResolver.resolve6(host);
      if (addrs6.length) target = addrs6[0];
    } catch {}
  }
  return net.connect(port, target);
}

export function hostAllowed(hostname) {
  const h = String(hostname || "").toLowerCase();
  return EGRESS_ALLOWLIST.some((d) => h === d || h.endsWith("." + d));
}

export function startEgressProxy() {
  return new Promise((resolve, reject) => {
    const server = http.createServer(async (req, res) => {
      // Plain-HTTP proxy form (absolute URI). HTTPS goes via CONNECT.
      let target;
      try {
        target = new URL(req.url);
      } catch {
        res.writeHead(400);
        return res.end();
      }
      if (!hostAllowed(target.hostname) || Number(target.port || 80) !== 80) {
        res.writeHead(403);
        return res.end("egress denied\n");
      }
      const up = await connectUpstream(target.hostname, Number(target.port || 80));
      up.once("connect", () => {
        up.write(`${req.method} ${target.pathname}${target.search} HTTP/1.1\r\nHost: ${target.host}\r\nConnection: close\r\n`);
        for (const [k, v] of Object.entries(req.headers)) {
          const lk = k.toLowerCase();
          if (lk !== "host" && lk !== "connection") up.write(`${k}: ${v}\r\n`);
        }
        up.write("\r\n");
        req.pipe(up);
        up.pipe(res);
      });
      up.on("error", () => {
        try {
          res.writeHead(502);
        } catch {}
        res.end();
      });
    });

    server.on("connect", (req, socket, head) => {
      const [host, portStr] = String(req.url).split(":");
      const port = Number(portStr || 443);
      if (!hostAllowed(host) || port !== 443) {
        socket.write("HTTP/1.1 403 Forbidden\r\n\r\n");
        socket.destroy();
        return;
      }
      connectUpstream(host, port)
        .then((up) => {
          up.once("connect", () => {
            socket.write("HTTP/1.1 200 Connection Established\r\n\r\n");
            if (head && head.length) up.write(head);
            up.pipe(socket);
            socket.pipe(up);
          });
          up.on("error", () => socket.destroy());
          socket.on("error", () => up.destroy());
        })
        .catch(() => socket.destroy());
    });

    server.once("error", reject);
    server.listen(0, "0.0.0.0", () => resolve({ server, port: server.address().port }));
  });
}

// Standalone mode (grader spawns this as a child process because its
// execFileSync scoring calls would block an in-process server):
//   node egress-proxy.mjs   -> prints PORT=<n> once listening
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { port } = await startEgressProxy();
  console.log(`PORT=${port}`);
}
