/* Une communauté inventée : trois saisons, tout le reste s'en déduit. */
const DD='https://ddragon.leagueoflegends.com/cdn/',ico=c=>DD+'16.12.1/img/champion/'+c+'.png',splash=c=>DD+'img/champion/splash/'+c+'_0.jpg';
const SK={Ornn:3,Viego:2,Gnar:5,Jinx:5,Leona:5},art=(c,k=0)=>DD+'img/champion/centered/'+c+'_'+(k%(SK[c]||6))+'.jpg';
const TODAY='2026-12-15',R=['TOP','JGL','MID','ADC','SUP'],RN={TOP:'Top',JGL:'Jungle',MID:'Mid',ADC:'ADC',SUP:'Support'},RP={TOP:'tops',JGL:'junglers',MID:'mids',ADC:'ADC',SUP:'supports'};
const POOL={TOP:['Ornn','Gnar','Renekton','Garen'],JGL:['Vi','Sejuani','Viego','Maokai'],MID:['Ahri','Orianna','Syndra','Viktor'],ADC:['Jinx','Caitlyn','Ezreal','Ashe'],SUP:['Thresh','Nautilus','Lulu','Leona']};
const TEAMS={'Les Phares':{tag:'PHA',c:'#5dcaa5',r:{1:['Hauban','Lanterne','Misaine','Cabestan','Boussole']}},'Marées':{tag:'MAR',c:'#ed93b1',r:{1:['Grappin','Vigie','Épave','Tribord','Écoutille'],2:['Grappin','Tangon','Épave','Tribord','Écoutille']}},'Vent du Sud':{tag:'VNT',c:'#f7c46a',r:{1:['Drisse','Matelot','Sextant','Noroît','Amarre'],3:['Drisse','Matelot','Embrun','Noroît','Amarre']}},'Grand Large':{tag:'GDL',c:'#85b7eb',r:{1:['Artimon','Foc','Balise','Proue','Goéland'],2:['Artimon','Foc','Balise','Proue','Corsaire']}}};
const TN=Object.keys(TEAMS),roster=(t,s)=>{for(let k=s;k;k--)if(TEAMS[t].r[k])return TEAMS[t].r[k]};
const ROLE={Mousse:'JGL'};for(const t of TN)for(const l of Object.values(TEAMS[t].r))l.forEach((n,i)=>ROLE[n]=R[i]);
const NAMES=Object.keys(ROLE),teamOf=(n,s)=>TN.find(t=>roster(t,s).includes(n));
const SKILL={Hauban:1.5,Misaine:1.5,Lanterne:1.4,Tribord:1.3,Vigie:1.25,Embrun:1.35,Boussole:1.2,Drisse:1.15,Cabestan:1.1,Foc:1.1,Mousse:.8,Proue:.8,Amarre:.85,Goéland:.85,Artimon:.8},sk=n=>SKILL[n]||1;
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647,int=(a,b)=>a+Math.floor(rnd()*(b-a+1)),pick=a=>a[int(0,a.length-1)];
const share=(n,w)=>{const o=w.map(()=>0),s=w.reduce((a,b)=>a+b);while(n--){let x=rnd()*s,i=0;while((x-=w[i])>0&&i<w.length-1)i++;o[i]++}return o};
function game(A,B,aWins){const W=int(20,34),L=int(8,19),dur=int(24,39),side=(q,k,d)=>{const ks=share(k,q.map((n,i)=>[3,4,4,5,1][i]*sk(n))),ds=share(d,q.map((n,i)=>[3,3,3,3,4][i]/sk(n)));return q.map((n,i)=>({n,r:R[i],c:pick(rnd()<.6?POOL[R[i]].slice(0,2):POOL[R[i]]),k:ks[i],d:ds[i],a:Math.min(k-ks[i],int(Math.floor(k*.25),Math.floor(k*(i===4?.8:.55)))),g:dur*int(i===4?230:330,i===4?290:460)}))};
 return{dur,win:aWins?0:1,sides:[side(A,aWins?W:L,aWins?L:W),side(B,aWins?L:W,aWins?W:L)]}}
const EDS=[],ps=q=>q.reduce((a,n)=>a+sk(n)**2,0);
/* bo : 1, 3 ou 5. force : 0 ou 1, l'équipe qui gagne la série. */
function serie(e,t,sq,bo,label,force){const w=[0,0],gs=[],need=(bo+1)/2,p=ps(sq[0])/(ps(sq[0])+ps(sq[1]));while(Math.max(...w)<need){let a=rnd()<p;if(force!=null&&w[1-force]===need-1)a=!force;if(force!=null&&bo===1)a=!force;w[a?0:1]++;gs.push(game(sq[0],sq[1],a))}
 const m={e,t,sq,bo,label,gs,w,win:w[0]>w[1]?0:1};e.list.push(m);return m}
