import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { newPage, start } from "./helpers.js";

// six seconds of test pattern and tone (VP8 + Vorbis), made with ffmpeg
const clip = readFileSync(new URL("fixtures/clip.webm", import.meta.url)).toString("base64");

let env;
beforeAll(async () => { env = await start(); });
afterAll(() => env.stop());

async function open(build, options = {}) {
  const page = await newPage(env.browser, options);
  await page.goto(env.url);
  await page.waitForFunction(() => window.vui);
  await page.evaluate(([data, source]) => {
    const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
    window.clip = URL.createObjectURL(new Blob([bytes], { type: "video/webm" }));
    const host = document.createElement("div");
    host.style.cssText = "max-width:44rem;margin:1rem auto;padding:0 0.5rem";
    document.body.replaceChildren(host);
    window.player = new Function("ui", "clip", `return (${source})(ui, clip)`)(window.vui, window.clip);
    host.append(window.player);
  }, [clip, build.toString()]);
  return page;
}
const media = (page, expression) => page.evaluate((e) => new Function("m", `return ${e}`)(window.player.media), expression);
const clean = async (page) => {
  expect(page.problems).toEqual([]);
  await page.context().close();
};

describe("AudioPlayer in the browser", () => {
  const build = (ui, clip) => ui.AudioPlayer({ label: "Music", editing: true, tracks: [
    { src: clip, title: "Harbour lights", artist: "The Tides", album: "Low water", duration: 6, peaks: Array.from({ length: 400 }, (_, i) => Math.abs(Math.sin(i / 9) * Math.sin(i / 37))), chapters: [{ time: 2, label: "Chorus" }] },
    { src: clip, title: "Second tide", artist: "The Tides", duration: 6 },
  ] });

  it("plays, seeks on the waveform, changes speed and moves on by itself", async () => {
    const page = await open(build);
    await page.waitForFunction(() => window.player.media.duration > 5.5);
    await page.locator('[data-action="play"]').click();
    await page.waitForFunction(() => window.player.media.currentTime > 0.3);
    await page.locator(".vui-player__rate").selectOption("2");
    expect(await media(page, "m.playbackRate")).toBe(2);
    await page.locator('[data-action="play"]').click();
    const box = await page.locator(".vui-audio__progress .vui-player__track").boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    expect(await media(page, "m.currentTime")).toBeGreaterThan(2.5);
    expect(await media(page, "m.currentTime")).toBeLessThan(3.5);
    await page.mouse.move(box.x + box.width * 0.75, box.y + box.height / 2);
    expect(await page.locator(".vui-player__preview").textContent()).toContain("0:04");
    await page.screenshot({ path: "/tmp/shots/audio.png", fullPage: true });
    await page.evaluate(() => { window.player.seek(5.5); return window.player.play(); });
    await page.waitForFunction(() => window.player.getState().index === 1 && !window.player.media.paused);
    await clean(page);
  });

  it("keeps trim and loop rules while really playing, and drags them on the timeline", async () => {
    const page = await open(build);
    await page.waitForFunction(() => window.player.media.duration > 5.5);
    await page.evaluate(() => { window.player.edit.setSelection({ start: 1, end: 1.6 }); window.player.edit.setLoop(true); window.player.seek(1.4); return window.player.play(); });
    await page.waitForTimeout(900);
    const at = await media(page, "m.currentTime");
    expect(at).toBeGreaterThanOrEqual(0.9);
    expect(at).toBeLessThan(2.0);
    await page.evaluate(() => { window.player.pause(); window.player.edit.reset(); });
    const handle = page.locator('.vui-mtl [data-item="trim"] [data-edge="end"]');
    await handle.scrollIntoViewIfNeeded();
    const from = await handle.boundingBox();
    const lane = await page.locator('.vui-mtl [data-track="trim"]').boundingBox();
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(lane.x + lane.width / 2, from.y + from.height / 2, { steps: 5 });
    await page.mouse.up();
    const end = await page.evaluate(() => window.player.getEditState().trim.end);
    expect(end).toBeGreaterThan(2.7);
    expect(end).toBeLessThan(3.3);
    await page.evaluate(() => { window.player.seek(2.6); return window.player.play(); });
    await page.waitForFunction(() => window.player.media.paused);
    expect(await media(page, "m.currentTime")).toBeCloseTo(end, 1);
    await clean(page);
  });

  it("fits a phone", async () => {
    const page = await open(build, { viewport: { width: 360, height: 800 }, hasTouch: true });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    await page.screenshot({ path: "/tmp/shots/audio-phone.png", fullPage: true });
    await clean(page);
  });
});

