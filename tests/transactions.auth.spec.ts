import { test, expect, takeDropdownScreenshot, takeScreenshot } from './fixtures';
import type { Locator, Page, TestInfo } from '@playwright/test';

const homeUrl = 'https://dapp04-itsadminportal.its-connect.dev/HomePage.aspx';
const transactionUrl = 'https://dapp04-itsadminportal.its-connect.dev/TransactionView.aspx';

const validTerminalId = '24509139';
const validTransactionId = '2639';
const validUniqueTransactionNumber = '261207115921455';
const validAcquirer = 'Finaro';
const acquirerWithNoRecentResults = 'AIB';

const column = {
  date: 0,
  supplierId: 1,
  reference: 2,
  amount: 3,
  transactionType: 4,
  requestType: 5,
  authCode: 6,
  cardScheme: 8,
  status: 9,
};

type TransactionFilters = {
  startDate?: string;
  endDate?: string;
  supplierId?: string;
  reference?: string;
  amount?: string;
  authCode?: string;
  status?: string;
  terminalId?: string;
  transactionType?: string;
  requestType?: string;
  transactionId?: string;
  uniqueTransactionNumber?: string;
  cardScheme?: string;
  acquirer?: string;
};

function startDateFilter(page: Page): Locator {
  return page.locator('#ObjContentPlaceHolder_txtStartDate');
}

function endDateFilter(page: Page): Locator {
  return page.locator('#ObjContentPlaceHolder_txtEndDate');
}

function supplierIdFilter(page: Page): Locator {
  return page.locator('#ObjContentPlaceHolder_txtMerchantID');
}

function referenceFilter(page: Page): Locator {
  return page.locator('#ObjContentPlaceHolder_txtTransactionRef');
}

function amountFilter(page: Page): Locator {
  return page.locator('#ObjContentPlaceHolder_txtAmount');
}

function authCodeFilter(page: Page): Locator {
  return page.locator('#ObjContentPlaceHolder_txtAuthCode');
}

function statusFilter(page: Page): Locator {
  return page.locator('#ObjContentPlaceHolder_ddlStatus');
}

function terminalIdFilter(page: Page): Locator {
  return page.locator('#ObjContentPlaceHolder_txtTerminalID');
}

function transactionTypeFilter(page: Page): Locator {
  return page.locator('#ObjContentPlaceHolder_ddlTransactionType');
}

function requestTypeFilter(page: Page): Locator {
  return page.locator('#ObjContentPlaceHolder_ddlRequestType');
}

function transactionIdFilter(page: Page): Locator {
  return page.locator('#ObjContentPlaceHolder_txtTransactionID');
}

function uniqueTransactionNumberFilter(page: Page): Locator {
  return page.locator('#ObjContentPlaceHolder_txtTransUniNbr');
}

function cardSchemeFilter(page: Page): Locator {
  return page.locator('#ObjContentPlaceHolder_ddlCardScheme');
}

function acquirerFilter(page: Page): Locator {
  return page.locator('#ObjContentPlaceHolder_ddlAcquiererID');
}

function advancedSearchPanel(page: Page): Locator {
  return page.locator('#ObjContentPlaceHolder_divAdvanceSearch');
}

function transactionsTable(page: Page): Locator {
  return page.locator('#ObjContentPlaceHolder_grdTransaction');
}

function transactionRows(page: Page): Locator {
  return transactionsTable(page)
    .locator(':scope > tbody > tr:not(.Pager)')
    .filter({ has: page.locator('td:first-child', { hasText: /^\s*\d{2}\/\d{2}\/\d{4}/ }) });
}

function noResultsFound(page: Page): Locator {
  return transactionsTable(page).locator('tr.NoDataRecord', { hasText: 'No Results Found' });
}

function transactionPager(page: Page): Locator {
  return transactionsTable(page).locator(':scope > tbody > tr.Pager');
}

function cell(row: Locator, index: number): Locator {
  return row.locator(':scope > td').nth(index);
}

const londonDate = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/London',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

function dateAtOffset(dayOffset: number, endOfDay = false): string {
  const date = londonDate.format(new Date(Date.now() + dayOffset * 24 * 60 * 60 * 1000));
  return `${date} ${endOfDay ? '23:59' : '00:00'}`;
}

function lastMonth(): { month: string; year: number; lastDay: number } {
  const [, month, year] = londonDate.format(new Date()).split('/').map(Number) as [number, number, number];
  const previousMonth = month === 1 ? 12 : month - 1;
  const previousYear = month === 1 ? year - 1 : year;
  const lastDay = new Date(Date.UTC(year, month - 1, 0)).getUTCDate();
  return { month: String(previousMonth).padStart(2, '0'), year: previousYear, lastDay };
}

function startOfLastMonth(): string {
  const { month, year } = lastMonth();
  return `01/${month}/${year} 00:00`;
}

function endOfLastMonth(): string {
  const { month, year, lastDay } = lastMonth();
  return `${lastDay}/${month}/${year} 23:59`;
}

