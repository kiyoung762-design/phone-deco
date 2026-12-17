"""라이브 사이트 점검 + 최종 스크린샷 (390x844)"""
import asyncio, json, sys
from playwright.async_api import async_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "https://kiyoung762-design.github.io/phone-deco/"
OUT = "/workspace/downloads/phone-deco"

async def main():
    errors = []
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=3,
                                  is_mobile=True, has_touch=True)
        page = await ctx.new_page()
        page.on("console", lambda m: errors.append(f"{m.type}: {m.text}") if m.type == "error" else None)
        page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
        await page.goto(URL, wait_until="networkidle")
        await page.wait_for_timeout(1500)
        print("title:", await page.title())

        # 캐릭터 추가: 시바견 + 유령
        await page.click('.tab[data-tab="char"]')
        for cat, name in [("cute", "shiba"), ("dark", "ghost")]:
            await page.click(f'#charCats .cat[data-cat="{cat}"]')
            await page.wait_for_timeout(150)
            await page.click(f'#charGrid button[data-name="{name}"]')
            await page.wait_for_timeout(250)

        # 배치를 보기 좋게 정리 (저장된 상태 갱신)
        await page.evaluate("""() => {
            const s = JSON.parse(localStorage.getItem('phone-deco-v1'));
            const byName = {}; s.items.forEach(i => byName[i.name] = i);
            const place = { bunny: [0.18,0.70,0.21], kitty: [0.40,0.79,0.25], chick: [0.62,0.71,0.22],
                            shiba: [0.85,0.79,0.21], ghost: [0.5,0.60,0.15] };
            s.items.forEach(i => { const p = place[i.name]; if (p) { i.x=p[0]; i.y=p[1]; i.size=p[2]; } });
            s.bubble = { text: '오늘도 충전 완료!', style: 'bubble', size: 55, x: 0.5, y: 0.46 };
            s.theme = 'pastel'; s.manual = true; s.test = { level: 76, charging: false };
            s.clock.style = 'cute'; s.battery.style = 'ring';
            localStorage.setItem('phone-deco-v1', JSON.stringify(s));
        }""")
        await page.reload(wait_until="networkidle")
        await page.wait_for_timeout(1500)
        await page.click('.tab[data-tab="char"]')
        await page.wait_for_timeout(6000)  # 힌트가 사라지길 기다린다
        await page.screenshot(path=f"{OUT}/final-01-edit.png")

        # 충전 중 → 스탠바이
        await page.click('.tab[data-tab="widget"]')
        await page.evaluate("""() => {
            const t = document.querySelector('#chargingToggle'); t.checked = true;
            t.dispatchEvent(new Event('change', {bubbles:true}));
        }""")
        await page.wait_for_timeout(600)
        await page.click('#btnStandby')
        await page.wait_for_timeout(2000)
        await page.screenshot(path=f"{OUT}/final-02-standby.png")
        await page.evaluate("() => document.querySelector('#toast').classList.remove('show')")
        await page.wait_for_timeout(800)
        await page.screenshot(path=f"{OUT}/final-02b-standby.png")

        # 나가기 → PNG 저장
        await page.mouse.click(195, 400)
        await page.wait_for_timeout(500)
        await page.click('#btnExitStandby')
        await page.wait_for_timeout(900)
        async with page.expect_download(timeout=20000) as dl_info:
            await page.click('#btnSave')
        dl = await dl_info.value
        await dl.save_as(f"{OUT}/final-03-lockscreen.png")
        print("saved:", dl.suggested_filename)

        # localStorage 유지 확인
        s = await page.evaluate("() => JSON.parse(localStorage.getItem('phone-deco-v1'))")
        print("items:", len(s["items"]), "bubble:", s["bubble"]["text"], "charging:", s["test"]["charging"])

        # 콘솔 오류
        print("errors:", json.dumps(errors, ensure_ascii=False))

        # 서비스 워커 등록 여부
        sw = await page.evaluate("async () => { const r = await navigator.serviceWorker.getRegistration(); return !!r; }")
        print("service worker:", sw)
        await b.close()

asyncio.run(main())
