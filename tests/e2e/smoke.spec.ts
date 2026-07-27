import { expect, test } from "@playwright/test";

test("loads the Phase 0 shell and switches mode", async ({ page }) => {
  await page.goto("/");

  await expect(
    page.getByRole("heading", { name: "Room Synth", exact: true }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Developer" }).click();
  await expect(
    page.getByRole("heading", {
      name: "Audio paths, meters, runtime state, and diagnostics.",
    }),
  ).toBeVisible();
});

test("emergency stop is always available", async ({ page }) => {
  await page.goto("/");

  const emergencyStop = page.getByRole("button", { name: "Emergency Stop" });
  await emergencyStop.click();

  await expect(emergencyStop).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Audio: muted")).toBeVisible();
});

test("starts the AudioWorklet and completes ping/pong", async ({ page }) => {
  await page.goto("/");

  await page.getByRole("button", { name: "Start Audio" }).click();

  await expect(page.getByText("Audio: ready")).toBeVisible();
});

test("edits entities and supports undo", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByLabel("Room spatial canvas")).toBeVisible();
  await page.getByRole("button", { name: "+ Speaker" }).click();
  await expect(page.getByLabel("Entity name")).toHaveValue("New Speaker");
  await page.getByLabel("Entity X").fill("3.25");
  await expect(page.getByLabel("Entity X")).toHaveValue("3.25");

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByLabel("Entity X")).not.toHaveValue("3.25");
});

test("separates analysis and listening presentation", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Experience" }).click();

  await expect(page.getByText("Speaker → ear paths")).toBeVisible();
  const canvas = page.getByTestId("spatial-canvas");
  await expect(canvas).toHaveAttribute(
    "data-active-analysis-layers",
    /speakerReach/,
  );
  await page.getByLabel("Speaker reach").uncheck();
  await expect(canvas).not.toHaveAttribute(
    "data-active-analysis-layers",
    /speakerReach/,
  );
  await page.getByRole("button", { name: "Listening" }).click();
  await expect(page.getByText("Speaker → ear paths")).toBeHidden();
  await expect(canvas).toHaveAttribute("data-active-analysis-layers", "");
  await expect(page.getByText(/WASD · click-to-move/)).toBeVisible();
});

test("moves the monitored body with WASD", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Preview" }).click();
  await page.keyboard.down("KeyD");
  await page.waitForTimeout(300);
  await page.keyboard.up("KeyD");

  await page.getByRole("button", { name: "Edit" }).click();
  await page.getByRole("button", { name: /Listener 1/ }).click();
  const x = Number(await page.getByLabel("Entity X").inputValue());
  expect(x).toBeGreaterThan(4);
});

test("edits and runs a validated synth graph", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Graph" }).click();

  await expect(page.getByText("Graph valid", { exact: true })).toBeVisible();
  await page.locator(".react-flow__node").filter({ hasText: "Gain" }).click();
  const gainInput = page.getByRole("spinbutton", { name: "gain" });
  await expect(gainInput).toHaveValue("0.7");
  await gainInput.fill("0.35");

  await page
    .getByRole("combobox", { name: "Node" })
    .selectOption("FeedbackDelay");
  await page.getByRole("button", { name: "Add node" }).click();
  await expect(page.getByText("Graph valid", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Start Audio" }).click();
  await expect(page.getByText("Audio: ready")).toBeVisible();
});

test("builds performance controls and records performer interaction", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "+ Performer" }).click();
  await page.getByRole("button", { name: "Performance" }).click();

  await page.getByLabel("Performance control type").selectOption("xy");
  await page.getByRole("button", { name: "Add control" }).click();
  await page.getByLabel("Label").fill("Spatial gesture");
  await expect(page.getByText("Spatial gesture")).toBeVisible();

  await page.getByRole("button", { name: "Experience" }).click();
  await page
    .getByLabel("Monitor")
    .selectOption({ label: "New Performer · performer" });
  await expect(page.getByLabel("Tone")).toBeVisible();
  await page.getByLabel("Tone").fill("0.8");
});

test("captures four history layers and branches from the past", async ({
  page,
}) => {
  await page.goto("/");
  await page.waitForTimeout(350);
  await page.getByRole("button", { name: "History" }).click();

  await expect(page.getByText("Inspect, never rewind live")).toBeVisible();
  await page.getByRole("button", { name: "Branch from here" }).click();
  await expect(page.getByText(/branch of/)).toBeVisible();

  await page.getByLabel("Mix source layer").selectOption("spatial");
  await page.getByRole("button", { name: "Add layer" }).click();
  await expect(
    page.getByRole("button", { name: "Remove spatial mix source" }),
  ).toBeVisible();
});

test("exports and imports a .roomsynth package", async ({ page }) => {
  await page.goto("/");
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export .roomsynth" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.roomsynth$/);
  const path = await download.path();
  expect(path).not.toBeNull();
  if (path === null) {
    return;
  }

  await page.getByLabel("Import roomsynth package").setInputFiles(path);
  await expect(page.getByText("Storage: imported")).toBeVisible();
});

test("restores a manual recovery snapshot", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Storage: saved")).toBeVisible();

  await page.getByRole("button", { name: "Speaker 1" }).click();
  await page.getByLabel("Entity name").fill("Damaged name");
  await page.getByRole("button", { name: "Recover" }).click();

  await expect(page.getByText("Storage: recovered")).toBeVisible();
  await page.getByRole("button", { name: "Speaker 1" }).click();
  await expect(page.getByLabel("Entity name")).toHaveValue("Speaker 1");
});