function transactionDateValue(dateText: string): number {
  const match = dateText.match(/^\s*(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2}))?/);
  if (!match) {
    throw new Error(`Unexpected transaction date: ${dateText}`);
  }
  const [, day, month, year, hours = '0', minutes = '0'] = match;
  return Date.UTC(Number(year), Number(month) - 1, Number(day), Number(hours), Number(minutes));
}

async function waitForPostBack(page: Page, action: () => Promise<void>): Promise<void> {
  await page.evaluate(() => {
    const win = window as unknown as { requestDone?: boolean; Sys: any };
    win.requestDone = false;
    const manager = win.Sys.WebForms.PageRequestManager.getInstance();
    const onEnd = () => {
      win.requestDone = true;
      manager.remove_endRequest(onEnd);
    };
    manager.add_endRequest(onEnd);
  });
  await action();
  await page.waitForFunction(() => (window as unknown as { requestDone?: boolean }).requestDone !== false);
  await page.waitForLoadState('load');
}

async function submitViewSearch(page: Page): Promise<void> {
  await waitForPostBack(page, () => page.locator('#ObjContentPlaceHolder_btnView').click());
}

async function openAdvancedSearch(page: Page): Promise<void> {
  if (!(await advancedSearchPanel(page).isVisible())) {
    await page.getByRole('button', { name: 'Advanced Search', exact: true }).click();
  }
  await expect(advancedSearchPanel(page)).toBeVisible();
  await expect(terminalIdFilter(page)).toBeVisible();
}

async function searchByTransactionFilters(page: Page, search: TransactionFilters): Promise<void> {
  const advancedFields = [
    search.terminalId, search.transactionType, search.requestType, search.transactionId,
    search.uniqueTransactionNumber, search.cardScheme, search.acquirer,
  ];
  if (advancedFields.some((value) => value !== undefined)) {
    await openAdvancedSearch(page);
  }

  const textBoxes: Array<[string | undefined, Locator]> = [
    [search.startDate, startDateFilter(page)],
    [search.endDate, endDateFilter(page)],
    [search.supplierId, supplierIdFilter(page)],
    [search.reference, referenceFilter(page)],
    [search.amount, amountFilter(page)],
    [search.authCode, authCodeFilter(page)],
    [search.terminalId, terminalIdFilter(page)],
    [search.transactionId, transactionIdFilter(page)],
    [search.uniqueTransactionNumber, uniqueTransactionNumberFilter(page)],
  ];
  for (const [value, textBox] of textBoxes) {
    if (value === undefined) continue;
    await textBox.fill(value);
    await expect(textBox).toHaveValue(value);
  }

  const dropdowns: Array<[string | undefined, Locator]> = [
    [search.status, statusFilter(page)],
    [search.transactionType, transactionTypeFilter(page)],
    [search.requestType, requestTypeFilter(page)],
    [search.cardScheme, cardSchemeFilter(page)],
    [search.acquirer, acquirerFilter(page)],
  ];
  for (const [label, dropdown] of dropdowns) {
    if (label === undefined) continue;
    await dropdown.selectOption({ label });
    await expect(dropdown.locator('option:checked')).toHaveText(label);
  }

  await submitViewSearch(page);
}

async function searchBySupplierId(page: Page, supplierId: string): Promise<void> {
  await searchByTransactionFilters(page, { startDate: '', endDate: '', supplierId });
}

async function searchByReference(page: Page, reference: string): Promise<void> {
  await searchByTransactionFilters(page, { startDate: '', endDate: '', supplierId: '', reference });
}

async function searchByAmount(page: Page, amount: string): Promise<void> {
  await searchByTransactionFilters(page, { startDate: '', endDate: '', amount });
}

async function searchByAuthCode(page: Page, authCode: string): Promise<void> {
  await searchByTransactionFilters(page, { startDate: '', endDate: '', authCode });
}

async function searchByDateRange(page: Page, startDate: string, endDate: string, status?: string): Promise<void> {
  await searchByTransactionFilters(page, {
    startDate,
    endDate,
    ...(status === undefined ? {} : { status }),
  });
}

async function expectNoResults(page: Page): Promise<void> {
  await expect(noResultsFound(page)).toBeVisible();
  await expect(transactionRows(page)).toHaveCount(0);
}

async function expectResults(page: Page): Promise<void> {
  await expect(transactionRows(page).first()).toBeVisible();
  await expect(noResultsFound(page)).toHaveCount(0);
}

async function expectDateWithin(row: Locator, startDate?: string, endDate?: string): Promise<void> {
  const dateValue = transactionDateValue(await cell(row, column.date).innerText());
  if (startDate) expect(dateValue).toBeGreaterThanOrEqual(transactionDateValue(startDate));
  if (endDate) expect(dateValue).toBeLessThanOrEqual(transactionDateValue(endDate));
}

