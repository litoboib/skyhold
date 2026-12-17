// The crash screen: an unexpected error shows a message with a report, not a frozen screen.
const { withPage, newGame, ok } = require('./lib');

module.exports = {
  'an unexpected error shows the crash screen with a report': () =>
    withPage({ allowErrors: true }, async page => {
      await newGame(page);
      ok(!(await page.locator('.crash').count()), 'no crash screen in a normal game');
      await page.evaluate(() =>
        setTimeout(() => {
          throw new Error('test explosion');
        }),
      );
      await page.waitForSelector('.crash');
      const report = await page.inputValue('#crtxt');
      ok(/test explosion/.test(report) && /Save version: \d+/.test(report), 'report: ' + report);
      // A second error adds to the report, without a second screen.
      await page.evaluate(() => {
        Promise.reject(new Error('second one'));
      });
      await page.waitForTimeout(100);
      ok((await page.locator('.crash').count()) === 1, 'one crash screen');
      await page.click('#crkeep');
      ok(!(await page.locator('.crash').count()), 'keep playing closes it');
    }),
  'a picture that fails to load is not a crash': () =>
    withPage({ allowErrors: true }, async page => {
      await page.evaluate(() => {
        const i = new Image();
        i.src = 'no-such-picture.png';
        document.body.appendChild(i);
      });
      await page.waitForTimeout(300);
      ok(!(await page.locator('.crash').count()), 'no crash screen');
    }),
};
