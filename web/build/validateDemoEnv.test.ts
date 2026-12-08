import { describe, expect, it } from "vitest";
import { assertDemoWebBinding, assertDemoWebEnv, demoWebBinding } from "./validateDemoEnv";

describe("local demo web configuration", () => {
  it("permits the default configuration and the exact local API address", () => {
    expect(() => assertDemoWebEnv({})).not.toThrow();
    expect(() => assertDemoWebEnv({ VITE_API_URL: "http://127.0.0.1:13001" })).not.toThrow();
    expect(() => assertDemoWebBinding(demoWebBinding)).not.toThrow();
  });

  it.each([
    ["VITE_API_URL", "https://api.example.invalid"],
    ["VITE_GOOGLE_CLIENT_ID", "test-oauth-client"],
    ["VITE_UNEXPECTED_SECRET", "private-test-value"]
  ])("rejects %s before it reaches the browser", (name, value) => {
    expect(() => assertDemoWebEnv({ [name]: value }))
      .toThrow(`${name} is not allowed in the local demo web configuration`);
  });

  it.each([
    { host: "0.0.0.0" },
    { port: 5173 },
    { strictPort: false }
  ])("rejects a changed web binding (%j)", (override) => {
    expect(() => assertDemoWebBinding({ ...demoWebBinding, ...override })).toThrow();
  });
});
