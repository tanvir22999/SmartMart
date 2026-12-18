import { test, expect } from '@playwright/test';

test.describe('SmartMart Onboarding & Verification E2E', () => {
  test('switches language between bn and en on onboarding workspace', async ({
    page,
  }) => {
    const response = await page.goto('/onboarding');
    const headers = response?.headers() ?? {};
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['x-frame-options']).toBe('DENY');
    expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('স্মার্টমার্ট');

    await page.getByRole('button', { name: 'English' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('SmartMart');
  });

  test('completes business registration and document upload flow', async ({
    page,
  }) => {
    await page.route('**/api/v1/categories**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: [{ id: 'cat-1', nameEn: 'Electronics', nameBn: 'ইলেকট্রনিক্স' }],
        }),
      });
    });

    let uploadCount = 0;
    await page.route('**/api/v1/uploads', async (route) => {
      if (route.request().method() !== 'POST') return route.continue();
      uploadCount += 1;
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({ data: { fileId: `file-${uploadCount}` } }),
      });
    });
    await page.route('**/api/v1/uploads/**', async (route) => {
      if (route.request().method() !== 'PUT') return route.continue();
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: { status: 'UPLOADED' } }),
      });
    });

    let submittedBusinessCoordinates: { latitude: number; longitude: number } | undefined;
    await page.route('**/api/v1/seller/business', async (route) => {
      if (route.request().method() === 'POST') {
        const body = route.request().postDataJSON();
        submittedBusinessCoordinates = { latitude: body.latitude, longitude: body.longitude };
        await route.fulfill({
          status: 201,
          contentType: 'application/json',
          body: JSON.stringify({ data: { id: 'biz-1', status: 'PENDING' } }),
        });
      } else {
        await route.continue();
      }
    });

    let submittedDocTypes: string[] = [];
    let submittedTinBin: string | undefined;
    let submittedRegistrationNo: string | undefined;
    await page.route('**/api/v1/seller/verification', async (route) => {
      const body = route.request().postDataJSON();
      submittedDocTypes = body.documents.map((document: { type: string }) => document.type);
      submittedTinBin = body.tinBin;
      submittedRegistrationNo = body.registrationNo;
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          data: { submissionId: 'sub-1', status: 'PENDING' },
        }),
      });
    });

    await page.context().grantPermissions(['geolocation']);
    await page.context().setGeolocation({ latitude: 24.8949, longitude: 91.8687 });
    await page.goto('/onboarding');
    await page.getByRole('button', { name: 'English' }).click();

    await page.getByRole('button', { name: 'Business' }).click();
    await page.getByPlaceholder('Owner name').fill('Md. Tanbir');
    await page.getByPlaceholder('Business name').fill('Tanbir Mart');
    await page.getByPlaceholder('Business email').fill('mart@example.com');
    await page.getByPlaceholder('Business phone').fill('+8801711111111');
    await page.getByPlaceholder('Street address').fill('12 Zindabazar');
    await page.getByPlaceholder('District').fill('Sylhet');
    await page.getByPlaceholder('Area').fill('Zindabazar');
    await page.getByRole('button', { name: 'Use my location' }).click();
    await expect(page.getByPlaceholder('Latitude')).toHaveValue('24.894900');
    await expect(page.getByPlaceholder('Longitude')).toHaveValue('91.868700');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: 'Submit' }).click();

    await expect(
      page.getByText('Business details submitted successfully.'),
    ).toBeVisible();
    expect(submittedBusinessCoordinates).toEqual({
      latitude: 24.8949,
      longitude: 91.8687,
    });

    await page.getByRole('button', { name: 'Upload Docs' }).click();
    await page.getByLabel('Trade licence number').fill('TL-123');
    const documentInputs = page.locator('input[type="file"]');
    for (let index = 0; index < 3; index += 1) {
      await documentInputs.nth(index).setInputFiles({
        name: `document-${index}.png`,
        mimeType: 'image/png',
        buffer: Buffer.from(`fake-document-${index}`),
      });
    }
    await page.getByLabel('TIN / BIN number (optional)').fill('TIN-456');
    await page.getByLabel('Business registration number (optional)').fill('REG-789');
    await documentInputs.nth(3).setInputFiles({
      name: 'tin-bin.png',
      mimeType: 'image/png',
      buffer: Buffer.from('fake-tin-bin'),
    });
    await documentInputs.nth(4).setInputFiles(
      Array.from({ length: 4 }, (_, index) => ({
        name: `other-${index}.pdf`,
        mimeType: 'application/pdf',
        buffer: Buffer.from(`fake-other-${index}`),
      })),
    );
    await page.getByRole('button', { name: 'Submit' }).click();

    await expect(
      page.getByText('Documents uploaded. Pending verification review.'),
    ).toBeVisible();
    expect(uploadCount).toBe(8);
    expect(submittedDocTypes.filter((type) => type === 'OTHER')).toHaveLength(4);
    expect(submittedTinBin).toBe('TIN-456');
    expect(submittedRegistrationNo).toBe('REG-789');
  });

  test('approves pending submission in admin review queue', async ({ page }) => {
    await page.route(
      (url) => url.pathname === '/api/v1/admin/verifications' && url.searchParams.get('status') === 'PENDING',
      async (route) => {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            data: {
              items: [
                {
                  id: 'ver-1',
                  createdAt: new Date().toISOString(),
                  seller: { businessName: 'Sylhet Traders', nameFlagged: false },
                },
              ],
            },
          }),
        });
      },
    );

    await page.route('**/api/v1/admin/verifications/ver-1', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
            documents: [{ id: 'doc-1', type: 'OWNER_NID' }],
            seller: { ownerName: 'Karim' },
          },
        }),
      });
    });

    await page.route('**/api/v1/admin/verifications/ver-1/decision', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: { ok: true } }),
      });
    });

    await page.goto('/onboarding');
    await page.getByRole('button', { name: 'English' }).click();
    await page.getByRole('button', { name: 'Admin Review' }).click();

    await expect(page.getByText('Sylhet Traders')).toBeVisible();
    await page.getByRole('button', { name: 'Approve' }).click();

    await expect(
      page.getByText('No pending verification submissions.'),
    ).toBeVisible();
  });
});
