"""Exercise the same title-bar and active-thread anchors in a disposable Chrome page."""
import unittest

from playwright.sync_api import expect, sync_playwright
from monitor import WIDGET as CODE


CONTROL = "window[Symbol.for('local.codex.titlebar.metrics.v1')]"
A = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
B = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'
STATS_A = {'speed': 54.4, 'ttft_ms': 4200, 'context_percent': 17, 'speed_history': [42, 54.4], 'detail': {
    'avg_speed': 51.9, 'speed_samples': 2,
    'context': {'input': 17000, 'cached': 12000, 'window': 100000},
    'latest': {'input': 17000, 'cached': 12000, 'output': 320, 'reasoning': 30},
    'totals': {'input': 75000, 'cached': 50000, 'output': 640, 'reasoning': 80},
    'rate_limits': {'observed_at': 1800000000, 'windows': [{'minutes': 300, 'used_percent': 12.5, 'resets_at': 1800005000}]},
    'turn_count': 4, 'step_count': 12,
    'turns': [{'status': 'completed', 'duration_ms': 8300, 'ttft_ms': 4200}],
    'steps': [{'kind': 'CommandExecution', 'duration_ms': 1100, 'tokens': 25}],
}}
STATS_B = {'speed': 93.2, 'ttft_ms': 1510, 'context_percent': 61, 'speed_history': [70, 93.2]}
FIXTURE = f'''<!doctype html><meta charset="utf-8">
<style>
html {{ color-scheme: dark; background: #1c1c20; color: #eee; font: 14px system-ui }}
[data-app-shell-main-titlebar] {{ display: flex; align-items:center; padding-inline: 10px; height: 42px; overflow-x: clip }}
.ms-auto {{ margin-inline-start: auto; display: flex; gap: 8px; align-items: center }}
</style>
<header data-app-shell-main-titlebar><span>工作区</span><div class="ms-auto"><button>打开编辑器</button></div></header>
<nav><div data-app-action-sidebar-thread-id="local:{A}" data-app-action-sidebar-thread-active="true">A</div>
<div data-app-action-sidebar-thread-id="local:{B}" data-app-action-sidebar-thread-active="false">B</div></nav>
<main data-above-composer-conversation-id="local:{A}"><input></main>'''