async function expectRowAmount(row: Locator, amount: string): Promise<void> {
  const amounts = (await cell(row, column.amount).innerText())
    .split('/')
    .map((value) => Number(value.replace(/[^\d.-]/g, '')));
  expect(amounts).toContain(Number(amount));
}

async function checkEveryTransactionResultPage(
  page: Page,
  testInfo: TestInfo,
  verifyRow: (row: Locator) => Promise<void>,
): Promise<{ pages: number; rows: number }> {
  await expectResults(page);
  const rows = transactionRows(page);
  const hasPages = (await transactionPager(page).count()) > 0;
  let totalRows = 0;

  for (let pageNumber = 1; ; pageNumber += 1) {
    const rowCount = await rows.count();
    expect(rowCount).toBeGreaterThan(0);
    for (let index = 0; index < rowCount; index += 1) {
      await verifyRow(rows.nth(index));
    }
    totalRows += rowCount;

    if (hasPages) {
      await takeScreenshot(page, testInfo, `${testInfo.title} - results page ${pageNumber}`);
    }

    const nextPageLink = transactionPager(page).locator(`a[href*="'Page$${pageNumber + 1}'"]`);
    if ((await nextPageLink.count()) === 0) {
      return { pages: pageNumber, rows: totalRows };
    }
    await waitForPostBack(page, () => nextPageLink.click());
    await expect(transactionPager(page).locator('td > span').first()).toHaveText(String(pageNumber + 1));
  }
}

async function expectBlankFilterKeepsResults(page: Page, clearFilter: () => Promise<unknown>): Promise<void> {
  await searchByDateRange(page, dateAtOffset(-30), dateAtOffset(0, true));
  await expectResults(page);
  const originalRows = await transactionRows(page).allInnerTexts();

  await openAdvancedSearch(page);
  await clearFilter();
  await submitViewSearch(page);

  await expectResults(page);
  expect(await transactionRows(page).allInnerTexts()).toEqual(originalRows);
}

async function dropdownOptions(dropdown: Locator): Promise<string[]> {
  return (await dropdown.locator('option').allTextContents()).map((text) => text.trim());
}

test.beforeEach(async ({ page }) => {
  await page.goto(transactionUrl);
  await expect(page.getByRole('heading', { name: 'Transaction Search' })).toBeVisible();
});

test('Admin Portal - Verify Transactions dropdown menu', async ({ page }) => {
  await page.goto(homeUrl);
  await page.getByText(/^Transactions?$/i).first().click();

  const dropdown = page.locator('.dropdown-menu:visible, [role="menu"]:visible').first();
  await expect(dropdown).toBeVisible();
  await expect(dropdown.getByText(/Transaction Summary/i)).toBeVisible();
});

test('Admin Portal - Transaction Summary opens Transaction View page', async ({ page }) => {
  await page.goto(homeUrl);
  await page.getByText(/^Transactions?$/i).first().click();
  await page .locator('.dropdown-menu:visible, [role="menu"]:visible').getByText(/Transaction Summary/i).first().click();

  await expect(page).toHaveURL(/TransactionView\.aspx/);
  await expect(page).toHaveTitle('HQ1-ITS-DAPP04 - ITS Admin Portal');
  await expect(page.getByRole('heading', { name: 'Transaction Search' })).toBeVisible();
});

test('Transaction Search - returns transactions for valid Supplier ID CFT_Testing', async ({ page }, testInfo) => {
  const supplierId = 'CFT_Testing';
  await searchBySupplierId(page, supplierId);

  const { rows } = await checkEveryTransactionResultPage(page, testInfo, async (row) => {
    await expect(cell(row, column.supplierId)).toHaveText(supplierId);
  });
  expect(rows).toBeGreaterThan(0);
});

test('Transaction Search - returns transactions for valid Supplier ID TMNL_ACCRD_SHIFT4', async ({ page }, testInfo) => {
  const supplierId = 'TMNL_ACCRD_SHIFT4';
  await searchBySupplierId(page, supplierId);

  const { rows } = await checkEveryTransactionResultPage(page, testInfo, async (row) => {
    await expect(cell(row, column.supplierId)).toHaveText(supplierId);
  });
  expect(rows).toBeGreaterThan(0);
});

test('Transaction Search - shows no results for an unknown Supplier ID', async ({ page }) => {
  await searchBySupplierId(page, '000000000');
  await expectNoResults(page);
});

test('Transaction Search - handles a blank Supplier ID', async ({ page }) => {
  await searchByTransactionFilters(page, {
    startDate: dateAtOffset(-30),
    endDate: dateAtOffset(0, true),
    supplierId: '',
  });

  await expect(supplierIdFilter(page)).toHaveValue('');
  await expectResults(page);
});

test('Transaction Search - returns transactions for valid Reference RCFT241020261647359270', async ({ page }, testInfo) => {
  const reference = 'RCFT241020261647359270';
  await searchByReference(page, reference);

  const { rows } = await checkEveryTransactionResultPage(page, testInfo, async (row) => {
    await expect(cell(row, column.reference)).toHaveText(reference);
  });
  expect(rows).toBeGreaterThan(0);
});

