// Only approved and verified real film frames. Add a file before registering it.
export const LIMBO_STILLS=[
 {src:'/partnerships/assets/el-limbo/still-02.webp',label:['Escena del parque','Park scene','公園の場面']},
 {src:'/partnerships/assets/el-limbo/still-03.webp',label:['Escena interior','Interior scene','室内の場面']},
 {src:'/partnerships/assets/el-limbo/still-04.webp',label:['Escena en la playa','Beach scene','浜辺の場面']},
 {src:'/partnerships/assets/el-limbo/still-05.webp',label:['Escena junto al muro','Scene by the wall','壁際の場面']},
 // Existing square crop remains the project card and Timeline artwork.
];
export const LIMBO_ASSET_PATHS=new Set(LIMBO_STILLS.filter(x=>/^\/partnerships\/assets\/el-limbo\/still-(02|03|04|05)\.webp$/.test(x.src)).map(x=>x.src));
export const LIMBO_FACTS=[
 [['Dirección','Director','監督'],'Yosua Pintos'],
 [['Institución','Institution','制作教育機関'],'Viviendo Cine'],
 [['Producción','Production','制作期間'],['Noviembre 2022 – junio 2023','November 2022 – June 2023','2022年11月〜2023年6月']],
 [['Estreno anunciado','Announced premiere','告知された初上映'],['16 mayo 2024 · Cinépolis Forjadores, La Paz','16 May 2024 · Cinépolis Forjadores, La Paz','2024年5月16日・Cinépolis Forjadores（ラパス）']],
 [['Presentación en KGBlaze','KGBlaze screening','KGBlazeでの上映'],['27 julio 2025','27 July 2025','2025年7月27日']],
 [['Créditos de Blaze Leiton','Blaze Leiton’s credits','Blaze Leitonのクレジット'],['Gerente · Cuarto asistente de producción · Segundo asistente de sonido','Restaurant manager · Fourth production assistant · Second sound assistant','店長役・第4制作助手・第2録音助手']]
];