describe("VideoPlayer in the browser", () => {
  const build = (ui, clip) => ui.VideoPlayer({ label: "Film", title: "Test pattern", src: clip, idleDelay: 400, autoHide: true, editing: true,
    chapters: [{ time: 0, label: "Opening" }, { time: 3, label: "Middle" }],
    tracks: [{ src: URL.createObjectURL(new Blob(["WEBVTT\n\n00:00.000 --> 00:06.000\nHello"], { type: "text/vtt" })), label: "English", srclang: "en" }],
    qualities: [{ label: "270p", src: clip }, { label: "270p again", src: clip }] });

  it("plays with fading controls, keyboard shortcuts, captions and a quality switch", async () => {
    const page = await open(build, { reducedMotion: "no-preference" });
    await page.waitForFunction(() => window.player.media.duration > 5.5);
    await page.screenshot({ path: "/tmp/shots/video-idle.png", fullPage: true });
    await page.getByRole("button", { name: "Play video" }).click();
    await page.waitForFunction(() => window.player.media.currentTime > 0.2);
    await page.mouse.move(5, 5);
    await page.waitForFunction(() => window.player.hasAttribute("data-idle"));
    const box = await page.locator(".vui-video__stage").boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 3);
    await page.waitForFunction(() => !window.player.hasAttribute("data-idle"));
    await page.locator(".vui-video").focus();
    await page.keyboard.press("k");
    expect(await media(page, "m.paused")).toBe(true);
    await page.keyboard.press("End");
    await page.keyboard.press("ArrowLeft");
    expect(await media(page, "m.currentTime")).toBeLessThan(2);
    await page.keyboard.press("c");
    expect(await media(page, "m.textTracks[0].mode")).toBe("showing");
    await page.evaluate(() => window.player.seek(3.5));
    await page.locator('[data-action="quality"]').selectOption("1");
    await page.waitForFunction(() => Math.abs(window.player.media.currentTime - 3.5) < 0.2);
    expect(await page.evaluate(() => window.player.getState().chapter)).toBe("Middle");
    await page.waitForTimeout(700);
    await page.screenshot({ path: "/tmp/shots/video.png", fullPage: true });
    await clean(page);
  });

  it("goes fullscreen, offers picture in picture and captures a frame", async () => {
    const page = await open(build);
    await page.waitForFunction(() => window.player.media.duration > 5.5);
    await page.evaluate(() => window.player.seek(1));
    await page.waitForFunction(() => window.player.media.readyState >= 2);
    const size = await page.evaluate(async () => (await window.player.captureFrame()).size);
    expect(size).toBeGreaterThan(1000);
    await page.locator('[data-action="fullscreen"]').click();
    await page.waitForFunction(() => document.fullscreenElement?.classList.contains("vui-video__stage"));
    await page.locator('[data-action="fullscreen"]').click();
    await page.waitForFunction(() => !document.fullscreenElement);
    expect(await page.locator('[data-action="pip"]').count()).toBe(1);
    await clean(page);
  });

  it("fits a phone", async () => {
    const page = await open(build, { viewport: { width: 360, height: 800 }, hasTouch: true });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    await page.screenshot({ path: "/tmp/shots/video-phone.png", fullPage: true });
    await clean(page);
  });
});