test('Transaction Search - returns transactions for valid Reference TXN_1794844879140_5886', async ({ page }, testInfo) => {
  const reference = 'TXN_1794844879140_5886';
  await searchByReference(page, reference);

  const { rows } = await checkEveryTransactionResultPage(page, testInfo, async (row) => {
    await expect(cell(row, column.reference)).toHaveText(reference);
  });
  expect(rows).toBeGreaterThan(0);
});

test('Transaction Search - shows no results for an unknown Reference', async ({ page }) => {
  await searchByReference(page, '000000000');
  await expectNoResults(page);
});

test('Transaction Search - handles a blank Reference', async ({ page }) => {
  await searchByTransactionFilters(page, {
    startDate: dateAtOffset(-30),
    endDate: dateAtOffset(0, true),
    reference: '',
  });

  await expect(referenceFilter(page)).toHaveValue('');
  await expectResults(page);
});

test('Transaction Search - shows the Auth Code field', async ({ page }) => {
  await expect(authCodeFilter(page)).toBeVisible();
  await expect(authCodeFilter(page)).toHaveValue('');
});

test('Transaction Search - returns transactions for a valid Auth Code', async ({ page }, testInfo) => {
  const authCode = '022723';
  await searchByAuthCode(page, authCode);

  const { rows } = await checkEveryTransactionResultPage(page, testInfo, async (row) => {
    await expect(cell(row, column.authCode)).toHaveText(authCode);
  });
  expect(rows).toBeGreaterThan(0);
});

test('Transaction Search - searches Auth Code within the last month', async ({ page }, testInfo) => {
  const authCode = '051305';
  const startDate = dateAtOffset(-30);
  const endDate = dateAtOffset(0, true);
  await searchByTransactionFilters(page, { startDate, endDate, authCode });

  const { rows } = await checkEveryTransactionResultPage(page, testInfo, async (row) => {
    await expect(cell(row, column.authCode)).toHaveText(authCode);
    await expectDateWithin(row, startDate, endDate);
  });
  expect(rows).toBeGreaterThan(0);
});

test('Transaction Search - shows no results for an unknown Auth Code', async ({ page }) => {
  await searchByAuthCode(page, '0000000000');
  await expectNoResults(page);
});

test('Transaction Search - accepts a blank Auth Code', async ({ page }) => {
  await searchByTransactionFilters(page, {
    startDate: dateAtOffset(-30),
    endDate: dateAtOffset(0, true),
    authCode: '',
  });

  await expect(authCodeFilter(page)).toHaveValue('');
  await expectResults(page);
});

test('Transaction Search - returns transactions for a valid Amount', async ({ page }, testInfo) => {
  const amount = '2000';
  await searchByAmount(page, amount);

  const { rows } = await checkEveryTransactionResultPage(page, testInfo, (row) => expectRowAmount(row, amount));
  expect(rows).toBeGreaterThan(0);
});

for (const amount of ['1230', '1023', '10100']) {
  test(`Transaction Search - returns transactions for valid Amount ${amount}`, async ({ page }, testInfo) => {
    await searchByAmount(page, amount);

    const { rows } = await checkEveryTransactionResultPage(page, testInfo, (row) => expectRowAmount(row, amount));
    expect(rows).toBeGreaterThan(0);
  });
}

test('Transaction Search - shows no results for an unknown Amount', async ({ page }) => {
  await searchByAmount(page, '987654321.99');
  await expectNoResults(page);
});

test('Transaction Search - handles a blank Amount', async ({ page }) => {
  await searchByTransactionFilters(page, {
    startDate: dateAtOffset(-30),
    endDate: dateAtOffset(0, true),
    amount: '',
  });

  await expect(amountFilter(page)).toHaveValue('');
  await expectResults(page);
});

test('Transaction Search - handles Amount zero', async ({ page }) => {
  const startDate = dateAtOffset(-30);
  const endDate = dateAtOffset(0, true);

  await searchByTransactionFilters(page, { startDate, endDate, amount: '' });
  await expectResults(page);
  const rowsWithBlankAmount = await transactionRows(page).allInnerTexts();

  await searchByTransactionFilters(page, { startDate, endDate, amount: '0' });
  await expect(amountFilter(page)).toHaveValue('0');
  await expectResults(page);
  expect(await transactionRows(page).allInnerTexts()).toEqual(rowsWithBlankAmount);
});

test('Transaction Search - returns no results for a negative Amount', async ({ page }) => {
  await searchByAmount(page, '-1');
  await expectNoResults(page);
});

test('Transaction Search - verifies Amount results across pagination', async ({ page }, testInfo) => {
  const amount = '100';
  await searchByAmount(page, amount);
  await expect(transactionPager(page)).toBeVisible();

  const { pages } = await checkEveryTransactionResultPage(page, testInfo, (row) => expectRowAmount(row, amount));
  expect(pages).toBeGreaterThan(1);
});

