"""폰데코 로컬 점검: 콘솔 오류 수집 + 390x844 스크린샷"""
import asyncio, json, sys
from playwright.async_api import async_playwright

URL = "http://localhost:8899/index.html"
OUT = "/workspace/downloads/phone-deco"

async def main():
    errors, logs = [], []
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={"width": 390, "height": 844},
                                  device_scale_factor=3, is_mobile=True, has_touch=True,
                                  user_agent="Mozilla/5.0 (Linux; Android 13; SM-S918N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Mobile Safari/537.36")
        page = await ctx.new_page()
        page.on("console", lambda m: (logs.append(f"{m.type}: {m.text}"),
                                      errors.append(m.text) if m.type in ("error",) else None))
        page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
        await page.goto(URL, wait_until="networkidle")
        await page.wait_for_timeout(1500)

        # 1) 편집 화면
        await page.screenshot(path=f"{OUT}/01-edit.png")

        # 캐릭터 탭 + 엽기 카테고리
        await page.click('.tab[data-tab="char"]')
        await page.wait_for_timeout(300)
        await page.click('#charCats .cat[data-cat="weird"]')
        await page.wait_for_timeout(300)
        # 캐릭터 3종 추가
        await page.click('#charGrid button[data-name="gagman"]')
        await page.wait_for_timeout(200)
        await page.click('#charCats .cat[data-cat="all"]')
        await page.wait_for_timeout(200)
        for name in ["penguin", "ghost"]:
            await page.click(f'#charGrid button[data-name="{name}"]')
            await page.wait_for_timeout(200)
        await page.screenshot(path=f"{OUT}/02-pick.png")

        # 충전 중 + 잔량 34%
        await page.click('.tab[data-tab="widget"]')
        await page.wait_for_timeout(200)
        await page.evaluate("""() => {
            const r = document.querySelector('#levelRange');
            r.value = 34; r.dispatchEvent(new Event('input', {bubbles:true}));
            const t = document.querySelector('#chargingToggle');
            t.checked = true; t.dispatchEvent(new Event('change', {bubbles:true}));
        }""")
        await page.wait_for_timeout(600)

        # 문구
        await page.click('.tab[data-tab="text"]')
        await page.wait_for_timeout(200)
        await page.fill('#bubbleInput', '오늘도 충전 완료!')
        await page.wait_for_timeout(500)
        await page.screenshot(path=f"{OUT}/03-charging.png")

        # 저장(PNG) 동작 확인
        async with page.expect_download(timeout=15000) as dl_info:
            await page.click('#btnSave')
        dl = await dl_info.value
        await dl.save_as(f"{OUT}/lockscreen-export.png")
        print("download:", dl.suggested_filename)

        # 스탠바이 모드
        await page.click('#btnStandby')
        await page.wait_for_timeout(1200)
        await page.screenshot(path=f"{OUT}/04-standby.png")
        await page.keyboard.press("Escape")
        await page.wait_for_timeout(600)

        # 리로드 후 자동 저장 확인
        saved = await page.evaluate("() => JSON.parse(localStorage.getItem('phone-deco-v1'))")
        print("saved items:", len(saved["items"]), "theme:", saved["theme"], "text:", saved["bubble"]["text"])
        await page.reload(wait_until="networkidle")
        await page.wait_for_timeout(1200)
        after = await page.evaluate("() => JSON.parse(localStorage.getItem('phone-deco-v1'))")
        print("after reload items:", len(after["items"]))
        await page.screenshot(path=f"{OUT}/05-reload.png")

        # 캔버스 픽셀 검사 (배경이 실제로 그려졌는지)
        px = await page.evaluate("""() => {
            const c = document.getElementById('stage');
            const g = c.getContext('2d');
            const d = g.getImageData(5, 5, 1, 1).data;
            return [d[0], d[1], d[2], d[3]];
        }""")
        print("top-left pixel:", px)

        # 콘솔 로그
        print("console:", json.dumps(logs[:20], ensure_ascii=False))
        print("errors:", json.dumps(errors, ensure_ascii=False))
        await b.close()

asyncio.run(main())
