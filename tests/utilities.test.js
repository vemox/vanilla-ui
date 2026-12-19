import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clamp, debounce, formatFileSize } from "../src/core/utilities.js";

describe("debounce", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());
  it("runs once with the LAST arguments after the quiet period", () => {
    const fn = vi.fn();
    const d = debounce(fn, 100);
    d(1);
    vi.advanceTimersByTime(60);
    d(2);
    vi.advanceTimersByTime(99);
    expect(fn).not.toHaveBeenCalled();
    vi.advanceTimersByTime(2);
    expect(fn).toHaveBeenCalledOnce();
    expect(fn).toHaveBeenCalledWith(2);
  });
  it("ms <= 0 is synchronous", () => {
    const fn = vi.fn();
    debounce(fn, 0)("a");
    expect(fn).toHaveBeenCalledWith("a");
  });
  it("cancel drops the pending call; flush runs it now and only once; no timer is left behind", () => {
    const fn = vi.fn();
    const d = debounce(fn, 100);
    d("x");
    d.cancel();
    vi.advanceTimersByTime(500);
    expect(fn).not.toHaveBeenCalled();
    d("y");
    d.flush();
    d.flush();
    vi.advanceTimersByTime(500);
    expect(fn).toHaveBeenCalledOnce();
    expect(fn).toHaveBeenCalledWith("y");
    const e = debounce(() => {}, 100);
    e();
    e.cancel();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("clamp / formatFileSize", () => {
  it("clamps", () => {
    expect([clamp(5, 0, 3), clamp(-1, 0, 3), clamp(2, 0, 3)]).toEqual([3, 0, 2]);
  });
  it("formats bytes with sensible precision and rejects invalid input", () => {
    expect(formatFileSize(0)).toBe("0 B");
    expect(formatFileSize(1023)).toBe("1023 B");
    expect(formatFileSize(1536)).toBe("1.5 KB");
    expect(formatFileSize(10 * 1024 * 1024)).toBe("10 MB");
    expect(formatFileSize(5 * 1024 ** 3)).toBe("5.0 GB");
    expect(formatFileSize(-1)).toBe("");
    expect(formatFileSize(NaN)).toBe("");
  });
});