test('Transaction Search - shows the Start Date field', async ({ page }) => {
  await expect(startDateFilter(page)).toBeVisible();
  await expect(startDateFilter(page)).toHaveValue(dateAtOffset(0));
});

test('Transaction Search - filters from Start Date when End Date is blank', async ({ page }, testInfo) => {
  const startDate = dateAtOffset(-21);
  await searchByDateRange(page, startDate, '');
  await expect(endDateFilter(page)).toHaveValue('');

  const { rows } = await checkEveryTransactionResultPage(page, testInfo, (row) => expectDateWithin(row, startDate));
  expect(rows).toBeGreaterThan(0);
});

test('Transaction Search - filters within the Start Date and End Date range', async ({ page }, testInfo) => {
  const startDate = dateAtOffset(-14);
  const endDate = dateAtOffset(0, true);
  await searchByDateRange(page, startDate, endDate);

  const { rows } = await checkEveryTransactionResultPage(page, testInfo, (row) => expectDateWithin(row, startDate, endDate));
  expect(rows).toBeGreaterThan(0);
});

test('Transaction Search - includes transactions on the selected date range boundaries', async ({ page }, testInfo) => {
  const startDate = dateAtOffset(0);
  const endDate = dateAtOffset(0, true);
  await searchByDateRange(page, startDate, endDate);

  if (await noResultsFound(page).isVisible()) {
    await expectNoResults(page);
    return;
  }
  await checkEveryTransactionResultPage(page, testInfo, (row) => expectDateWithin(row, startDate, endDate));
});

test('Transaction Search - does not show Invalid Start Date alert when entering a future Start Date', async ({ page }) => {
  const dialogMessages: string[] = [];
  page.on('dialog', async (dialog) => {
    dialogMessages.push(dialog.message());
    await dialog.accept();
  });

  await startDateFilter(page).fill(dateAtOffset(1));
  await startDateFilter(page).press('Tab');
  await submitViewSearch(page);

  expect(dialogMessages).toEqual([]);
});

test('Transaction Search - shows no results for a future date range', async ({ page }) => {
  await searchByDateRange(page, dateAtOffset(3650), dateAtOffset(3650, true));
  await expectNoResults(page);
});

test('Transaction Search - shows no results for a status with no matching date range', async ({ page }) => {
  await searchByDateRange(page, dateAtOffset(3650), dateAtOffset(3650, true), 'Settled');

  await expect(statusFilter(page)).toHaveValue('Settled');
  await expectNoResults(page);
});

test('Transaction Search - shows a warning for a range older than 24 months', async ({ page }) => {
  await searchByDateRange(page, dateAtOffset(-900), dateAtOffset(-899, true));

  await expect(
    page.getByText(/Sorry, transactions older than 24 months cannot be searched\. Please refine your search and try again/i),
  ).toBeVisible();
});

test('Transaction Search - allows a blank Start Date with an End Date', async ({ page }) => {
  await searchByDateRange(page, '', dateAtOffset(0, true));

  await expect(startDateFilter(page)).toHaveValue('');
  await expectNoResults(page);
});

test('Transaction Search - keeps paginated results within the selected date range', async ({ page }, testInfo) => {
  const startDate = dateAtOffset(-21);
  const endDate = dateAtOffset(0, true);
  await searchByDateRange(page, startDate, endDate);
  await expect(transactionPager(page)).toBeVisible();

  const { pages } = await checkEveryTransactionResultPage(page, testInfo, (row) => expectDateWithin(row, startDate, endDate));
  expect(pages).toBeGreaterThan(1);
});

test('Transaction Search - shows the End Date field', async ({ page }) => {
  await expect(endDateFilter(page)).toBeVisible();
  await expect(endDateFilter(page)).toHaveValue(dateAtOffset(0, true));
});

test('Transaction Search - shows all Transaction Status options', async ({ page }, testInfo) => {
  await expect(statusFilter(page)).toBeVisible();
  expect(await dropdownOptions(statusFilter(page))).toEqual([
    'Select',
    'AwaitingSettlement',
    'Referred',
    'Declined',
    'Matchhold',
    'SubmittedtoAcquirer',
    'Settled',
    'Cancelled',
    'Excluded',
    'Failed',
    'OnHold',
    'Reversed',
  ]);

  await takeDropdownScreenshot(page, testInfo, statusFilter(page));
});

test('Transaction Search - selects Settled status', async ({ page }) => {
  await statusFilter(page).selectOption({ label: 'Settled' });
  await expect(statusFilter(page)).toHaveValue('Settled');
});

test('Transaction Search - selects Reversed status', async ({ page }) => {
  await statusFilter(page).selectOption({ label: 'Reversed' });
  await expect(statusFilter(page)).toHaveValue('Reversed');
});

