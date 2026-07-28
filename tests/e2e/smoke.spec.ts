import { expect, test, type Page } from "@playwright/test";

async function expectPageToFitViewport(page: Page) {
  const dimensions = await page.evaluate(() => ({
    innerHeight: window.innerHeight,
    scrollHeight: document.documentElement.scrollHeight,
    scrollY: window.scrollY,
  }));

  expect(dimensions.scrollHeight).toBeLessThanOrEqual(
    dimensions.innerHeight + 1,
  );
  expect(dimensions.scrollY).toBe(0);
}

test("fits the core workflow in a MacBook Air Chrome viewport", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/");

  await expect(
    page.getByRole("region", { name: "はじめてガイド" }),
  ).toBeVisible();
  await expectPageToFitViewport(page);

  await page.getByRole("button", { name: "あとで見る" }).click();
  await expect(page.getByLabel("部屋の空間キャンバス")).toBeVisible();
  await expectPageToFitViewport(page);

  await page.getByRole("button", { name: "つくる", exact: true }).click();
  await expect(page.getByLabel("部屋の空間キャンバス")).toBeVisible();
  await expectPageToFitViewport(page);

  await page
    .getByRole("button", { name: "音づくり", exact: true })
    .click();
  await expect(page.locator(".graph-canvas")).toBeVisible();
  await expectPageToFitViewport(page);

  await page.getByRole("button", { name: "セット例", exact: true }).click();
  await expect(page.getByRole("region", { name: "セット例" })).toBeVisible();
  await expectPageToFitViewport(page);
});

test("loads the Phase 0 shell and switches mode", async ({ page }) => {
  await page.goto("/");

  await expect(
    page.getByRole("heading", { name: "Room Synth", exact: true }),
  ).toBeVisible();

  await page.getByText("詳細", { exact: true }).click();
  await page
    .getByRole("button", { name: "音声を診断する" })
    .click();
  await expect(page.getByText("音声エンジン", { exact: true })).toBeVisible();
});

test("emergency stop is always available", async ({ page }) => {
  await page.goto("/");

  const emergencyStop = page.getByRole("button", { name: "緊急停止" });
  await emergencyStop.click();

  await expect(
    page.getByRole("button", { name: "音を再開" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("音声: 緊急停止中")).toBeVisible();
});

test("starts the AudioWorklet and renders an audible signal", async ({
  page,
}) => {
  await page.goto("/");

  await page
    .getByRole("button", { name: "音を鳴らして試す" })
    .click();

  await expect(page.getByText("音声: 音が出ています")).toBeVisible();
  await page.getByText("詳細", { exact: true }).click();
  await page
    .getByRole("button", { name: "音声を診断する" })
    .click();
  const peakMeter = page
    .locator(".diagnostic-card")
    .filter({ hasText: "実行時メーター" })
    .locator("strong");
  await expect
    .poll(async () => Number(await peakMeter.textContent()))
    .toBeGreaterThan(0);
});

test("edits entities and supports undo", async ({ page }) => {
  await page.goto("/");

  await page
    .getByRole("button", { name: "つくる", exact: true })
    .click();
  await expect(page.getByLabel("部屋の空間キャンバス")).toBeVisible();
  await page.getByRole("button", { name: "+ スピーカー" }).click();
  await expect(page.getByLabel("名前")).toHaveValue("新しいスピーカー");
  await page.getByLabel("X座標").fill("3.25");
  await expect(page.getByLabel("X座標")).toHaveValue("3.25");

  await page.getByRole("button", { name: "元に戻す" }).click();
  await expect(page.getByLabel("X座標")).not.toHaveValue("3.25");
});

test("separates analysis and listening presentation", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "聴く" }).click();

  await expect(page.getByText("スピーカーから耳までの経路")).toBeHidden();
  await page
    .getByRole("button", { name: "分析を表示" })
    .click();
  await expect(page.getByText("スピーカーから耳までの経路")).toBeVisible();
  const canvas = page.getByTestId("spatial-canvas");
  await expect(canvas).toHaveAttribute(
    "data-active-analysis-layers",
    /speakerReach/,
  );
  await page.getByLabel("スピーカーが届く範囲").uncheck();
  await expect(canvas).not.toHaveAttribute(
    "data-active-analysis-layers",
    /speakerReach/,
  );
  await page.getByRole("button", { name: "シンプル" }).click();
  await expect(page.getByText("スピーカーから耳までの経路")).toBeHidden();
  await expect(canvas).toHaveAttribute("data-active-analysis-layers", "");
  await expect(page.getByText(/移動: WASDキー/)).toBeVisible();
});