const res=m=>[m.win,1-m.win].map(i=>({t:m.t[i],q:m.sq[i]}));
function bracket(e,a,b,c,d,force){const f=(x,y)=>force?(x.q.includes(force)?0:y.q.includes(force)?1:null):null,go=(x,y,bo,l)=>serie(e,[x.t,y.t],[x.q,y.q],bo,l,f(x,y));let wa,la,wb;
 if(e.type==='Tournoi'){const s1=go(a,d,3,'Demi-finale winner'),s2=go(b,c,3,'Demi-finale winner');const[w1,l1]=res(s1),[w2,l2]=res(s2);const lo=go(l1,l2,3,'Tour loser');[wa,la]=res(go(w1,w2,5,'Finale winner'));[wb]=res(go(la,res(lo)[0],5,'Finale loser'))}
 else{const lo=go(c,d,3,'Tour loser');[wa,la]=res(go(a,b,5,'Finale winner'));[wb]=res(go(la,res(lo)[0],5,'Finale loser'))}
 const g=go(wa,wb,5,'Grande finale');e.win=res(g)[0]}
const table=(e,all)=>{const o={};(all||e.teams).forEach(t=>o[t]={t,w:0,l:0,gd:0,kd:0});e.list.filter(m=>!m.label.includes('inale')&&!m.label.includes('loser')).forEach(m=>m.t.forEach((t,i)=>{const x=o[t];x[m.win===i?'w':'l']++;x.gd+=m.w[i]-m.w[1-i];m.gs.forEach(g=>x.kd+=g.sides[i].reduce((a,p)=>a+p.k-p.d,0))}));return Object.values(o).sort((a,b)=>b.w-a.w||b.gd-a.gd||b.kd-a.kd)};
const DAYS=[[[0,1],[2,3]],[[0,2],[1,3]],[[0,3],[1,2]]],later=(d,n)=>{const x=new Date(d+'T12:00');x.setDate(x.getDate()+n);return x.toISOString().slice(0,10)};
function league(s,name,date,days=3){const e={s,name,date,type:'Ligue',list:[],teams:TN,next:[]};EDS.push(e);DAYS.forEach((d,j)=>d.forEach(([i,k],h)=>{const t=[TN[i],TN[k]];if(j<days)serie(e,t,t.map(x=>roster(x,s)),3,'Journée '+(j+1));else e.next.push({t,day:j+1,date:later(date,7*j),h:h?'22:15':'21:00'})}));
 if(days===3){const c=table(e).map(x=>({t:x.t,q:roster(x.t,s)}));bracket(e,...c)}else e.live=true}
function evening(s,name,date,type,o={}){const e={s,name,date,type,list:[],teams:['Demacia','Noxus','Ionia','Zaun']},sq=[[],[],[],[]];EDS.push(e);
 R.forEach(r=>{let l=TN.map(t=>roster(t,s)[R.indexOf(r)]);if(o.swap)l=l.map(n=>o.swap[n]||n);for(let i=3;i;i--){const j=int(0,i);[l[i],l[j]]=[l[j],l[i]]}l.forEach((n,i)=>sq[i].push(n))});
 if(type==='Tournoi')bracket(e,...e.teams.map((t,i)=>({t,q:sq[i]})),o.force);
 else{DAYS.flat().forEach(([i,k],n)=>serie(e,[e.teams[i],e.teams[k]],[sq[i],sq[k]],1,'Match '+(n+1),o.lose?(sq[i].includes(o.lose)?1:sq[k].includes(o.lose)?0:null):null));const w=table(e)[0].t;e.win={t:w,q:sq[e.teams.indexOf(w)]}}}
