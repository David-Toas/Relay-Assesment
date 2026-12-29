import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("admin signs in, opens a request, and cancels it", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /continue to dashboard/i }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { name: /service requests/i })).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Export CSV" }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^relay-requests-\d{4}-\d{2}-\d{2}\.csv$/);
  const downloadPath = await download.path();
  if (!downloadPath) throw new Error("The CSV download did not produce a file.");
  const csv = await readFile(downloadPath, "utf8");
  expect(csv.split("\r\n")).toHaveLength(41);
  expect(csv).toContain('"Request ID","Customer","Assigned provider"');

  const pendingResponse = await page.request.get("/api/requests?status=Pending&pageSize=50");
  const pendingPage = await pendingResponse.json() as { items: Array<{ id: string }> };
  const pendingRequest = pendingPage.items.at(-1);
  expect(pendingRequest).toBeTruthy();
  await page.getByLabel("Filter by status").selectOption("Pending");
  await expect(page.locator("tbody tr")).toHaveCount(8);
  await expect(page.locator("tbody tr").nth(1).locator(".status-badge")).toHaveText("Pending");
  await page.getByRole("button", { name: "Next page" }).click();
  await expect(page.getByRole("button", { name: `View ${pendingRequest?.id}` })).toBeVisible();
  await page.getByRole("button", { name: `View ${pendingRequest?.id}` }).click();
  await expect(page.getByRole("dialog")).toContainText(pendingRequest?.id ?? "");
  await page.getByRole("button", { name: "Cancel request" }).click();
  await expect(page.getByRole("dialog")).toContainText("This action can’t be undone.");
  await page.getByRole("button", { name: "Confirm cancel" }).click();
  await expect(page.getByRole("dialog").getByText("Cancelled", { exact: true })).toBeVisible();
  await expect(page.getByRole("status")).toContainText(`${pendingRequest?.id} was cancelled successfully.`);
});