test("moves the monitored body with WASD", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "聴く" }).click();
  await page.keyboard.down("KeyD");
  await page.waitForTimeout(300);
  await page.keyboard.up("KeyD");

  await page.getByRole("button", { name: "つくる", exact: true }).click();
  await page.getByRole("button", { name: /リスナー 1/ }).click();
  const x = Number(await page.getByLabel("X座標").inputValue());
  expect(x).toBeGreaterThan(4);
});

test("edits and runs a validated synth graph", async ({ page }) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "つくる", exact: true })
    .click();
    await page.getByRole("button", { name: "音づくり", exact: true }).click();

  await expect(
    page.getByText("接続に問題はありません", { exact: true }),
  ).toBeVisible();
  await page.locator(".react-flow__node").filter({ hasText: "音量" }).click();
  const gainInput = page.getByRole("spinbutton", { name: "音量" });
  await expect(gainInput).toHaveValue("0.7");
  await gainInput.fill("0.35");

  await page
    .getByRole("combobox", { name: "追加する処理" })
    .selectOption("FeedbackDelay");
  await page.getByRole("button", { name: "処理を追加" }).click();
  await expect(
    page.getByText("接続に問題はありません", { exact: true }),
  ).toBeVisible();

  await page.getByRole("button", { name: "音声をオンにする" }).click();
  await expect(page.getByText("音声: 音が出ています")).toBeVisible();
});

test("loads an example set and explains spatial audio connections", async ({
  page,
}) => {
  await page.goto("/");

  await page
    .getByRole("button", { name: "セット例", exact: true })
    .click();
  await expect(page.locator(".preset-card")).toHaveCount(16);
  await expect(page.getByText("音づくり接続済み")).toHaveCount(16);
  await page.getByRole("button", { name: "空間", exact: true }).click();
  await expect(page.locator(".preset-card")).toHaveCount(4);
  await expect(page.getByText("動く人の星座", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "すべて", exact: true }).click();
  await expect(page.locator(".preset-card")).toHaveCount(16);
  await page
    .getByRole("button", { name: "「マイク・フィードバック」を読み込む" })
    .click();
  await expect(page.getByText("セット例を読み込みました")).toBeVisible();

    await page.getByRole("button", { name: "音づくり", exact: true }).click();
  await expect(
    page.getByRole("region", { name: "空間との接続ガイド" }),
  ).toBeVisible();
  await expect(
    page.getByText("追加したマイクを安全な音量で自動接続"),
  ).toBeVisible();
  await expect(
    page.getByText("フィードバックスピーカー", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("フィードバックマイク", { exact: true }),
  ).toBeVisible();

  await page
    .locator(".react-flow__node")
    .filter({ hasText: "スピーカー出力" })
    .click();
  await expect(
    page.getByRole("combobox", { name: "出力先のスピーカー" }),
  ).toHaveValue("speaker-feedback");

  await page
    .locator(".react-flow__node")
    .filter({ hasText: "仮想マイク" })
    .click();
  await expect(
    page.getByRole("combobox", { name: "入力元の仮想マイク" }),
  ).toHaveValue("microphone-feedback");

  await page.getByRole("button", { name: "音声をオンにする" }).click();
  await expect(page.getByText("音声: 音が出ています")).toBeVisible();
  await page.getByText("詳細", { exact: true }).click();
  await page
    .getByRole("button", { name: "音声を診断する" })
    .click();
  const peakMeter = page
    .locator(".diagnostic-card")
    .filter({ hasText: "実行時メーター" })
    .locator("strong");
  await expect
    .poll(async () => Number(await peakMeter.textContent()))
    .toBeGreaterThan(0);
});

test("builds performance controls and records performer interaction", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "つくる", exact: true })
    .click();
  await page.getByRole("button", { name: "+ 演奏者" }).click();
  await page.getByText("詳細機能", { exact: true }).click();
  await page.getByRole("button", { name: "演奏パネル" }).click();

  await page.getByLabel("追加する演奏コントロール").selectOption("xy");
  await page.getByRole("button", { name: "コントロールを追加" }).click();
  await page.getByLabel("表示名").fill("空間ジェスチャー");
  await expect(page.getByText("空間ジェスチャー")).toBeVisible();

  await page.getByRole("button", { name: "聴く" }).click();
  await page
    .getByLabel("試聴する人")
    .selectOption({ label: "新しい演奏者 · 演奏者" });
  await expect(page.getByLabel("音の高さ")).toBeVisible();
  await page.getByLabel("音の高さ").fill("0.8");
});

