import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const base = process.env.FUYUE_QA_URL || "http://127.0.0.1:4173/";
const executablePath = process.env.FUYUE_QA_CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const browser = await chromium.launch({ executablePath, headless: true });
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, locale: "zh-CN", serviceWorkers: "block", reducedMotion: "reduce",
  });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  const providers = [
    { id: "a", label: "很长很长的测试模型名称，不能把菜单挤到第二行", capabilities: ["chat"], reasoningEfforts: ["auto", "high", "max"] },
    { id: "b", label: "模型 B", capabilities: ["chat"], reasoningEfforts: ["auto", "low", "high"] },
    { id: "c", label: "固定模型", capabilities: ["chat"], reasoningEfforts: ["auto"] },
  ];
  let offered = providers;
  const requests = [];
  await page.addInitScript(() => localStorage.setItem("fuyue-public-relay-url", location.origin + "/fixture"));
  await page.route("**/fixture/**", async route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/v1/status")) {
      await new Promise(resolve => setTimeout(resolve, 350));
      return route.fulfill({ json: { ok: true, service: "fixture", activeProviderId: "a", providers: offered, capabilities: [] } });
    }
    if (path.endsWith("/v1/chat/stream")) {
      requests.push(route.request().postDataJSON());
      return route.fulfill({
        contentType: "text/event-stream",
        body: 'data: {"type":"delta","delta":"收到了。"}\n\ndata: {"type":"done","content":"收到了。","sourceLabel":"fixture","modelLabel":"模型 B","clientActions":[]}\n\n',
      });
    }
    return route.fulfill({ json: path.endsWith("/overview") ? [] : {} });
  });
  const model = page.getByLabel("选择模型", { exact: true });
  const effort = page.getByLabel("选择思考深度");
  const input = page.getByLabel("聊天原文");
  const send = page.getByRole("button", { name: "发送", exact: true });
  async function openChat() {
    await page.goto(base, { waitUntil: "domcontentloaded" });
    const splash = page.getByRole("button", { name: "进入赴约" });
    if (await splash.isVisible()) await splash.click();
    await page.getByRole("button", { name: "聊天", exact: true }).click();
    await model.waitFor();
  }
  async function checkHeader(width) {
    await page.setViewportSize({ width, height: 640 });
    const boxes = await page.locator(".topbar :is(select, button)").evaluateAll(elements =>
      elements.map(el => el.getBoundingClientRect().toJSON()));
    for (let i = 0; i < boxes.length; i++) {
      const box = boxes[i];
      assert.ok(box.left >= 0 && box.right <= width && box.bottom <= 51 && box.height >= 40);
      if (i) assert.ok(box.left >= boxes[i - 1].right - 1);
    }
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
  }
  await openChat();
  await checkHeader(320);
  assert.equal(await model.locator("optgroup").count(), 2);
  assert.equal(await effort.locator("optgroup").count(), 3);
  await model.selectOption("b");
  await effort.selectOption("high");
  await page.evaluate(() => localStorage.setItem("fuyue-public-provider", "a"));
  await openChat();
  assert.equal(await model.inputValue(), "b");
  assert.equal(await effort.inputValue(), "high");
  await input.fill("我还挺爱说的。( ´▽｀)");
  await send.click();
  await page.getByText("收到了。", { exact: true }).waitFor();
  assert.equal(requests[0].input, "我还挺爱说的。( ´▽｀)");
  assert.equal(await page.locator(".user .chat-face").evaluate(element => {
    const range = document.createRange();
    range.selectNodeContents(element);
    return range.getClientRects().length;
  }), 1);
  assert.equal(requests[0].providerId, "b");
  assert.equal(requests[0].reasoningEffort, "high");
  await page.locator(".companion .message-more").click();
  assert.equal(await page.locator(".companion .message-actions button:visible").count(), 5);
  await page.getByRole("button", { name: "收藏这轮" }).click();
  await page.locator(".companion .message-more[aria-expanded=false]").waitFor();
  await page.locator(".companion .message-more").click();
  await page.getByRole("button", { name: "取消收藏" }).click();
  await page.getByText("已取消收藏", { exact: true }).waitFor();
  await page.getByLabel("关闭提示").click();
  await checkHeader(390);
  if (process.env.FUYUE_QA_CHAT_SCREENSHOT) await page.screenshot({ path: process.env.FUYUE_QA_CHAT_SCREENSHOT });
  offered = [providers[0], providers[2]];
  await openChat();
  assert.equal(await model.inputValue(), "");
  await input.fill("不能切换");
  assert.equal(await send.isDisabled(), true);
  assert.equal(await page.evaluate(() => localStorage.getItem("fuyue-public-chat-provider")), "b");
  offered = [providers[0], { ...providers[1], reasoningEfforts: ["auto"] }];
  await openChat();
  assert.equal(await model.inputValue(), "b");
  assert.equal(await effort.inputValue(), "");
  await input.fill("不能降低思考程度");
  assert.equal(await send.isDisabled(), true);
  offered = providers;
  await page.getByLabel("同步聊天与连接状态").click();
  await page.waitForFunction(() => document.querySelector('select[aria-label="选择思考深度"]').value === "high");
  assert.equal(await send.isEnabled(), true);
  await model.selectOption("c");
  assert.equal(await effort.isDisabled(), true);
  assert.equal(await effort.inputValue(), "auto");
  assert.equal(requests.length, 1);
  const bubble = page.locator(".companion .message-bubble").first();
  const press = { pointerId: 1, isPrimary: true, button: 0, pointerType: "touch", clientX: 60, clientY: 60 };
  await bubble.dispatchEvent("pointerdown", press);
  const reply = page.getByRole("button", { name: "引用回复" });
  await reply.waitFor();
  await bubble.dispatchEvent("pointerup", press);
  await reply.click();
  assert.match(await page.locator(".quote-preview").innerText(), /收到了/);
  await input.fill("这一句");
  await send.click();
  await page.locator(".companion .message-more").nth(1).waitFor();
  assert.match(requests[1].input, /收到了。[\s\S]+这一句/);
  await openChat();
  assert.equal(await page.locator(".user .quoted-message").count(), 1);
  assert.equal(await page.locator(".user .message-bubble").last().innerText(), "这一句");

  console.log("✓ 模型与思考分类、延迟加载、刷新、发送、缺席与恢复、消息菜单、窄屏布局");
} finally {
  await browser.close();
}
