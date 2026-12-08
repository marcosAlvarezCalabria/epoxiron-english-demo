import { API_URL } from "../src/config/api";

export const assertDemoWebEnv = (source: Record<string, string | undefined>) => {
  for (const [name, value] of Object.entries(source)) {
    if (!name.startsWith("VITE_") || !value) continue;
    if (name !== "VITE_API_URL" || value !== API_URL) {
      throw new Error(`${name} is not allowed in the local demo web configuration`);
    }
  }
};

interface LocalWebBinding {
  host?: string | boolean;
  port?: number;
  strictPort?: boolean;
}

export const demoWebBinding = {
  host: "127.0.0.1",
  port: 15173,
  strictPort: true
} as const;

export const assertDemoWebBinding = ({ host, port, strictPort }: LocalWebBinding) => {
  if (host !== demoWebBinding.host || port !== demoWebBinding.port || strictPort !== true) {
    throw new Error("The demo web server requires its dedicated local address and port");
  }
};