test("loads a ready-to-play performer preset", async ({ page }) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "セット例", exact: true })
    .click();
  await page.getByRole("button", { name: "演奏", exact: true }).click();
  await expect(page.locator(".preset-card")).toHaveCount(1);
  await page
    .getByRole("button", { name: "「演奏コンソール」を読み込む" })
    .click();

  await page.getByRole("button", { name: "聴く", exact: true }).click();
  await expect(page.getByLabel("音の高さ")).toBeVisible();
  await expect(page.getByLabel("明るさ")).toBeVisible();
  await expect(page.getByLabel("反復")).toBeVisible();
  await expect(page.getByLabel("音量")).toBeVisible();
  await expect(page.getByLabel("空間の表情 X")).toBeVisible();
  await page.getByLabel("明るさ").fill("0.72");
});

test("captures four history layers and branches from the past", async ({
  page,
}) => {
  await page.goto("/");
  await page.waitForTimeout(350);
  await page
    .getByRole("button", { name: "つくる", exact: true })
    .click();
  await page.getByText("詳細機能", { exact: true }).click();
  await page.getByRole("button", { name: "履歴" }).click();

  await expect(page.getByText("記録を止めずに過去を確認")).toBeVisible();
  await page.getByRole("button", { name: "この時点から分岐" }).click();
  await expect(page.getByText(/分岐元:/)).toBeVisible();

  await page.getByLabel("混ぜる記録の種類").selectOption("spatial");
  await page.getByRole("button", { name: "記録を追加" }).click();
  await expect(
    page.getByRole("button", { name: "空間・移動の影響を削除" }),
  ).toBeVisible();
});

test("exports and imports a .roomsynth package", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "あとで見る" }).click();
  await page.getByText("プロジェクト", { exact: true }).click();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "ファイルに書き出す" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.roomsynth$/);
  const path = await download.path();
  expect(path).not.toBeNull();
  if (path === null) {
    return;
  }

  await page.getByLabel("Room Synthファイルを読み込む").setInputFiles(path);
  await expect(page.getByText("ファイルを読み込みました")).toBeVisible();
});

test("restores a manual recovery snapshot", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "あとで見る" }).click();
  await page.getByText("プロジェクト", { exact: true }).click();
  await page.getByRole("button", { name: "端末に保存" }).click();
  await expect(page.getByText("保存しました")).toBeVisible();

  await page
    .getByRole("button", { name: "つくる", exact: true })
    .click();
  await page.getByRole("button", { name: "スピーカー 1" }).click();
  await page.getByLabel("名前").fill("壊れた名前");
  await page
    .getByRole("button", { name: "直前の状態に戻す" })
    .click();

  await expect(page.getByText("直前の状態に復元しました")).toBeVisible();
  await page.getByRole("button", { name: "スピーカー 1" }).click();
  await expect(page.getByLabel("名前")).toHaveValue("スピーカー 1");
});
