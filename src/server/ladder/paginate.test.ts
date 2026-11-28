import { describe, expect, it, vi } from "vitest";
import { fetchAllPages } from "./paginate";

/** A fake query over `total` numbered rows, honouring (from, to) like .range(). */
const fakeRows = (total: number) =>
  vi.fn(async (from: number, to: number) => ({
    data: Array.from(
      { length: Math.max(0, Math.min(to, total - 1) - from + 1) },
      (_, i) => from + i,
    ),
    error: null,
  }));

describe("fetchAllPages", () => {
  it("reads past the 1000-row cap", async () => {
    const page = fakeRows(2500);
    const rows = await fetchAllPages(page);
    expect(rows).toHaveLength(2500);
    expect(rows[0]).toBe(0);
    expect(rows[2499]).toBe(2499);
    expect(page.mock.calls).toEqual([
      [0, 999],
      [1000, 1999],
      [2000, 2999],
    ]);
  });

  it("handles an exact multiple of the page size (one extra empty page)", async () => {
    const page = fakeRows(2000);
    expect(await fetchAllPages(page)).toHaveLength(2000);
    expect(page).toHaveBeenCalledTimes(3);
  });

  it("returns a short single page", async () => {
    const page = fakeRows(7);
    expect(await fetchAllPages(page)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(page).toHaveBeenCalledOnce();
  });

  it("returns [] for an empty result (and null data)", async () => {
    expect(await fetchAllPages(fakeRows(0))).toEqual([]);
    expect(await fetchAllPages(async () => ({ data: null, error: null }))).toEqual([]);
  });

  it("throws on an error mid-way", async () => {
    let call = 0;
    const page = async (from: number, to: number) =>
      ++call === 2
        ? { data: null, error: { message: "boom" } }
        : { data: Array.from({ length: to - from + 1 }, () => 1), error: null };
    await expect(fetchAllPages(page, 10)).rejects.toThrow("boom");
  });

  it("respects a custom page size", async () => {
    const page = fakeRows(25);
    expect(await fetchAllPages(page, 10)).toHaveLength(25);
    expect(page.mock.calls).toEqual([
      [0, 9],
      [10, 19],
      [20, 29],
    ]);
  });
});
