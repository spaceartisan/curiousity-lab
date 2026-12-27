import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/curiousity-lab/play/");
  await page
    .getByRole("button", { name: "Play without activity history" })
    .click();
});

for (const [name, width, height] of [
  ["iPad upright", 820, 1180],
  ["iPad on its side", 1180, 820],
] as const)
  test(`${name}: the whole board and its keys are in view together`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height });
    await page.getByRole("button", { name: /^Numbers Sudoku/ }).click();
    for (const [tab, board] of [
      ["Sudoku", ".sudoku"],
      ["Killer Sudoku", ".killer-grid"],
    ]) {
      await page.getByRole("tab", { name: tab, exact: true }).click();
      const grid = (await page.locator(board).boundingBox())!;
      const keys = (await page.locator(".numberpad").boundingBox())!;
      expect(grid.y + grid.height).toBeLessThanOrEqual(height);
      expect(keys.y + keys.height).toBeLessThanOrEqual(height);
      // Beside or below, never on top of the board.
      expect(
        keys.y >= grid.y + grid.height || keys.x >= grid.x + grid.width,
      ).toBe(true);
    }
    // The clue numbers were 13px here; they also follow the text setting.
    const clue = () =>
      page
        .locator(".ksum")
        .first()
        .evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
    const comfortable = await clue();
    expect(comfortable).toBeGreaterThanOrEqual(16);
    await page.screenshot({ path: info.outputPath("killer.png") });
    await page.getByRole("button", { name: "Settings" }).click();
    await page.getByLabel(/Text size/).selectOption("large");
    await page.getByRole("button", { name: "Back to games" }).click();
    await page.getByRole("button", { name: /^Continue Killer/ }).click();
    expect(await clue()).toBeGreaterThan(comfortable);
  });

test("asking to hear a piece turns sound on", async ({ page }) => {
  await page.getByRole("button", { name: /^Music Name the piece/ }).click();
  await expect(page.getByText("Sound is off.")).toBeVisible();
  await page.getByRole("button", { name: "Play the excerpt" }).click();
  await expect(page.getByText("Sound is off.")).toBeHidden();
  await expect(page.getByRole("button", { name: "Stop" })).toBeVisible();
});
