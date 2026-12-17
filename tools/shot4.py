"""라이브 최종 스크린샷: 편집 / 스탠바이 / 저장 결과 / 테마·캐릭터 예시"""
import asyncio, json, sys
from playwright.async_api import async_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "https://kiyoung762-design.github.io/phone-deco/"
OUT = "/workspace/downloads/phone-deco"

BASE = {
    "bunny": [0.18, 0.70, 0.21], "kitty": [0.40, 0.79, 0.25], "chick": [0.62, 0.71, 0.22],
    "shiba": [0.85, 0.79, 0.21], "ghost": [0.5, 0.60, 0.15],
}

async def set_state(page, items, theme, clock, battery, level, charging, text):
    await page.evaluate("""([items, theme, clock, battery, level, charging, text]) => {
        const raw = localStorage.getItem('phone-deco-v1');
        const s = raw ? JSON.parse(raw) : {theme:'pastel', photo:null, clock:{style:'cute'}, battery:{style:'ring'},
            bubble:{text:'',style:'bubble',size:55,x:0.5,y:0.5}, manual:false, test:{level:78,charging:false}, items:[]};
        s.items = items.map((it, i) => ({id:'x'+i, name:it[0], x:it[1], y:it[2], size:it[3], rot:it[4]||0, flip:1, z:i+1}));
        s.theme = theme; s.clock = {style: clock}; s.battery = {style: battery};
        s.manual = true; s.test = {level, charging};
        s.bubble = {text, style: text ? 'bubble' : 'off', size: 55, x: 0.5, y: 0.46};
        localStorage.setItem('phone-deco-v1', JSON.stringify(s));
    }""", [items, theme, clock, battery, level, charging, text])
    await page.reload(wait_until="networkidle")
    await page.wait_for_timeout(6200)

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

        # ── 1) 기본 편집 화면
        first = [["bunny", 0.18, 0.70, 0.21], ["kitty", 0.40, 0.79, 0.25], ["chick", 0.62, 0.71, 0.22],
                 ["shiba", 0.85, 0.79, 0.21], ["ghost", 0.5, 0.60, 0.15]]
        await set_state(page, first, "pastel", "cute", "ring", 76, False, "오늘도 충전 완료!")
        await page.click('.tab[data-tab="char"]')
        await page.wait_for_timeout(400)
        await page.screenshot(path=f"{OUT}/final-01-edit.png")
        print("01 ok")

        # ── 2) 스탠바이 모드
        await page.click('.tab[data-tab="widget"]')
        await page.evaluate("""() => {
            const t = document.querySelector('#chargingToggle'); t.checked = true;
            t.dispatchEvent(new Event('change', {bubbles:true}));
        }""")
        await page.wait_for_timeout(700)
        await page.click('#btnStandby')
        await page.wait_for_timeout(2200)
        await page.evaluate("() => document.querySelector('#toast').classList.remove('show')")
        await page.wait_for_timeout(900)
        await page.screenshot(path=f"{OUT}/final-02-standby.png")
        print("02 ok")

        # ── 3) 나가기 + 잠금화면 PNG 저장
        await page.mouse.click(195, 400)
        await page.wait_for_timeout(400)
        await page.click('#btnExitStandby')
        await page.wait_for_timeout(900)
        async with page.expect_download(timeout=20000) as dl_info:
            await page.click('#btnSave')
        dl = await dl_info.value
        await dl.save_as(f"{OUT}/final-03-lockscreen.png")
        print("03 ok:", dl.suggested_filename)

        # ── 4) 밤하늘 + 무서운 캐릭터
        night = [["reaper", 0.2, 0.74, 0.22], ["ghost", 0.42, 0.80, 0.24], ["bat", 0.63, 0.68, 0.18],
                 ["pumpkin", 0.84, 0.76, 0.21], ["witchcat", 0.5, 0.60, 0.16]]
        await set_state(page, night, "night", "clean", "ring", 41, False, "")
        await page.screenshot(path=f"{OUT}/final-04-night.png")
        print("04 ok")

        # ── 5) 엽기 캐릭터들
        weird = [["gagman", 0.2, 0.72, 0.26], ["banana", 0.45, 0.80, 0.24], ["duck", 0.68, 0.70, 0.19],
                 ["potato", 0.85, 0.82, 0.2], ["sweatcat", 0.5, 0.58, 0.15]]
        await set_state(page, weird, "cherry", "neon", "pill", 18, True, "킹받는 하루였다")
        await page.screenshot(path=f"{OUT}/final-05-comic.png")
        print("05 ok")

        # ── 6) 캐릭터 많이 놓았을 때 겹침 확인 (자동 배치)
        await page.evaluate("() => localStorage.removeItem('phone-deco-v1')")
        await page.reload(wait_until="networkidle")
        await page.wait_for_timeout(1200)
        await page.click('.tab[data-tab="char"]')
        for cat in ["cute", "dark", "weird"]:
            await page.click(f'#charCats .cat[data-cat="{cat}"]')
            await page.wait_for_timeout(150)
            names = await page.eval_on_selector_all('#charGrid button', "els => els.slice(0, 3).map(e => e.dataset.name)")
            for n in names:
                await page.click(f'#charGrid button[data-name="{n}"]')
                await page.wait_for_timeout(120)
        await page.wait_for_timeout(6500)
        await page.screenshot(path=f"{OUT}/final-06-many.png")
        s = await page.evaluate("() => JSON.parse(localStorage.getItem('phone-deco-v1')).items")
        print("06 ok, items:", len(s))

        print("errors:", json.dumps(errors, ensure_ascii=False))
        await b.close()

asyncio.run(main())
