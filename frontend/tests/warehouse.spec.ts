import { test, expect } from "@playwright/test";

const ADMIN_USER = process.env.EVAL_ADMIN_USERNAME || "demo_admin";
const ADMIN_PASS = process.env.EVAL_ADMIN_PASSWORD || "ChangeMeAdmin123!";
const AUDITOR_USER = process.env.EVAL_AUDITOR_USERNAME || "demo_auditor";
const AUDITOR_PASS = process.env.EVAL_AUDITOR_PASSWORD || "ChangeMeAuditor123!";
const TECH_USER = process.env.EVAL_TECHNICIAN_USERNAME || "demo_technician";
const TECH_PASS = process.env.EVAL_TECHNICIAN_PASSWORD || "ChangeMeTech123!";
const API_BASE = process.env.API_BASE_URL || "http://127.0.0.1:8000";

async function login(page:any, username:string, password:string) {
  await page.goto("/");
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", {name:"Sign In"}).click();
  await expect(page.getByTestId("user-badge")).toContainText(username);
}

test.describe("ASRS Warehouse E2E", () => {
  test("Health endpoint responds without auth", async ({request}) => {
    expect((await request.get(`${API_BASE}/health/`)).ok()).toBeTruthy();
  });
  test("Technician can load and unload a pallet", async ({page}) => {
    await login(page,TECH_USER,TECH_PASS);
    await expect(page.getByTestId("slot-A1")).toContainText("TRANSFER");
    await expect(page.getByTestId("shuttle-status")).toContainText("SH-01");
    await page.getByTestId("slot-B2").click();
    await page.getByRole("button",{name:"Load into B2"}).click();
    await page.getByLabel("Pallet Number").fill("PLT-E2E-99");
    await page.getByLabel("Barcode").fill("BC-E2E-99");
    await page.getByLabel("Item Name").fill("Test Hydraulic Valve");
    await page.getByLabel("Quantity").fill("10");
    await page.getByRole("button",{name:"Confirm Load"}).click();
    await expect(page.getByTestId("slot-B2")).toContainText("OCCUPIED");
    await expect(page.getByTestId("pallet-details")).toContainText("PLT-E2E-99");
    await page.getByRole("button",{name:"Unload Pallet via A1"}).click();
    await expect(page.getByTestId("slot-B2")).toContainText("FREE");
  });
  test("Auditor sees dashboard and cannot operate", async ({page}) => {
    await login(page,AUDITOR_USER,AUDITOR_PASS);
    await expect(page.getByRole("button",{name:"+ Load Pallet via A1"})).toHaveCount(0);
    await expect(page.getByRole("button",{name:"User Management"})).toHaveCount(0);
    await page.getByRole("button",{name:"Auditor Dashboard"}).click();
    await expect(page.getByText("7-Day Occupancy vs. Free Capacity")).toBeVisible();
  });
  test("Admin can manage users and API rejects unauthenticated admin access", async ({page,request}) => {
    await login(page,ADMIN_USER,ADMIN_PASS);
    await page.getByRole("button",{name:"User Management"}).click();
    const tempUser=`temp_op_${Date.now()}`;
    await page.getByLabel("New Username").fill(tempUser);
    await page.getByLabel("Password").fill("TempPass12345!");
    await page.getByRole("button",{name:"Create User"}).click();
    await expect(page.getByText(tempUser)).toBeVisible();
    const row=page.locator("tr",{hasText:tempUser});
    await row.getByRole("button",{name:"Delete"}).click();
    await expect(page.getByText(tempUser)).toHaveCount(0);
    expect((await request.get(`${API_BASE}/api/admin/users/`)).status()).toBe(401);
  });
});
