import {parseIssue,repo} from './proposal.js';
import {publishEdits,recordHistory} from './request.mjs';

async function github(path,token){
  const r=await fetch('https://api.github.com/repos/'+repo+path,{
    headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json'},
    signal:AbortSignal.timeout(15000),redirect:'error'
  });
  if(!r.ok)throw Error('GitHub '+r.status);
  return r.json();
}

export function approved(issue,comments){
  return comments.find(c=>['OWNER','COLLABORATOR'].includes(c.author_association)&&
    c.user?.type==='User'&&c.body?.trim()==='/setujui '+issue.body.trim());
}
export async function processQueue(data,positions,now,token,read=github){
  if(!token)return;
  const issues=await read('/issues?state=open&per_page=100&sort=created&direction=desc',token);
  const used=new Set(),combined=[];
  for(const issue of issues.reverse()){
    const edit=parseIssue(data,issue);
    if(!edit||used.has(edit.key)||!issue.comments)continue;
    const approval=approved(issue,await read('/issues/'+issue.number+'/comments?per_page=100',token));
    if(!approval)continue;
    const {id,slot,senior,next,key,people,note}=edit;
    const row=data.rows[id];
    const old=senior?row[slot]:row.j[slot];
    const prev={rows:data.rows,changes:data.changes,updated:data.updated};
    data.admin??={};
    data.admin[key]=senior?{person:next,note:'('+note+')'}:{people};
    publishEdits(data,[{id,slot,old,person:senior?next:people}],positions,now);
    recordHistory(data,prev,null,null,positions,now,'Usulan #'+issue.number+' · @'+issue.user.login+' · disetujui @'+approval.user.login);
    combined.push(...data.changes);
    (data.processed??={})[issue.number]=now;
    used.add(key);
  }
  if(combined.length)data.changes=combined;
}
