import { expect, test } from "@playwright/test";

test("provider map renders Leaflet markers with OSM attribution", async ({ page }) => {
  const transparentTile = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRysAAAAASUVORK5CYII=",
    "base64",
  );
  await page.route("https://tile.openstreetmap.org/**", (route) => route.fulfill({
    status: 200,
    contentType: "image/png",
    body: transparentTile,
  }));
  await page.goto("/");
  await page.getByRole("button", { name: /continue to dashboard/i }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.locator(".provider-map-marker")).toHaveCount(6);
  await expect(page.locator(".leaflet-control-attribution")).toContainText("OpenStreetMap contributors");
  await expect(page.getByText("Street map tiles are unavailable")).toHaveCount(0);
});

test("provider map falls back to coordinates when OSM tiles fail", async ({ page }) => {
  await page.route("https://tile.openstreetmap.org/**", (route) => route.abort());
  await page.goto("/");
  await page.getByRole("button", { name: /continue to dashboard/i }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("status")).toContainText("Street map tiles are unavailable");
  await expect(page.getByRole("region", { name: "Coordinate-based provider map of Austin, Texas" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Marcus Reed/ })).toBeVisible();
  await expect(page.locator(".map-pin-busy")).toHaveCount(1);
  await expect(page.locator(".map-legend")).toContainText("Busy");
});