evening(1,'ArrakIn House #1','2025-03-14','In House');league(1,'Ligue de printemps','2025-04-05');evening(1,'Tournoi des Dunes','2025-06-21','Tournoi',{force:'Vigie'});
evening(2,'ArrakIn House #2','2025-09-19','In House');league(2,'Ligue d’automne','2025-10-04');evening(2,'ArrakIn House #3','2025-11-14','In House',{swap:{Foc:'Mousse'},lose:'Mousse'});evening(2,'Tournoi de Noël','2025-12-20','Tournoi',{force:'Lanterne'});
evening(3,'ArrakIn House #4','2026-05-22','In House');evening(3,'Tournoi des Embruns','2026-09-12','Tournoi');evening(3,'ArrakIn House #5','2026-11-21','In House');league(3,'Ligue des Marées','2026-12-04',2);
const NEXT=[{name:'ArrakIn House #6',date:'2026-12-20',h:'21:00',type:'In House',d:'Nuit des lanternes'},{name:'LAN d’hiver',date:'2027-02-13',h:'10:00',type:'LAN',d:'Port-Louis'}];
const SEASONS=[1,2,3],kda=x=>(x.k+x.a)/Math.max(1,x.d);
function plays(n){if(plays[n])return plays[n];const o=[];for(const e of EDS)for(const m of e.list){const i=m.sq.findIndex(q=>q.includes(n));if(i>=0)o.push({e,m,i,gs:m.gs.map(g=>({g,win:g.win===i,p:g.sides[i].find(p=>p.n===n)}))})}return plays[n]=o}
const flat=l=>l.flatMap(x=>x.gs.map(g=>({...g,x})));
const tot=l=>flat(l).reduce((a,{p,win,g})=>({n:a.n+1,w:a.w+win,k:a.k+p.k,d:a.d+p.d,a:a.a+p.a,g:a.g+p.g,t:a.t+g.dur}),{n:0,w:0,k:0,d:0,a:0,g:0,t:0});
const top=(l,n=9)=>{const c={};flat(l).forEach(({p})=>c[p.c]=(c[p.c]||0)+1);return Object.entries(c).sort((a,b)=>b[1]-a[1]).slice(0,n)};
/* Une note de démonstration, dans l'esprit de la formule : trois sous-notes, plancher à 60. */
const clamp=v=>Math.max(60,Math.min(99,Math.round(v)));
function rate(l){const t=tot(l);if(!t.n)return null;const w=Math.min(1,t.n/15),i=clamp(70+(Math.min(8,kda(t))-2.7)*w*13),c=clamp(70+(t.w/t.n*100-50)*w*.9),k=clamp((i+c)/2);return{i,c,k,raw:i*.35+c*.35+k*.3,rating:Math.round(i*.35+c*.35+k*.3)}}
const evs=(n,s)=>[...new Set(plays(n).filter(x=>!s||x.e.s===s).map(x=>x.e))];
const hist=(n,s)=>{const k=n+s;return hist[k]||(hist[k]=evs(n,s).map(e=>({e,v:rate(plays(n).filter(x=>x.e.s===s&&x.e.date<=e.date)).rating})))};
const note=(n,s)=>rate(plays(n).filter(x=>x.e.s===s));
const tier=r=>r>=90?'elite':r>=80?'or':r>=70?'argent':'bronze',TL={elite:'Élite',or:'Or',argent:'Argent',bronze:'Bronze'},TC={elite:'elite',or:'gold',argent:'silver',bronze:'bronze'};
const board=s=>board[s]||(board[s]=NAMES.map(n=>({n,t:tot(plays(n).filter(x=>x.e.s===s)),q:note(n,s)})).filter(x=>x.t.n>=5).sort((a,b)=>b.q.raw-a.q.raw).map((x,i)=>({...x,rk:i+1})));
const seasonsOf=n=>[...new Set(plays(n).map(x=>x.e.s))],lastS=n=>seasonsOf(n).at(-1),titles=n=>EDS.filter(e=>e.win?.q.includes(n));
const score=y=>kda(y.p)*(y.win?1:.5);
const evFlat=e=>e.list.flatMap(m=>m.gs.flatMap(g=>g.sides.flatMap((q,i)=>q.map(p=>({p,g,m,i,win:g.win===i})))));
const mvp=e=>{if(!e.win)return null;return e.mvp||(e.mvp=e.win.q.map(n=>({n,t:tot(plays(n).filter(x=>x.e===e))})).sort((a,b)=>kda(b.t)-kda(a.t))[0].n)};
const shifts=e=>[...new Set(e.list.flatMap(m=>m.sq.flat()))].map(n=>{const h=hist(n,e.s),i=h.findIndex(x=>x.e===e);return{n,v:h[i].v,d:i?h[i].v-h[i-1].v:null,up:i&&tier(h[i].v)!==tier(h[i-1].v)&&h[i].v>h[i-1].v}}).sort((a,b)=>(b.d??-99)-(a.d??-99));
