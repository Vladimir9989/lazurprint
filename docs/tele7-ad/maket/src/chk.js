const {chromium}=require('playwright-core'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
for(const k of process.argv.slice(2)){const p=await b.newPage({viewport:{width:756,height:945}});await p.emulateMedia({media:'print'});await p.goto(pathToFileURL(process.cwd()+'/maket-'+k+'.html').href);
console.log(k,await p.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.scrollHeight,document.body.scrollWidth].join(' ')))}
await b.close()})()
