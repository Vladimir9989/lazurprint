const fs=require('fs'),QR=require('qrcode'),{chromium}=require('playwright-core'),{pathToFileURL}=require('url');
const URL='https://lazurprint.ru/articles111.html?utm_source=tele7&utm_medium=print&utm_campaign=calendars';
const NAVY='#081f5c',BLUE='#2f63e8',CY='#6de2eb',BEIGE='#f6f1ea',PAGE='#edf2fc';
const css=(bg)=>`
@font-face{font-family:R;src:url(VAG-Rounded-Next-Regular.ttf);font-weight:400}
@font-face{font-family:R;src:url(vag_rounded_boldcyrusbyme.ttf);font-weight:700}
@page{size:200mm 250mm;margin:0}
*{margin:0;padding:0;box-sizing:border-box}
html{background:${bg};width:200mm;height:250mm}
body{width:200mm;height:250mm;background:${bg};font-family:R,sans-serif;position:relative;overflow:hidden;color:#fff}
.a{position:absolute}
.ph{position:absolute;overflow:hidden;background:#ccc}
.ph img{width:100%;height:100%;object-fit:cover;display:block}
.qr{position:absolute;background:#fff;padding:1.6mm;border-radius:2mm}
.qr svg{width:100%;height:100%;display:block}
.b{font-weight:700}
.nw{white-space:nowrap}
`;
const chk=`<svg width="4.2mm" height="4.2mm" viewBox="0 0 10 10"><circle cx="5" cy="5" r="5" fill="${CY}"/><path d="M2.6 5.2l1.6 1.7 3.2-3.6" fill="none" stroke="${NAVY}" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const L={};
// ---------- P1: обзор видов ----------
const cards=[['01','Квартальные настенные','calendars-4','от 297×630 до 340×690 мм<br>евроспираль, фигурная шапка'],
['02','Настольные «домики»','calendars-12','около 200×140 мм<br>полноцвет CMYK, 12+ листов'],
['03','Премиум-планеры','calendars-17','52 недели, блок со стикерами<br>жёсткий футляр']];
L.P1=(q)=>`
<div class="a" style="left:10mm;top:10mm;width:44mm"><img src="logo_Lazur_01.png" style="width:100%;display:block"></div>
<div class="a b nw" style="right:10mm;top:12mm;background:${NAVY};color:#fff;font-size:3.6mm;padding:2.2mm 4.2mm;border-radius:6mm;display:flex;align-items:center;gap:2mm"><span style="width:2.2mm;height:2.2mm;border-radius:50%;background:${CY};display:inline-block"></span>К Новому году</div>
<div class="a b" style="left:10mm;top:30mm;width:182mm;font-size:12.6mm;line-height:1.06;color:${NAVY};letter-spacing:-.2mm">Календарь — реклама,<br>которая стоит на столе<br><span style="color:${BLUE}">у клиента весь год</span></div>
<div class="ph" style="left:10mm;top:73mm;width:180mm;height:76mm;border-radius:6mm"><img src="img2/articles48-img-1.jpg" style="object-position:50% 55%"></div>
<div class="a b" style="right:16mm;top:134mm;background:#fff;color:${NAVY};font-size:3.7mm;line-height:1.25;padding:2.6mm 4.4mm;border-radius:4mm;border:.5mm solid ${PAGE}">Ваш логотип, ваш фирменный стиль, ваша реклама</div>
${cards.map((c,i)=>{const x=10+i*62;return `
<div class="a" style="left:${x}mm;top:154mm;width:56mm;height:52mm;background:#fff;border-radius:4mm;overflow:hidden">
 <div class="ph" style="left:0;top:0;width:56mm;height:29mm;border-radius:0"><img src="img2/${c[2]}.jpg"></div>
 <div class="a b" style="left:3mm;top:3mm;width:8mm;height:8mm;border-radius:2mm;background:${BLUE};color:#fff;font-size:3.7mm;display:flex;align-items:center;justify-content:center">${c[0]}</div>
 <div class="a b" style="left:3.5mm;top:31.6mm;width:50mm;font-size:3.9mm;line-height:1.15;color:${NAVY}">${c[1]}</div>
 <div class="a" style="left:3.5mm;top:38.8mm;width:50mm;font-size:3.1mm;line-height:1.35;color:#5a6178">${c[3]}</div></div>`}).join('')}
<div class="a" style="left:0;top:211mm;width:200mm;height:39mm;background:${NAVY}"></div>
<div class="a" style="left:10mm;top:215mm;display:flex;gap:9mm">
 ${[['25+','лет печатаем'],['5','видов календарей'],['365','дней рекламы']].map(s=>`<div><div class="b" style="font-size:8.6mm;line-height:1;color:${CY}">${s[0]}</div><div style="font-size:3.2mm;color:#c9d6f5;margin-top:.8mm">${s[1]}</div></div>`).join('')}
