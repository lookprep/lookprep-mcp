#!/usr/bin/env node
// The entry point. It must run on any Node.js release, so it imports nothing:
// on an older Node it says plainly what is needed instead of failing somewhere
// inside the MCP SDK. npm installs the package on older Node (engines allows
// it), so a person on Node 22 gets this message rather than an old version.

const MINIMUM_NODE_MAJOR = 24;

const major = Number(process.versions.node.split(".")[0]);
if (!(major >= MINIMUM_NODE_MAJOR)) {
  process.stderr.write(
    `lookprep-mcp needs Node.js ${MINIMUM_NODE_MAJOR} or newer (you have v${process.versions.node}). ` +
      `Install Node.js ${MINIMUM_NODE_MAJOR} or newer from https://nodejs.org and run it again, ` +
      "or connect your MCP client to https://mcp.lookprep.com/mcp directly.\n"
  );
  process.exit(1);
}

await import("./main.ts");
