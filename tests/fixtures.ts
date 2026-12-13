import { test as base, expect } from '@playwright/test';
import type { Locator, Page, TestInfo } from '@playwright/test';
import fs from 'fs';
import sharp from 'sharp';

const bannerHeight = 64;

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

async function addTimestampBanner(screenshot: Buffer, screenshotName: string): Promise<Buffer> {
  const image = sharp(screenshot);
  const { width } = await image.metadata();

  if (width === undefined) {
    throw new Error('Unable to determine screenshot width');
  }

  const timestamp = `Screenshot Date & Time: ${new Date().toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'medium',
    hour12: true,
  })}`;

  const banner = Buffer.from(`
    <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${bannerHeight}">
      <rect width="100%" height="100%" fill="#2d0a86" />
      <text x="${width / 2}" y="24" text-anchor="middle" fill="#ffffff" font-family="Arial, sans-serif" font-size="12" font-weight="bold">${escapeXml(screenshotName)}</text>
      <text x="${width / 2}" y="48" text-anchor="middle" fill="#ffffff" font-family="Arial, sans-serif" font-size="12">${escapeXml(timestamp)}</text>
    </svg>
  `);

  return image
    .extend({ top: bannerHeight, background: '#2d0a86' })
    .composite([{ input: banner, left: 0, top: 0 }])
    .png()
    .toBuffer();
}

function screenshotFileName(name: string): string {
  return `${name.replace(/[<>:"/\\|?*\x00-\x1F]/g, '-')}.png`;
}

async function saveScreenshot(testInfo: TestInfo, screenshot: Buffer, name: string): Promise<void> {
  fs.mkdirSync('screenshots', { recursive: true });

  const screenshotName = screenshotFileName(name);
  const withBanner = await addTimestampBanner(screenshot, screenshotName);

  await fs.promises.writeFile(`screenshots/${screenshotName}`, withBanner);
  await testInfo.attach(screenshotName, { body: withBanner, contentType: 'image/png' });
}

export async function takeScreenshot(page: Page, testInfo: TestInfo, name: string): Promise<void> {
  const screenshot = await page.screenshot({ fullPage: true, animations: 'disabled' });
  await saveScreenshot(testInfo, screenshot, name);
}

export async function takeDropdownScreenshot(page: Page, testInfo: TestInfo, dropdown: Locator): Promise<void> {
  await expect(dropdown).toBeVisible();

  const options = (await dropdown.locator('option').allTextContents()).map((text) => text.trim());
  const selectedIndex = await dropdown.evaluate((select: HTMLSelectElement) => select.selectedIndex);
  const position = await dropdown.evaluate((select: HTMLSelectElement) => {
    const rect = select.getBoundingClientRect();
    return {
      left: Math.round(rect.left + window.scrollX),
      top: Math.round(rect.bottom + window.scrollY),
      width: Math.round(rect.width),
    };
  });

  const screenshot = await page.screenshot({ fullPage: true, animations: 'disabled' });
  const { width: pageWidth = 0, height: pageHeight = 0 } = await sharp(screenshot).metadata();

  const rowHeight = 18;
  const longestOption = Math.max(...options.map((option) => option.length));
  const listWidth = Math.min(Math.max(position.width, longestOption * 8 + 24), pageWidth - position.left);
  const listHeight = options.length * rowHeight + 4;

  const rows = options.map((option, index) => {
    const y = 2 + index * rowHeight;
    const highlight = index === selectedIndex
      ? `<rect x="1" y="${y}" width="${listWidth - 2}" height="${rowHeight}" fill="#1e74d0" />`
      : '';
    const colour = index === selectedIndex ? '#ffffff' : '#000000';
    return `${highlight}<text x="8" y="${y + 13}" fill="${colour}" font-family="Arial, sans-serif" font-size="13">${escapeXml(option)}</text>`;
  });

  const list = Buffer.from(`
    <svg xmlns="http://www.w3.org/2000/svg" width="${listWidth}" height="${listHeight}">
      <rect x="0.5" y="0.5" width="${listWidth - 1}" height="${listHeight - 1}" fill="#ffffff" stroke="#767676" />
      ${rows.join('')}
    </svg>
  `);

  const extraHeight = Math.max(0, position.top + listHeight + 10 - pageHeight);
  const withList = await sharp(screenshot)
    .extend({ bottom: extraHeight, background: '#ffffff' })
    .composite([{ input: list, left: position.left, top: position.top + 1 }])
    .png()
    .toBuffer();

  await saveScreenshot(testInfo, withList, testInfo.title);
}

export const test = base.extend<{ autoScreenshot: void }>({
  autoScreenshot: [
    async ({ page }, use, testInfo) => {
      await use();

      if (testInfo.status === 'skipped') return;
      if (testInfo.attachments.some((attachment) => attachment.name === screenshotFileName(testInfo.title))) return;

      try {
        await takeScreenshot(page, testInfo, testInfo.title);
      } catch (error) {
        if (testInfo.status === testInfo.expectedStatus) throw error;
      }
    },
    { auto: true },
  ],
});

export { expect };