</div>
<div class="a b nw" style="left:10mm;top:231.5mm;font-size:5.2mm;line-height:1">+7 343 227-23-23 &nbsp;&nbsp; 8-800-707-95-40</div>
<div class="a nw" style="left:102mm;top:230.6mm;font-size:3.9mm;line-height:1.3;color:#c9d6f5">lazurprint.ru<br>info@lazurprint.ru</div>
<div class="qr" style="left:166mm;top:214mm;width:24mm;height:24mm">${q}</div>
`;
// ---------- P2: квартальные, тёмный ----------
const rows=[['Тип','Трио (3 блока) / моно'],['Формат','от 297×630 до 340×690 мм'],['Печать','Офсет / цифра, CMYK 4+0'],['Крепление','Евроспираль + ригель с бегунком'],['Шапка','Ламинация, фигурная вырубка'],['Персонализация','Логотип, фирстиль, реклама']];
const who=['Корпоративный подарок партнёрам и клиентам','Офисы, переговорные, проходные — реклама на виду весь год','Когда нужен заметный фирменный носитель большого формата'];
L.P2=(q)=>`
<div class="a" style="inset:0;background:${NAVY}"></div>
<div class="ph" style="left:0;top:0;width:200mm;height:122mm"><img src="img2/calendars-21.jpg" style="object-position:50% 38%"></div>
<div class="a" style="left:10mm;top:10mm;background:#fff;padding:2.6mm 3.6mm;border-radius:2.4mm"><img src="logo_Lazur_01.png" style="height:9.6mm;display:block"></div>
<div class="a" style="left:0;top:104mm;width:200mm;height:30mm;background:${NAVY};border-radius:9mm 9mm 0 0"></div>
<div class="a b" style="left:10mm;top:113mm;width:182mm;font-size:12.4mm;line-height:1.06;letter-spacing:-.2mm">Ваш логотип — на стене<br><span style="color:${CY}">у клиента весь год</span></div>
<div class="a" style="left:10mm;top:142mm;width:182mm;font-size:4.4mm;line-height:1.3;color:#c9d6f5">Классика делового подарка: квартальные настенные календари к Новому году.</div>
<div class="a" style="left:10mm;top:152mm;width:88mm;height:60mm;background:${BEIGE};border-radius:4mm"></div>
<div class="a b" style="left:15mm;top:156.4mm;font-size:4mm;color:${NAVY};display:flex;align-items:center;gap:2mm"><span style="width:1.2mm;height:4.4mm;background:${BLUE};border-radius:1mm;display:inline-block"></span>Технические характеристики</div>
${rows.map((r,i)=>`<div class="a" style="left:15mm;top:${165+i*7.4}mm;width:78mm;font-size:3.1mm;display:flex;justify-content:space-between;border-bottom:.2mm dotted #c7bfb2;padding-bottom:1.3mm"><span style="color:#8a8579">${r[0]}</span><span class="b" style="color:${NAVY}">${r[1]}</span></div>`).join('')}
<div class="a" style="left:102mm;top:152mm;width:88mm;height:60mm;background:#16358f;border-radius:4mm"></div>
<div class="a b" style="left:107mm;top:156.4mm;font-size:4mm">Кому подходит</div>
${who.map((w,i)=>`<div class="a" style="left:107mm;top:${166+i*14}mm;width:78mm;font-size:3.5mm;line-height:1.3;display:flex;gap:2.4mm;align-items:flex-start"><span style="flex:none;margin-top:.2mm">${chk}</span><span>${w}</span></div>`).join('')}
<div class="a b nw" style="left:10mm;top:222mm;font-size:6.6mm;line-height:1.2">+7 343 227-23-23<br>8-800-707-95-40</div>
<div class="a nw" style="left:84mm;top:222.8mm;font-size:4.2mm;line-height:1.5;color:#c9d6f5">lazurprint.ru<br>info@lazurprint.ru</div>
<div class="qr" style="left:166mm;top:217mm;width:24mm;height:24mm">${q}</div>
`;
const BG={P1:PAGE,P2:NAVY};
(async()=>{
 const q=await QR.toString(URL,{type:'svg',margin:0,color:{dark:NAVY,light:'#ffffff'},errorCorrectionLevel:'M'});
 const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 for(const k of Object.keys(L)){
  fs.writeFileSync(`maket-${k}.html`,`<!doctype html><meta charset=utf-8><style>${css(BG[k])}</style>${L[k](q)}`);
  const u=pathToFileURL(process.cwd()+`/maket-${k}.html`).href;
  const p=await b.newPage({viewport:{width:756,height:945}});await p.goto(u);await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(500);
  await p.pdf({path:`maket-${k}.pdf`,width:'200mm',height:'250mm',printBackground:true,preferCSSPageSize:true});
  const p2=await b.newPage({viewport:{width:756,height:945},deviceScaleFactor:1.5});await p2.goto(u);await p2.waitForTimeout(500);await p2.screenshot({path:`prev-${k}.png`});
 }
 await b.close();
})();