for (const status of ['Settled', 'Reversed', 'Declined']) {
  test(`Transaction Search - filters ${status} status from the start of last month to today`, async ({ page }, testInfo) => {
    const startDate = startOfLastMonth();
    const endDate = dateAtOffset(0, true);
    await searchByDateRange(page, startDate, endDate, status);

    const { rows } = await checkEveryTransactionResultPage(page, testInfo, async (row) => {
      await expect(cell(row, column.status)).toHaveText(status);
      await expectDateWithin(row, startDate, endDate);
    });
    expect(rows).toBeGreaterThan(0);
  });
}

test('Transaction Search - shows the Advanced Search button', async ({ page }) => {
  await expect(page.getByRole('button', { name: 'Advanced Search', exact: true })).toBeVisible();
  await expect(terminalIdFilter(page)).toBeHidden();
});

test('Transaction Search - shows additional filters when Advanced Search is clicked', async ({ page }) => {
  await openAdvancedSearch(page);

  await expect(terminalIdFilter(page)).toBeVisible();
  await expect(transactionTypeFilter(page)).toBeVisible();
  await expect(requestTypeFilter(page)).toBeVisible();
  await expect(transactionIdFilter(page)).toBeVisible();
  await expect(uniqueTransactionNumberFilter(page)).toBeVisible();
  await expect(cardSchemeFilter(page)).toBeVisible();
  await expect(acquirerFilter(page)).toBeVisible();
});

test('Transaction Search - opens the Transaction Type dropdown', async ({ page }, testInfo) => {
  await openAdvancedSearch(page);

  await expect(transactionTypeFilter(page)).toHaveValue('');
  expect(await dropdownOptions(transactionTypeFilter(page))).toEqual([
    'Select',
    'sale',
    'refund',
    'csal',
    'msal',
    'mref',
    'verify',
    'kverify',
    'tvoid',
    'none',
    'msale',
    'mrefund',
    'rcft',
  ]);

  await takeDropdownScreenshot(page, testInfo, transactionTypeFilter(page));
});

test('Transaction Search - searches by sale transaction type when View is clicked', async ({ page }, testInfo) => {
  const startDate = dateAtOffset(-89);
  const endDate = dateAtOffset(0, true);
  await searchByTransactionFilters(page, { startDate, endDate, transactionType: 'sale' });

  const { rows } = await checkEveryTransactionResultPage(page, testInfo, async (row) => {
    await expect(cell(row, column.transactionType)).toHaveText(/^sale$/i);
    await expectDateWithin(row, startDate, endDate);
  });
  expect(rows).toBeGreaterThan(0);
});

test('Transaction Search - filters refund transactions for last month', async ({ page }, testInfo) => {
  const startDate = startOfLastMonth();
  const endDate = endOfLastMonth();
  await searchByTransactionFilters(page, { startDate, endDate, transactionType: 'refund' });

  const { rows } = await checkEveryTransactionResultPage(page, testInfo, async (row) => {
    await expect(cell(row, column.transactionType)).toHaveText(/^refund$/i);
    await expectDateWithin(row, startDate, endDate);
  });
  expect(rows).toBeGreaterThan(0);
});

test('Transaction Search - shows the Request Type field when Advanced Search is opened', async ({ page }) => {
  await openAdvancedSearch(page);
  await expect(requestTypeFilter(page)).toBeVisible();
});

test('Transaction Search - opens Request Type dropdown and captures screenshot', async ({ page }, testInfo) => {
  await openAdvancedSearch(page);

  await expect(requestTypeFilter(page).locator('option:checked')).toHaveText('Select');
  expect(await dropdownOptions(requestTypeFilter(page))).toEqual(expect.arrayContaining(['Select', 'auth', 'pay']));

  await takeDropdownScreenshot(page, testInfo, requestTypeFilter(page));
});

test('Transaction Search - shows no results for Request Type auth today', async ({ page }) => {
  await searchByTransactionFilters(page, {
    startDate: dateAtOffset(0),
    endDate: dateAtOffset(0, true),
    requestType: 'auth',
  });
  await expectNoResults(page);
});

test('Transaction Search - filters manually entered dates by Request Type pay', async ({ page }, testInfo) => {
  const startDate = startOfLastMonth();
  const endDate = endOfLastMonth();
  await searchByTransactionFilters(page, { startDate, endDate, requestType: 'pay' });

  const { rows } = await checkEveryTransactionResultPage(page, testInfo, async (row) => {
    await expect(cell(row, column.requestType)).toHaveText(/^pay$/i);
    await expectDateWithin(row, startDate, endDate);
  });
  expect(rows).toBeGreaterThan(0);
});

test('Transaction Search - combines Request Type pay with refund type and dates', async ({ page }, testInfo) => {
  const startDate = startOfLastMonth();
  const endDate = endOfLastMonth();
  await searchByTransactionFilters(page, { startDate, endDate, requestType: 'pay', transactionType: 'refund' });

  const { rows } = await checkEveryTransactionResultPage(page, testInfo, async (row) => {
    await expect(cell(row, column.transactionType)).toHaveText(/^refund$/i);
    await expect(cell(row, column.requestType)).toHaveText(/^pay$/i);
    await expectDateWithin(row, startDate, endDate);
  });
  expect(rows).toBeGreaterThan(0);
});

