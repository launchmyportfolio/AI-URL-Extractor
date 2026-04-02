/**
 * Tests for runtime environment validation.
 */
describe("env config", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...originalEnv };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it("uses a BullMQ-safe default queue name", async () => {
    delete process.env.EXTRACT_QUEUE_NAME;

    const { env } = await import("../src/config/env");

    expect(env.EXTRACT_QUEUE_NAME).toBe("books-extract");
  });

  it("rejects queue names containing colons", async () => {
    process.env.EXTRACT_QUEUE_NAME = "books:extract";

    await expect(import("../src/config/env")).rejects.toThrow(
      "EXTRACT_QUEUE_NAME must not contain ':'"
    );
  });
});