class WidgetTest(unittest.TestCase):
    def test_docking_hover_and_race_safe_chat_switch(self):
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(channel='chrome', headless=True)
            page = browser.new_page(viewport={'width': 830, 'height': 440}, locale='zh-CN')
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.set_content(FIXTURE)
            before = page.evaluate(CODE)
            self.assertTrue(before['mounted'])
            self.assertEqual(before['thread'], A)
            self.assertEqual(before['version'], 25)
            host = page.locator('header > .ms-auto > [data-codex-titlebar-metrics]')
            expect(host).to_be_visible()
            speed_button = host.locator('button[data-metric="speed"]')
            context_button = host.locator('button[data-metric="context"]')
            ttft_button = host.locator('button[data-metric="ttft"]')
            speed = speed_button.locator('[data-value="speed"]')
            context = context_button.locator('[data-value="context"]')
            push = f'args => {CONTROL}.update(...args)'
            self.assertEqual(page.evaluate(push, [A, before['revision'], STATS_A]), {
                'insideTitlebar': True, 'thread': A, 'version': 25,
                'metrics': {'speed': '≈54.4 t/s', 'ttft': '4.2 s', 'context': '17%'},
                'detail': {'context': True, 'tokenUsage': True, 'quotaWindows': 1, 'turns': 4, 'steps': 12},
            })
            expect(speed).to_have_text('≈54.4 t/s')
            expect(context).to_have_text('17%')
            speed_button.hover()
            speed_card = host.get_by_role('region', name='生成速度')
            expect(speed_card).to_be_visible()
            expect(speed_card.locator('canvas')).to_be_visible()
            self.assertTrue(speed_card.locator('canvas').evaluate(
                '(el) => el.getContext("2d").getImageData(0,0,el.width,el.height).data.some((v,i) => i % 4 === 3 && v > 0)'))
            ttft_button.hover()
            expect(host.get_by_role('region', name='首 token 延迟')).to_contain_text('4.2 s')
            page.keyboard.press('Escape')
            expect(host.locator('aside')).not_to_be_visible()
            context_button.hover()
            expect(host.get_by_role('region', name='上下文占用')).to_contain_text('剩余 83%')
            page.keyboard.press('Escape')

            page.evaluate('''() => {
              const rows = document.querySelectorAll('nav div');
              rows[0].dataset.appActionSidebarThreadActive = 'false';
              rows[1].dataset.appActionSidebarThreadActive = 'true';
            }''')
            expect(speed).to_have_text('—')
            self.assertIsNone(page.evaluate(f'{CONTROL}.status().thread'))
            page.evaluate('(value) => document.querySelector("main").setAttribute("data-above-composer-conversation-id", value)', f'local:{B}')
            active = page.evaluate(f'{CONTROL}.status()')
            self.assertEqual(active['thread'], B)
            self.assertIsNone(page.evaluate(push, [A, before['revision'], STATS_A]))
            expect(speed).to_have_text('—')
            self.assertEqual(page.evaluate(push, [B, active['revision'], STATS_B]), {
                'insideTitlebar': True, 'thread': B, 'version': 25,
                'metrics': {'speed': '≈93.2 t/s', 'ttft': '1.5 s', 'context': '61%'},
                'detail': {'context': False, 'tokenUsage': False, 'quotaWindows': 0, 'turns': 0, 'steps': 0},
            })
            expect(speed).to_have_text('≈93.2 t/s')
            expect(context).to_have_text('61%')

            page.evaluate('''() => {
              document.querySelector('nav div:last-child').dataset.appActionSidebarThreadActive = 'false';
              document.querySelector('main').removeAttribute('data-above-composer-conversation-id');
            }''')
            expect(context).to_have_text('—')
            page.set_viewport_size({'width': 420, 'height': 440})
            expect(host).to_have_attribute('data-narrow', 'compact')
            expect(host).to_be_visible()
            page.set_viewport_size({'width': 270, 'height': 440})
            expect(host).not_to_be_visible()
            page.evaluate(f'{CONTROL}.dispose()')
            expect(host).to_have_count(0)
            self.assertEqual(errors, [])
            browser.close()

    def test_detail_panel_shows_only_selected_chat_data(self):
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(channel='chrome', headless=True)
            page = browser.new_page(viewport={'width': 830, 'height': 520}, locale='zh-CN')
            page.set_content(FIXTURE)
            state = page.evaluate(CODE)
            page.evaluate(f'args => {CONTROL}.update(...args)', [A, state['revision'], STATS_A])
            trigger = page.get_by_role('button', name='会话详情')
            trigger.click()
            panel = page.get_by_role('dialog', name='当前聊天')
            expect(panel).to_be_visible()
            expect(panel).to_contain_text('17.0k / 100.0k · 17.0%')
            expect(panel).to_contain_text('缓存输入 12,000')
            expect(panel).to_contain_text('5 小时 · 已用 12.5%')
            expect(panel).to_contain_text('≈51.9 t/s')
            page.keyboard.press('ArrowRight')
            expect(panel.get_by_role('tabpanel', name='用量')).to_contain_text('75,000')
            panel.get_by_role('tab', name='步骤').click()
            expect(panel.get_by_role('tabpanel', name='步骤')).to_contain_text('执行命令')
            expect(panel.get_by_role('tabpanel', name='步骤')).to_contain_text('8.3 s')

            page.evaluate('''(id) => {
              const rows = document.querySelectorAll('nav div');
              rows[0].dataset.appActionSidebarThreadActive = 'false';
              rows[1].dataset.appActionSidebarThreadActive = 'true';
              document.querySelector('main').setAttribute('data-above-composer-conversation-id', id);
            }''', f'local:{B}')
            expect(panel.get_by_role('tabpanel', name='步骤')).to_contain_text('暂无步骤记录')
            expect(panel.get_by_role('tabpanel', name='步骤')).not_to_contain_text('执行命令')
            page.keyboard.press('Escape')
            expect(panel).not_to_be_visible()
            expect(trigger).to_be_focused()
            browser.close()

    def test_each_titlebar_metric_opens_full_details(self):
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(channel='chrome', headless=True)
            page = browser.new_page(viewport={'width': 830, 'height': 520}, locale='zh-CN')
            page.set_content(FIXTURE)
            state = page.evaluate(CODE)
            page.evaluate(f'args => {CONTROL}.update(...args)', [A, state['revision'], STATS_A])
            panel = page.get_by_role('dialog', name='当前聊天')
            for idx, metric in enumerate(('speed', 'ttft', 'context')):
                with self.subTest(metric=metric):
                    button = page.locator(f'button[data-metric="{metric}"]')
                    button.hover()
                    expect(page.locator('aside')).to_be_visible()
                    button.click()
                    expected_tab = '概览' if idx == 0 else '用量'
                    expect(panel.get_by_role('tabpanel', name=expected_tab)).to_be_visible()
                    expect(page.locator('aside')).not_to_be_visible()
                    expect(button).to_have_attribute('aria-expanded', 'true')
                    panel.get_by_role('tab', name='用量').click()
                    page.keyboard.press('Escape')
                    expect(panel).not_to_be_visible()
                    expect(button).to_have_attribute('aria-expanded', 'false')
                    expect(button).to_be_focused()
            page.keyboard.press('Enter')
            expect(panel.get_by_role('tabpanel', name='用量')).to_be_visible()
            browser.close()

    def test_english_ui_for_non_chinese_locales(self):
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(channel='chrome', headless=True)
            for locale in ('en-US', 'ja-JP'):
                with self.subTest(locale=locale):
                    page = browser.new_page(viewport={'width': 830, 'height': 520}, locale=locale)
                    page.set_content(FIXTURE)
                    state = page.evaluate(CODE)
                    page.evaluate(f'args => {CONTROL}.update(...args)', [A, state['revision'], STATS_A])
                    page.locator('button[data-metric="context"]').hover()
                    expect(page.get_by_role('region', name='Context')).to_contain_text('83% context remaining')
                    page.keyboard.press('Escape')
                    page.get_by_role('button', name='Session details').click()
                    panel = page.get_by_role('dialog', name='Current Chat')
                    expect(panel).to_be_visible()
                    expect(panel).to_contain_text('Cached input 12,000')
                    expect(panel).to_contain_text('5h · 12.5% used')
                    panel.get_by_role('tab', name='Usage').click()
                    expect(panel.get_by_role('tabpanel', name='Usage')).to_contain_text('Input')
                    panel.get_by_role('tab', name='Steps').click()
                    expect(panel.get_by_role('tabpanel', name='Steps')).to_contain_text('Command')
                    page.close()
            browser.close()


if __name__ == '__main__':
    unittest.main()
