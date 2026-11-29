// Explicit allowlist for the editorial audience surface. No OAuth, raw reports, identities,
// revenue, activity status, rank/grade, provider errors or private storage fields.
const valid=n=>Number.isSafeInteger(n)&&n>=0;
const finite=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
const date=s=>typeof s==='string'&&Number.isFinite(Date.parse(s));
const fresh=(s,now,maxDays=30)=>date(s)&&Date.parse(s)<=+now&&Date.parse(s)>+now-maxDays*86400000;
function report(r,cols){
 if(r?.ok!==true||r.columns?.join(',')!==cols.join(',')||!Array.isArray(r.rows)||!date(r.requestedStartDate)||!date(r.requestedEndDate))return null;
 return r;
}
function totals(r){
 const v=report(r,['views','estimatedMinutesWatched','averageViewDuration']);const row=v?.rows?.[0];
 return row?.length===3&&valid(row[0])&&finite(row[1])&&finite(row[2])?{start:v.requestedStartDate,end:v.requestedEndDate,views:row[0],minutes:row[1],averageSeconds:row[2]}:null;
}
export function projectPartnershipsAudience(privateResult,{now=new Date(),includeThirdParty=true}={}){
 const out={youtube:null,twitch:null};
 if(privateResult?.ok!==true||privateResult.private!==true)return out;
 const y=privateResult.providers?.youtube?.snapshot,t=privateResult.providers?.twitch?.snapshot;
 if(privateResult.providers?.youtube?.enabled!==false&&y?.ok===true&&y.source==='youtube_analytics_api_and_data_api'&&fresh(y.observedAt,now)){
  const annual=totals(y.reports?.annual),lifetime=totals(y.reports?.lifetime);
  const c=report(y.reports?.country,['country','views','estimatedMinutesWatched']);
  const country=c?c.rows.filter(r=>Array.isArray(r)&&/^[A-Z]{2}$/.test(r[0])&&valid(r[1])&&finite(r[2])&&r[1]>0).map(r=>({code:r[0],views:r[1],minutes:r[2]})).sort((a,b)=>b.views-a.views).slice(0,10):[];
  const d=report(y.reports?.demographics,['ageGroup','gender','viewerPercentage']),ages={},genders={};
  if(d)for(const r of d.rows){if(!Array.isArray(r)||!/^age(13-17|18-24|25-34|35-44|45-54|55-64|65-)$/.test(r[0])||!['female','male','user_specified'].includes(r[1])||!finite(r[2])||r[2]>100)continue;ages[r[0]]=(ages[r[0]]||0)+r[2];genders[r[1]]=(genders[r[1]]||0)+r[2];}
  out.youtube={source:'YouTube Data API / YouTube Analytics API',observedAt:y.observedAt,subscribers:y.subscriberCountHidden===false&&valid(y.subscribers)?y.subscribers:null,rounded:y.subscriberCountRounded===true,annual,lifetime,country,ages,genders,demographicPeriod:d?{start:d.requestedStartDate,end:d.requestedEndDate}:null,countryPeriod:c?{start:c.requestedStartDate,end:c.requestedEndDate}:null};
 }
 if(privateResult.providers?.twitch?.enabled!==false&&t?.ok===true&&t.source==='twitch_helix'&&fresh(t.observedAt,now)&&valid(t.followers)){
  out.twitch={source:'Twitch Helix',observedAt:t.observedAt,followers:t.followers,growth:null};
 }
 const a=privateResult.supplementary?.twitchGrowth?.snapshot;
 if(includeThirdParty&&privateResult.supplementary?.twitchGrowth?.enabled!==false&&out.twitch&&a?.ok===true&&a.source==='apish_socialblade'&&fresh(a.observedAt,now,35)&&fresh(a.gainsUpdatedAt,now,35)){
  const gains={};for(const p of ['30d','90d','180d','365d','ytd'])if(Number.isSafeInteger(a.gains?.[p]))gains[p]=a.gains[p];
  if(Object.keys(gains).length)out.twitch.growth={source:'API.SH / Social Blade',sourceUrl:'https://socialblade.com/twitch/user/blazeleiton',asOf:a.gainsUpdatedAt,gains};
 }
 return out;
}
