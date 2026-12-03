const fs=require('fs'),QR=require('qrcode'),{chromium}=require('playwright-core'),{pathToFileURL}=require('url');
const URL='https://lazurprint.ru/articles111.html?utm_source=tele7&utm_medium=print&utm_campaign=calendars';
const NAVY='#081f5c',BLUE='#2f63e8',CY='#6de2eb',BEIGE='#f6f1ea',PAGE='#f3f6fd',TINT='#e2eafc',MUTE='#5a6178',LINE='#dbe3f6';
const css=`
@font-face{font-family:R;src:url(VAG-Rounded-Next-Regular.ttf);font-weight:400}
@font-face{font-family:R;src:url(vag_rounded_boldcyrusbyme.ttf);font-weight:700}
@page{size:200mm 250mm;margin:0}
*{margin:0;padding:0;box-sizing:border-box}
html{background:${PAGE};width:200mm;height:250mm;overflow:hidden}
body{width:200mm;height:250mm;background:${PAGE};font-family:R,sans-serif;position:relative;overflow:hidden;color:${NAVY}}
.pg{position:relative;width:200mm;height:250mm;overflow:hidden}
.a{position:absolute}
.ph{position:absolute;overflow:hidden;background:#ccc}
.ph img{width:100%;height:100%;object-fit:cover;display:block}
.qr svg{width:100%;height:100%;display:block}
.b{font-weight:700}.nw{white-space:nowrap}
.card{position:absolute;background:#fff;border:.35mm solid ${LINE};border-radius:5mm}
.chip{position:absolute;background:#fff;color:${NAVY};font-weight:700;font-size:3.4mm;line-height:1;padding:2.3mm 3.6mm 2.3mm 3mm;border-radius:5mm;display:flex;align-items:center;gap:2mm;white-space:nowrap}
.chip i{width:2.2mm;height:2.2mm;border-radius:50%;background:${BLUE};display:inline-block;flex:none}
.num{position:absolute;width:8mm;height:8mm;border-radius:2.2mm;background:${BLUE};color:#fff;font-weight:700;font-size:3.6mm;display:flex;align-items:center;justify-content:center}
`;
const pill=(t)=>`<div class="a b nw" style="right:10mm;top:12mm;background:${NAVY};color:#fff;font-size:3.6mm;padding:2.2mm 4.2mm;border-radius:6mm;display:flex;align-items:center;gap:2mm"><span style="width:2.2mm;height:2.2mm;border-radius:50%;background:${CY};display:inline-block"></span>${t}</div>`;
const stat=(x,y,n,t)=>`<div class="a b" style="left:${x}mm;top:${y}mm;font-size:8mm;line-height:1;color:${BLUE}">${n}</div><div class="a" style="left:${x}mm;top:${y+9.4}mm;width:30mm;font-size:3mm;line-height:1.25;color:${MUTE}">${t}</div>`;
const L={};
// ---------- P3: «бенто» ----------
L.P3=(q)=>`
<div class="a" style="left:116mm;top:-40mm;width:140mm;height:140mm;border-radius:50%;background:${TINT}"></div>
<img class="a" src="logo_Lazur_01.png" style="left:10mm;top:10mm;width:44mm">
${pill('К Новому году')}
<div class="a b" style="left:10mm;top:27mm;width:182mm;font-size:13.4mm;line-height:1.04;letter-spacing:-.25mm">Календарь,<br><span style="color:${BLUE}">который не выбросят.</span></div>
<div class="a" style="left:10mm;top:58mm;width:182mm;font-size:4.2mm;line-height:1.35;color:${MUTE}">Квартальные, настольные, отрывные и перекидные — с вашим дизайном, к Новому году.</div>

<div class="ph" style="left:10mm;top:70mm;width:104mm;height:76mm;border-radius:6mm"><img src="img/cat.jpg" style="object-position:50% 56%"></div>
<div class="num" style="left:14mm;top:74mm">02</div>
<div class="chip" style="left:14mm;top:135mm"><i></i>Настольный «домик» с блоками для записей</div>

<div class="ph" style="left:118mm;top:70mm;width:72mm;height:120mm;border-radius:6mm"><img src="img/wall.jpg" style="object-position:46% 50%"></div>
<div class="num" style="left:122mm;top:74mm">01</div>
<div class="chip" style="left:122mm;top:179mm"><i></i>Квартальный настенный</div>

<div class="ph" style="left:10mm;top:150mm;width:50mm;height:64mm;border-radius:6mm"><img src="img/pink.jpg" style="object-position:50% 62%"></div>
<div class="num" style="left:14mm;top:154mm">03</div>
<div class="chip" style="left:14mm;top:203mm"><i></i>Отрывной</div>

<div class="ph" style="left:64mm;top:150mm;width:50mm;height:64mm;border-radius:6mm"><img src="img/arch.jpg" style="object-position:50% 60%"></div>
<div class="num" style="left:68mm;top:154mm">04</div>
<div class="chip" style="left:68mm;top:203mm"><i></i>Перекидной</div>

<div class="a" style="left:118mm;top:194mm;width:72mm;height:20mm;background:${BEIGE};border-radius:5mm"></div>
${stat(123,197.2,'25+','лет печатаем').replace('top:198.6mm','top:198.4mm')}
${stat(156,197.2,'365','дней рекламы')}

<div class="card" style="left:10mm;top:220mm;width:128mm;height:20mm"></div>
<div class="a b nw" style="left:15mm;top:223.2mm;font-size:5.2mm;line-height:1.22">+7 343 227-23-23<br>8-800-707-95-40</div>
<div class="a nw" style="left:84mm;top:223.6mm;font-size:4mm;line-height:1.55;color:${MUTE}">lazurprint.ru<br>info@lazurprint.ru</div>
<div class="card" style="left:142mm;top:220mm;width:48mm;height:20mm"></div>
<div class="a qr" style="left:145mm;top:222mm;width:16mm;height:16mm">${q}</div>
<div class="a b" style="left:164mm;top:224mm;width:24mm;font-size:3mm;line-height:1.25">Расчёт и примеры — по QR</div>
`;
// ---------- P4: фото во всю высоту + журнальные блоки ----------
const rows=[['Формат','Домик ~200×140 мм, книжка A5/A6'],['Печать','Полноцвет CMYK 4+4'],['Бумага','Мелованная 150–300 г/м²'],['Крепление','Пружина, подставка-домик или книжка'],['Блок','Перекидной, 12+ листов'],['Постпечать','Ламинация, скругление углов']];
L.P4=(q)=>`
<div class="a" style="left:96mm;top:150mm;width:120mm;height:120mm;border-radius:50%;background:${TINT}"></div>
<div class="ph" style="left:0;top:0;width:104mm;height:180mm;border-radius:0 0 14mm 0"><img src="img/wall.jpg" style="object-position:46% 50%"></div>
<div class="chip" style="left:10mm;top:166mm"><i></i>Квартальный настенный</div>
<img class="a" src="logo_Lazur_01.png" style="left:118mm;top:10mm;width:44mm">
<div class="a b" style="left:118mm;top:28mm;width:76mm;font-size:10.4mm;line-height:1.05;letter-spacing:-.2mm">Календарь,<br>который<br><span style="color:${BLUE}">не выбросят.</span></div>
<div class="a" style="left:118mm;top:62mm;width:72mm;font-size:3.7mm;line-height:1.35;color:${MUTE}">Квартальные, настольные, отрывные и перекидные календари с вашим дизайном. К Новому году.</div>
<div class="ph" style="left:112mm;top:84mm;width:78mm;height:50mm;border-radius:5mm"><img src="img/cat.jpg" style="object-position:50% 56%"></div>
<div class="chip" style="left:115.5mm;top:123mm"><i></i>Настольный «домик»</div>
<div class="ph" style="left:112mm;top:138mm;width:37mm;height:46mm;border-radius:5mm"><img src="img/pink.jpg" style="object-position:50% 62%"></div>
<div class="chip" style="left:115mm;top:174mm"><i></i>Отрывной</div>
<div class="ph" style="left:153mm;top:138mm;width:37mm;height:46mm;border-radius:5mm"><img src="img/arch.jpg" style="object-position:50% 60%"></div>
<div class="chip" style="left:156mm;top:174mm"><i></i>Перекидной</div>

<div class="a" style="left:10mm;top:192mm;width:110mm;height:48mm;background:${BEIGE};border-radius:5mm"></div>
<div class="a b" style="left:15mm;top:195.6mm;font-size:3.8mm;display:flex;align-items:center;gap:2mm"><span style="width:1.2mm;height:4.2mm;background:${BLUE};border-radius:1mm;display:inline-block"></span>Настольные календари</div>
${rows.map((r,i)=>`<div class="a" style="left:15mm;top:${203.4+i*5.7}mm;width:100mm;font-size:3mm;display:flex;justify-content:space-between;border-bottom:.2mm dotted #c7bfb2;padding-bottom:.9mm"><span style="color:#8a8579">${r[0]}</span><span class="b">${r[1]}</span></div>`).join('')}

<div class="card" style="left:124mm;top:192mm;width:66mm;height:48mm"></div>
<div class="a b nw" style="left:128.5mm;top:196mm;font-size:4.6mm;line-height:1.22">+7 343 227-23-23<br>8-800-707-95-40</div>
<div class="a nw" style="left:128.5mm;top:213mm;font-size:3.5mm;line-height:1.5;color:${MUTE}">lazurprint.ru<br>info@lazurprint.ru</div>
<div class="a qr" style="left:164mm;top:213mm;width:22mm;height:22mm">${q}</div>
`;
(async()=>{
 const q=await QR.toString(URL,{type:'svg',margin:0,color:{dark:NAVY,light:'#ffffff'},errorCorrectionLevel:'M'});
 const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 for(const k of Object.keys(L)){
  fs.writeFileSync(`maket-${k}.html`,`<!doctype html><meta charset=utf-8><style>${css}</style><div class="pg">${L[k](q)}</div>`);
  const u=pathToFileURL(process.cwd()+`/maket-${k}.html`).href;
  const p=await b.newPage({viewport:{width:756,height:945}});await p.goto(u);await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(500);
  await p.pdf({path:`maket-${k}.pdf`,width:'200mm',height:'250mm',printBackground:true,preferCSSPageSize:true});
  const p2=await b.newPage({viewport:{width:756,height:945},deviceScaleFactor:1.5});await p2.goto(u);await p2.waitForTimeout(500);await p2.screenshot({path:`prev-${k}.png`});
 }
 await b.close();
})();
