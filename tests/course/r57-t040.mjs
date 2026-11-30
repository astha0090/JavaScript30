import assert from 'node:assert/strict';
import { saveEvidence, withBrowserTest } from './browser-harness.mjs';

await withBrowserTest(async ({ browser, openPage }) => {
  const widths = [320, 1280];
  const actual = [];

  for (const width of widths) {
    const page = await openPage(
      '/25 - Event Capture, Propagation, Bubbling and Once/index-START.html',
      { viewport: { width, height: 800 } },
    );
    const skipLink = page.getByRole('link', { name: 'Skip to event demo' });

    await page.keyboard.press('Tab');
    assert.equal(await skipLink.evaluate((element) => element === document.activeElement), true);

    const focusStyle = await skipLink.evaluate((element) => {
      const style = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      return {
        outlineStyle: style.outlineStyle,
        outlineWidth: style.outlineWidth,
        rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
      };
    });
    assert.equal(focusStyle.outlineStyle, 'solid');
    assert.equal(focusStyle.outlineWidth, '3px');
    assert.ok(focusStyle.rect.x >= 0 && focusStyle.rect.x + focusStyle.rect.width <= width);
    assert.ok(focusStyle.rect.y >= 0 && focusStyle.rect.y < 800);

    await page.keyboard.press('Enter');
    const target = page.locator('#event-demo');
    assert.equal(await target.evaluate((element) => element === document.activeElement), true);
    assert.match(page.url(), /#event-demo$/);

    const layout = await page.evaluate(() => ({
      backgrounds: ['.one', '.two', '.three'].map((selector) =>
        getComputedStyle(document.querySelector(selector)).backgroundColor),
      nesting: [
        document.querySelector('.two').parentElement.classList.contains('one'),
        document.querySelector('.three').parentElement.classList.contains('two'),
      ],
      tabindexValues: Array.from(document.querySelectorAll('[tabindex]'), (element) =>
        Number(element.getAttribute('tabindex'))),
    }));
    assert.deepEqual(layout.backgrounds, [
      'rgb(216, 191, 216)',
      'rgb(255, 228, 225)',
      'rgb(255, 127, 80)',
    ]);
    assert.deepEqual(layout.nesting, [true, true]);
    assert.ok(layout.tabindexValues.every((value) => value <= 0));
    assert.deepEqual(layout.tabindexValues, [-1]);

    actual.push({
      width,
      focusStyle,
      skipLinkActivated: page.url().endsWith('#event-demo'),
      targetFocused: await target.evaluate((element) => element === document.activeElement),
      layout,
    });
  }

  assert.deepEqual(actual.map(({ width }) => width), widths);
  assert.ok(actual.every((result) => result.skipLinkActivated && result.targetFocused));

  await saveEvidence('R57-T040', {
    baseline: {
      behavior: 'The starter page is a static nested-color demo with no links or keyboard-focusable controls.',
      source: '25 - Event Capture, Propagation, Bubbling and Once/index-START.html before this change',
    },
    inputs: {
      viewportWidths: widths,
      keyboard: ['Tab', 'Enter'],
    },
    expected: {
      tabFocusesVisibleSkipLink: true,
      enterMovesFocusToDemo: true,
      positiveTabindexCount: 0,
      nestedDemoColorsPreserved: true,
    },
    actual,
  }, browser.version());
});

console.log('R57-T040 passed: Tab and Enter operate the visible skip link at 320px and 1280px.');
