const sharp=require('sharp');const d='D:/РАБОТА/Вова/lazur/lazurprint/src/images/Новая продукция/';
const m={wall:'62DFAF1E-B722-4381-8DB0-9E70428A74CA',cat:'14926E3E-B487-4CFE-AD6B-F6A219294A3F',pink:'E3B7E962-CF17-422B-8256-2D9CF2A4DB37',arch:'7911AB75-74DA-469B-B9B3-C6C162EFFB5F'};
(async()=>{require('fs').mkdirSync('img',{recursive:true});for(const [k,v] of Object.entries(m)){const i=await sharp(d+v+'.jpg').resize({width:2430,kernel:'lanczos3'}).sharpen({sigma:0.8}).jpeg({quality:92}).toFile('img/'+k+'.jpg');console.log(k,i.width,i.height)}})()
