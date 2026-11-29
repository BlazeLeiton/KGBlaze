// Private provider primitives. No direct routes, persistence or public responses.
export const YOUTUBE_ANALYTICS_SCOPE='https://www.googleapis.com/auth/yt-analytics.readonly';
const YT_CHANNEL='UCRd_uwPjrsf6Z3CRXwNehEQ',TW_CHANNEL='70386764';
const fail=reason=>({ok:false,reason});
const present=x=>typeof x==='string'&&x.length>0;
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const reports=Object.freeze({
 totals:{metrics:'views,estimatedMinutesWatched,averageViewDuration'},
 country:{metrics:'views,estimatedMinutesWatched',dimensions:'country',sort:'-views',maxResults:'250'},
 demographics:{metrics:'viewerPercentage',dimensions:'ageGroup,gender',sort:'gender,ageGroup'}
});
// workerd only supports manual/follow. Reject all non-2xx without following redirects or forwarding credentials.
async function json(fetchImpl,url,headers,options={}){
 try{
  const response=await fetchImpl(url,{...options,headers,redirect:'manual'});
  if(!response.ok)return fail('http_'+response.status);
  return {ok:true,data:await response.json()};
 }catch{return fail('request_failed');}
}
export async function refreshYouTubeAnalyticsAccess({clientId,clientSecret,refreshToken,fetchImpl=fetch}={}){
 if(![clientId,clientSecret,refreshToken].every(present))return fail('not_configured');
 const r=await json(fetchImpl,'https://oauth2.googleapis.com/token',{'Content-Type':'application/x-www-form-urlencoded'},{method:'POST',body:new URLSearchParams({client_id:clientId,client_secret:clientSecret,refresh_token:refreshToken,grant_type:'refresh_token'})});
 if(!r.ok)return r;
 const a=r.data;if(!present(a?.access_token)||!Number.isFinite(a.expires_in)||a.expires_in<=0||String(a.token_type).toLowerCase()!=='bearer')return fail('invalid_response');
 if(a.scope&&!String(a.scope).split(/\s+/).includes(YOUTUBE_ANALYTICS_SCOPE))return fail('missing_scope');
 // Caller must keep token in memory only; never serialize to logs, HTTP or D1.
 return {ok:true,accessToken:a.access_token,expiresIn:a.expires_in};
}
export async function readYouTubeAudienceReport({accessToken,startDate,endDate,report,fetchImpl=fetch}={}){
 if(!present(accessToken))return fail('not_configured');
 if(!day(startDate)||!day(endDate)||startDate>endDate||!Object.hasOwn(reports,report))return fail('invalid_query');
 const spec=reports[report],u=new URL('https://youtubeanalytics.googleapis.com/v2/reports');
 for(const [k,v] of Object.entries({ids:'channel=='+YT_CHANNEL,startDate,endDate,...spec}))u.searchParams.set(k,v);
 const r=await json(fetchImpl,u.toString(),{Authorization:'Bearer '+accessToken});
 if(!r.ok)return r;
 const d=r.data,expected=[...(spec.dimensions?.split(',')||[]),...spec.metrics.split(',')];
 if(!Array.isArray(d?.columnHeaders)||d.columnHeaders.map(x=>x.name).join(',')!==expected.join(',')||
 (d.rows!==undefined&&!Array.isArray(d.rows)))return fail('invalid_response');
 const rows=d.rows??[];
 if(rows.length>250||d.columnHeaders.some(x=>typeof x.name!=='string'))return fail('invalid_response');
 if(rows.some(row=>!Array.isArray(row)||row.length!==expected.length||row.some((value,i)=>i<(spec.dimensions?.split(',').length||0)?typeof value!=='string':typeof value!=='number'||!Number.isFinite(value))))return fail('invalid_response');
 // No zero substitution, no smoothing, no multiplication, no invented data.
 return {ok:true,source:'youtube_analytics_api',channelId:YT_CHANNEL,requestedStartDate:startDate,requestedEndDate:endDate,report,columnHeaders:d.columnHeaders,rows};
}
export async function readTwitchAudienceSnapshot({clientId,userToken,fetchImpl=fetch,now=new Date()}={}){
 if(![clientId,userToken].every(present)||!(now instanceof Date)||!Number.isFinite(now.getTime()))return fail('not_configured');
 // Validate ownership and client; do not refresh or mutate the recognition OAuth vault.
 const v=await json(fetchImpl,'https://id.twitch.tv/oauth2/validate',{Authorization:'OAuth '+userToken});
 if(!v.ok)return v;
 if(v.data?.user_id!==TW_CHANNEL||v.data?.client_id!==clientId)return fail('wrong_owner_or_client');
 const headers={Authorization:'Bearer '+userToken,'Client-Id':clientId};
 const followers=await json(fetchImpl,'https://api.twitch.tv/helix/channels/followers?broadcaster_id='+TW_CHANNEL+'&first=1',headers);
 if(!followers.ok)return followers;
 if(!Number.isInteger(followers.data?.total)||followers.data.total<0)return fail('invalid_response');
 const stream=await json(fetchImpl,'https://api.twitch.tv/helix/streams?user_id='+TW_CHANNEL,headers);
 if(!stream.ok)return stream;
 const rows=stream.data?.data;
 if(!Array.isArray(rows)||rows.length>1||rows.some(x=>x.user_id!==TW_CHANNEL||!Number.isInteger(x.viewer_count)||x.viewer_count<0||!present(x.id)||!Number.isFinite(Date.parse(x.started_at))))return fail('invalid_response');
 // No follower identities returned or retained; no historical/dashboard claims.
 return {ok:true,source:'twitch_helix',observedAt:now.toISOString(),followers:followers.data.total,live:rows.length===1,stream:rows.length?{id:rows[0].id,startedAt:rows[0].started_at,viewerCount:rows[0].viewer_count}:null};
}