test('Transaction Search - shows Card Scheme when Advanced Search is opened', async ({ page }) => {
  await openAdvancedSearch(page);
  await expect(cardSchemeFilter(page)).toBeVisible();
});

test('Transaction Search - opens Card Scheme dropdown and captures screenshot', async ({ page }, testInfo) => {
  await openAdvancedSearch(page);

  expect(await dropdownOptions(cardSchemeFilter(page))).toEqual(expect.arrayContaining(['MASTERCARD', 'VISA']));

  await takeDropdownScreenshot(page, testInfo, cardSchemeFilter(page));
});

test('Transaction Search - shows the default Card Scheme selection', async ({ page }) => {
  await openAdvancedSearch(page);
  await expect(cardSchemeFilter(page).locator('option:checked')).toHaveText(/^select$/i);
});

test('Transaction Search - submits the selected Card Scheme when View is clicked', async ({ page }) => {
  await searchByTransactionFilters(page, {
    startDate: dateAtOffset(-30),
    endDate: dateAtOffset(0, true),
    cardScheme: 'MASTERCARD',
  });

  await expect(cardSchemeFilter(page).locator('option:checked')).toHaveText('MASTERCARD');
  await expectResults(page);
});

test('Transaction Search - shows Mastercard transactions from the last 30 days', async ({ page }, testInfo) => {
  const startDate = dateAtOffset(-30);
  const endDate = dateAtOffset(0, true);
  await searchByTransactionFilters(page, { startDate, endDate, cardScheme: 'MASTERCARD' });

  const { rows } = await checkEveryTransactionResultPage(page, testInfo, async (row) => {
    await expect(cell(row, column.cardScheme)).toHaveText(/^mastercard$/i);
    await expectDateWithin(row, startDate, endDate);
  });
  expect(rows).toBeGreaterThan(0);
});

test('Transaction Search - shows no results for Card Scheme Mastercard in a future date range', async ({ page }) => {
  await searchByTransactionFilters(page, {
    startDate: dateAtOffset(3650),
    endDate: dateAtOffset(3650, true),
    cardScheme: 'MASTERCARD',
  });
  await expectNoResults(page);
});

test('Transaction Search - shows Terminal ID in Advanced Search', async ({ page }) => {
  await openAdvancedSearch(page);
  await expect(terminalIdFilter(page)).toBeVisible();
});

test('Transaction Search - Terminal ID is blank by default', async ({ page }) => {
  await openAdvancedSearch(page);
  await expect(terminalIdFilter(page)).toHaveValue('');
});

test('Transaction Search - accepts a Terminal ID value', async ({ page }) => {
  await openAdvancedSearch(page);
  await terminalIdFilter(page).fill(validTerminalId);
  await expect(terminalIdFilter(page)).toHaveValue(validTerminalId);
});

test('Transaction Search - returns Terminal ID 24509139 transactions within a one-month date range', async ({ page }, testInfo) => {
  const startDate = dateAtOffset(-30);
  const endDate = dateAtOffset(0, true);
  await searchByTransactionFilters(page, { startDate, endDate, terminalId: validTerminalId });

  const { rows } = await checkEveryTransactionResultPage(page, testInfo, (row) => expectDateWithin(row, startDate, endDate));
  expect(rows).toBeGreaterThan(0);
});

test('Transaction Search - shows no results for an unknown Terminal ID', async ({ page }) => {
  await searchByTransactionFilters(page, {
    startDate: dateAtOffset(-30),
    endDate: dateAtOffset(0, true),
    terminalId: '0000000000',
  });
  await expectNoResults(page);
});

test('Transaction Search - blank Terminal ID does not change results', async ({ page }) => {
  await expectBlankFilterKeepsResults(page, () => terminalIdFilter(page).fill(''));
});

test('Transaction Search - shows a warning for a Terminal ID date range over three months', async ({ page }) => {
  await searchByTransactionFilters(page, {
    startDate: dateAtOffset(-700),
    endDate: dateAtOffset(0, true),
    terminalId: validTerminalId,
  });

  await expect(page.getByText(/The dates you have entered have a greater range than 3 months/i)).toBeVisible();
});

test('Transaction Search - shows Transaction ID in Advanced Search', async ({ page }) => {
  await openAdvancedSearch(page);
  await expect(transactionIdFilter(page)).toBeVisible();
});

test('Transaction Search - Transaction ID is blank by default', async ({ page }) => {
  await openAdvancedSearch(page);
  await expect(transactionIdFilter(page)).toHaveValue('');
});

test('Transaction Search - returns results for a valid Transaction ID', async ({ page }, testInfo) => {
  await searchByTransactionFilters(page, {
    startDate: dateAtOffset(-89),
    endDate: dateAtOffset(0, true),
    transactionId: validTransactionId,
  });

  const { rows } = await checkEveryTransactionResultPage(page, testInfo, async (row) => {
    await expect(row).toContainText(validTransactionId);
  });
  expect(rows).toBeGreaterThan(0);
});

