import { describe, expect, it } from "vitest";

import { API_URL } from "@/config/api";

describe("demo API destination", () => {
  it("targets the dedicated local API", () => {
    expect(API_URL).toBe("http://127.0.0.1:13001");
  });
});
