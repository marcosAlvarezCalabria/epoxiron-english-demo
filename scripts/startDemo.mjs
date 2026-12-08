import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const webOrigin = "http://127.0.0.1:15173";
const loginUrl = `${webOrigin}/login`;
const services = [
  { directory: "api", url: "http://127.0.0.1:13001/health", signature: /"status"\s*:\s*"ok"/ },
  { directory: "web", url: loginUrl, signature: /<title>Epoxiron Demo English<\/title>/ }
];

const runPnpm = (args) => new Promise((resolve, reject) => {
  const windows = process.platform === "win32";
  // Only fixed script names and package directories are passed to the Windows shell.
  const child = spawn(windows ? `pnpm ${args.join(" ")}` : "pnpm", windows ? [] : args, {
    cwd: root,
    stdio: "inherit",
    shell: windows,
    windowsHide: true
  });
  child.once("error", reject);
  child.once("exit", (code) => {
    if (code === 0) resolve();
    else reject(new Error(`pnpm ${args.join(" ")} exited with code ${code ?? "unknown"}.`));
  });
});

const isRunning = async ({ directory, url, signature }) => {
  let response;
  try {
    response = await fetch(url, {
      headers: { origin: webOrigin },
      signal: AbortSignal.timeout(3000),
      redirect: "manual"
    });
  } catch (error) {
    if (error.cause?.code === "ECONNREFUSED") return false;
    throw new Error(`Could not verify the demo ${directory} at ${url}.`);
  }
  const matchesDemoOrigin = directory !== "api" || response.headers.get("access-control-allow-origin") === webOrigin;
  if (!response.ok || !matchesDemoOrigin || !signature.test(await response.text())) {
    throw new Error(`Unexpected response at ${url}. Check which process is using the demo port.`);
  }
  return true;
};

try {
  const running = await Promise.all(services.map(isRunning));
  await runPnpm(["--dir", "api", "demo:db:start"]);
  await runPnpm(["--dir", "api", "demo:account:setup"]);
  const stopped = services.filter((_, index) => !running[index]);
  if (stopped.length === 0) {
    console.log(`Epoxiron is already running at ${loginUrl}`);
  } else {
    console.log(`Once the servers are ready, open ${loginUrl}`);
    const args = stopped.length === 1 ? ["--dir", stopped[0].directory, "dev"] : ["dev"];
    await runPnpm(args);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