test('Transaction Search - shows no results for an unknown Transaction ID', async ({ page }) => {
  await searchByTransactionFilters(page, {
    startDate: dateAtOffset(-30),
    endDate: dateAtOffset(0, true),
    transactionId: '0000000000',
  });
  await expectNoResults(page);
});

test('Transaction Search - blank Transaction ID does not restrict results', async ({ page }) => {
  await expectBlankFilterKeepsResults(page, () => transactionIdFilter(page).fill(''));
});

test('Transaction Search - combines Transaction ID with a date range', async ({ page }, testInfo) => {
  const startDate = dateAtOffset(-30);
  const endDate = dateAtOffset(0, true);
  await searchByTransactionFilters(page, { startDate, endDate, transactionId: validTransactionId });

  const { rows } = await checkEveryTransactionResultPage(page, testInfo, async (row) => {
    await expect(row).toContainText(validTransactionId);
    await expectDateWithin(row, startDate, endDate);
  });
  expect(rows).toBeGreaterThan(0);
});

test('Transaction Search - shows the Unique Transaction Number label', async ({ page }) => {
  await openAdvancedSearch(page);
  await expect(page.getByText('Unique Transaction Number', { exact: true })).toBeVisible();
  await expect(uniqueTransactionNumberFilter(page)).toHaveValue('');
});

test('Transaction Search - returns results for a valid Unique Transaction Number', async ({ page }) => {
  await searchByTransactionFilters(page, {
    startDate: dateAtOffset(-30),
    endDate: dateAtOffset(0, true),
    uniqueTransactionNumber: validUniqueTransactionNumber,
  });
  await expectResults(page);
});

test('Transaction Search - shows no results for an unknown Unique Transaction Number', async ({ page }) => {
  await searchByTransactionFilters(page, {
    startDate: dateAtOffset(-30),
    endDate: dateAtOffset(0, true),
    uniqueTransactionNumber: '0000000000',
  });
  await expectNoResults(page);
});

test('Transaction Search - blank Unique Transaction Number returns results', async ({ page }) => {
  await expectBlankFilterKeepsResults(page, () => uniqueTransactionNumberFilter(page).fill(''));
});

test('Transaction Search - combines Unique Transaction Number with a date range', async ({ page }, testInfo) => {
  const startDate = dateAtOffset(-30);
  const endDate = dateAtOffset(0, true);
  await searchByTransactionFilters(page, { startDate, endDate, uniqueTransactionNumber: validUniqueTransactionNumber });

  const { rows } = await checkEveryTransactionResultPage(page, testInfo, (row) => expectDateWithin(row, startDate, endDate));
  expect(rows).toBeGreaterThan(0);
});

test('Transaction Search - Acquirer defaults to Select', async ({ page }) => {
  await openAdvancedSearch(page);
  await expect(acquirerFilter(page).locator('option:checked')).toHaveText(/^select$/i);
});

test('Transaction Search - opens the Acquirer dropdown and captures screenshot', async ({ page }, testInfo) => {
  await openAdvancedSearch(page);

  expect(await dropdownOptions(acquirerFilter(page))).toEqual(
    expect.arrayContaining([validAcquirer, acquirerWithNoRecentResults]),
  );

  await takeDropdownScreenshot(page, testInfo, acquirerFilter(page));
});

test('Transaction Search - returns results for a valid Acquirer', async ({ page }) => {
  await searchByTransactionFilters(page, {
    startDate: dateAtOffset(-30),
    endDate: dateAtOffset(0, true),
    acquirer: validAcquirer,
  });
  await expectResults(page);
});

test('Transaction Search - shows no results for an Acquirer in a future date range', async ({ page }) => {
  await searchByTransactionFilters(page, {
    startDate: dateAtOffset(3650),
    endDate: dateAtOffset(3650, true),
    acquirer: validAcquirer,
  });
  await expectNoResults(page);
});

test('Transaction Search - Select Acquirer does not restrict results', async ({ page }) => {
  await expectBlankFilterKeepsResults(page, () => acquirerFilter(page).selectOption({ label: 'Select' }));
});

test('Transaction Search - shows no results for an Acquirer and date range', async ({ page }) => {
  await searchByTransactionFilters(page, {
    startDate: dateAtOffset(-60),
    endDate: dateAtOffset(0, true),
    acquirer: acquirerWithNoRecentResults,
  });
  await expectNoResults(page);
});

test('Transaction Search - checks Acquirer results across pages', async ({ page }, testInfo) => {
  const startDate = dateAtOffset(-89);
  const endDate = dateAtOffset(0, true);
  await searchByTransactionFilters(page, { startDate, endDate, acquirer: validAcquirer });
  await expect(transactionPager(page)).toBeVisible();

  const { pages } = await checkEveryTransactionResultPage(page, testInfo, (row) => expectDateWithin(row, startDate, endDate));
  expect(pages).toBeGreaterThan(1);
});
