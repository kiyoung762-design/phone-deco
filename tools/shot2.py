"""폰데코 기능 점검 2: 테마·위젯 스타일·사진 배경·드래그"""
import asyncio, json
from playwright.async_api import async_playwright

URL = "http://localhost:8899/index.html"
OUT = "/workspace/downloads/phone-deco"
PHOTO = "/workspace/tmpwork/test-photo.jpg"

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
        await page.wait_for_timeout(800)

        async def theme(name):
            await page.click('.tab[data-tab="bg"]')
            await page.click(f'#themeChips .chip[data-theme="{name}"]')
            await page.wait_for_timeout(500)

        async def add(names, cat="all"):
            await page.click('.tab[data-tab="char"]')
            await page.click(f'#charCats .cat[data-cat="{cat}"]')
            await page.wait_for_timeout(200)
            for n in names:
                await page.click(f'#charGrid button[data-name="{n}"]')
                await page.wait_for_timeout(180)

        async def battery(style=None, level=None, charging=None):
            await page.click('.tab[data-tab="widget"]')
            await page.wait_for_timeout(150)
            if style:
                await page.click(f'#batteryChips .chip[data-id="{style}"]')
            if level is not None or charging is not None:
                await page.evaluate("""([lvl, ch]) => {
                    if (lvl !== null) { const r = document.querySelector('#levelRange'); r.value = lvl; r.dispatchEvent(new Event('input',{bubbles:true})); }
                    if (ch !== null) { const t = document.querySelector('#chargingToggle'); t.checked = ch; t.dispatchEvent(new Event('change',{bubbles:true})); }
                }""", [level, charging])
            await page.wait_for_timeout(400)

        async def clock(style):
            await page.click('.tab[data-tab="widget"]')
            await page.click(f'#clockChips .chip[data-id="{style}"]')
            await page.wait_for_timeout(300)

        # 밤하늘 + 무서운 친구들
        await theme("night")
        await add(["ghost", "pumpkin", "bat"], "dark")
        await clock("clean")
        await battery("ring", 62, False)
        await page.screenshot(path=f"{OUT}/06-night.png")

        # 다크네온 + 네온 숫자
        await theme("neon")
        await add(["reaper"], "dark")
        await clock("neon")
        await battery("digital", 23, True)
        await page.screenshot(path=f"{OUT}/07-neon.png")

        # 내 사진 배경 + 알약 바
        await theme("photo")
        await page.set_input_files('#photoInput', PHOTO)
        await page.wait_for_timeout(900)
        await battery("pill", 88, False)
        await page.screenshot(path=f"{OUT}/08-photo.png")

        # 드래그 테스트
        before = await page.evaluate("() => JSON.parse(localStorage.getItem('phone-deco-v1')).items[0]")
        pos = await page.evaluate("""() => {
            const s = JSON.parse(localStorage.getItem('phone-deco-v1')).items[0];
            const c = document.getElementById('stage').getBoundingClientRect();
            return [c.left + s.x*c.width, c.top + s.y*c.height];
        }""")
        await page.mouse.move(pos[0], pos[1])
        await page.mouse.down()
        await page.mouse.move(pos[0] - 60, pos[1] - 70, steps=12)
        await page.mouse.up()
        await page.wait_for_timeout(400)
        after = await page.evaluate("() => JSON.parse(localStorage.getItem('phone-deco-v1')).items[0]")
        print("drag:", round(before["x"], 3), round(before["y"], 3), "->", round(after["x"], 3), round(after["y"], 3))

        # 툴바 동작 (선택 상태에서 반전·회전·크기)
        await page.click('#toolbar button[data-act="rotate"]')
        await page.click('#toolbar button[data-act="flip"]')
        await page.click('#toolbar button[data-act="bigger"]')
        await page.wait_for_timeout(300)
        it = await page.evaluate("() => JSON.parse(localStorage.getItem('phone-deco-v1')).items[0]")
        print("toolbar: rot", it["rot"], "flip", it["flip"], "size", round(it["size"], 3))
        await page.screenshot(path=f"{OUT}/09-photo-edit.png")

        # 리셋 (confirm 자동 수락)
        page.on("dialog", lambda d: asyncio.ensure_future(d.accept()))
        await page.click('.tab[data-tab="bg"]')
        await page.click('#btnReset')
        await page.wait_for_timeout(600)
        reset = await page.evaluate("() => JSON.parse(localStorage.getItem('phone-deco-v1'))")
        print("reset: theme", reset["theme"], "items", len(reset["items"]), "photo", bool(reset["photo"]))
        await page.screenshot(path=f"{OUT}/10-reset.png")

        print("errors:", json.dumps(errors, ensure_ascii=False))
        await b.close()

asyncio.run(main())
