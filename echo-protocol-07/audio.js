// Original, non-musical Foley for a fictional orbital station. All one-shot
// sounds are short buffered mixtures of shaped grain noise, material modes,
// mechanical clicks and soft room reflections; no samples, downloads or
// continuous background sound. Nothing in this module affects gameplay.
const TAU=Math.PI*2;
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
function random(seed){let state=seed>>>0;return ()=>((state=(state*1664525+1013904223)>>>0)/4294967296)*2-1;}
function sampleSpec(sampleRate){return clamp(Math.round(sampleRate)||48000,8000,96000);}
function gate(t,rise,fall){return t<0?0:(1-Math.exp(-t/rise))*Math.exp(-t/fall);}
const VARIATIONS=4,MAX_VOICES=24;
const VOICES={
 // duration / relative mix level; the master limiter provides headroom
 shot:[.235,.34], enemy:[.19,.13], hit:[.318,.35],
 'robot-down':[.47,.24], reload:[1.215,.19], empty:[.11,.14],
 shield:[.39,.24], 'shield-hit':[.27,.26], damage:[.28,.25],
 grab:[.37,.17], slam:[.62,.35], blade:[.255,.27], 'blade-combo':[.37,.29],
 'ultimate-start':[.48,.23], 'ultimate-burst':[.64,.36],
 'sky-pulse':[.69,.36], 'sky-impact':[1.26,.39], wave:[.27,.13],
 'airlock-key':[.115,.11], 'airlock-unlock':[.30,.26], 'airlock-latch':[.34,.27], 'medical-use':[.52,.17],
};
const SHAPES={
 'medical-use':{air:[[0,.32,.0015,.019,320,3500],[.045,.24,.012,.08,180,2100],[.16,.22,.015,.11,360,2600]],ring:[[.008,.12,.039,483],[.011,.086,.055,1427]],whoosh:[.07,.27,.39,210,2200]},
 // t / amplitude / transient rise (s) / decay (s) / noise band (Hz)
 shot:{air:[[0,.96,.0012,.011,420,6500],[.008,.43,.002,.033,100,2300],[.021,.17,.002,.065,550,4500]],ring:[[.002,.22,.038,116],[.008,.11,.015,227],[.014,.078,.028,912],[.018,.046,.039,1693]]},
 enemy:{air:[[0,.91,.002,.012,700,4600],[.008,.34,.002,.036,150,1800],[.017,.12,.005,.041,760,3000]],ring:[[.004,.20,.030,188],[.004,.06,.021,703],[.011,.052,.023,1262]]},
 // A fictional robot-shell contact: short dull touch, then a clearly audible
 // irregular ringing plate and fine mechanical chatter. That delayed bright
 // component survives the simultaneously requested pulse/swing and does not
 // resemble the hollow lunar or metallic floor sounds.
 hit:{air:[[.004,.34,.0013,.019,90,2300],[.030,.64,.001,.012,900,7300],[.057,.30,.003,.032,1150,6600],[.084,.20,.0018,.020,1600,7900]],ring:[[.004,.23,.036,231],[.029,.43,.112,873],[.031,.29,.098,1321],[.036,.27,.078,2077],[.040,.12,.064,2879],[.051,.095,.044,3637],[.075,.14,.071,1517]],grains:[.037,.148,.005,1700,8000,12,.27]},
 'robot-down':{air:[[0,.74,.003,.045,70,2300],[.034,.23,.002,.025,700,6500],[.112,.38,.003,.041,140,2000],[.159,.24,.003,.025,1000,6200]],ring:[[.004,.29,.052,99],[.019,.18,.069,541],[.027,.10,.045,1337],[.115,.21,.057,253],[.135,.10,.049,1425]],grains:[.048,.24,.009,850,6750,12,.31]},
 reload:{air:[[.01,.70,.002,.021,450,4600],[.13,.34,.013,.046,500,3100],[.277,.46,.003,.018,700,6500],[.415,.24,.018,.080,220,2100],[.755,.49,.002,.024,650,5500],[1.020,.76,.002,.028,280,6200],[1.111,.21,.003,.022,1400,6800]],ring:[[.012,.24,.021,647],[.015,.15,.019,1757],[.28,.20,.027,915],[.759,.12,.036,1319],[1.025,.27,.044,343],[1.026,.22,.043,987],[1.030,.10,.036,1817]],grains:[.42,.28,.009,800,4000,10,.12]},
 empty:{air:[[0,.82,.001,.010,800,5600],[.024,.52,.001,.010,400,4900]],ring:[[0,.24,.017,935],[.002,.10,.018,2057],[.024,.20,.021,643]]},
 shield:{air:[[0,.54,.007,.051,270,2400],[.030,.28,.004,.065,1000,6200],[.108,.51,.005,.084,140,3400],[.20,.12,.001,.036,1700,6900]],ring:[[.008,.19,.085,89],[.018,.13,.073,303],[.054,.12,.065,869],[.108,.12,.071,1117],[.112,.053,.065,1809]],whoosh:[.02,.29,.34,800,3550],grains:[.048,.20,.005,1800,6800,12,.16]},
 'shield-hit':{air:[[0,.91,.0015,.008,920,7300],[.006,.48,.002,.033,190,2900],[.017,.27,.003,.048,950,5500]],ring:[[0,.27,.028,96],[.003,.15,.053,377],[.013,.11,.072,987],[.014,.054,.047,2387]],grains:[.016,.12,.005,2500,7500,9,.23]},
 damage:{air:[[0,.67,.003,.041,36,920],[.013,.34,.003,.062,230,1500],[.041,.22,.006,.040,500,4600]],ring:[[0,.32,.050,79],[.006,.16,.031,162],[.015,.10,.029,258]]},
 grab:{air:[[0,.45,.006,.032,200,3700],[.045,.22,.004,.10,100,2200],[.135,.18,.008,.040,1200,4100]],ring:[[.01,.32,.103,80],[.048,.14,.075,141],[.05,.08,.048,597],[.127,.075,.039,983]],grains:[.018,.19,.007,540,5700,10,.17]},
 slam:{air:[[0,.85,.003,.075,38,690],[.005,.49,.003,.055,200,2400],[.039,.26,.004,.077,500,4700],[.096,.18,.009,.107,100,900]],ring:[[.004,.27,.15,52],[.006,.30,.087,90],[.014,.12,.072,159],[.02,.07,.092,347]],grains:[.028,.24,.012,250,4500,14,.18]},
 blade:{air:[[.025,.19,.004,.034,170,1450],[.055,.16,.002,.024,700,5500]],ring:[[.047,.063,.071,1247],[.056,.039,.036,2269]],whoosh:[.004,.23,.98,330,4300]},
 'blade-combo':{air:[[.044,.32,.005,.067,120,1900],[.09,.24,.002,.028,850,4800]],ring:[[.066,.078,.105,791],[.072,.043,.065,1813]],whoosh:[.004,.345,1.05,230,5300]},
 'ultimate-start':{air:[[.004,.39,.01,.067,140,2500],[.06,.21,.015,.1,550,4600],[.30,.39,.008,.059,160,3200]],ring:[[.025,.17,.11,127],[.05,.13,.075,287],[.29,.19,.057,413],[.31,.09,.062,1231]],whoosh:[.07,.35,.50,540,3900],grains:[.09,.24,.005,1200,6500,13,.19]},
 'ultimate-burst':{air:[[0,.92,.002,.046,45,3800],[.012,.54,.006,.090,160,2400],[.071,.29,.006,.100,800,5000]],ring:[[0,.28,.12,63],[.03,.15,.071,173],[.05,.12,.111,479]],whoosh:[.035,.49,.53,500,3900],grains:[.025,.27,.012,550,6200,14,.26]},
 'sky-pulse':{air:[[0,.88,.002,.051,80,5400],[.012,.38,.007,.091,200,2150],[.046,.23,.01,.138,800,4400]],ring:[[.006,.26,.11,73],[.024,.18,.09,157],[.042,.086,.13,593]],whoosh:[.07,.59,.63,660,6400],grains:[.016,.28,.007,1000,6200,13,.19]},
 'sky-impact':{air:[[0,.94,.003,.072,31,1100],[.015,.42,.004,.089,200,4100],[.053,.46,.013,.24,42,800],[.126,.31,.009,.24,150,3100],[.28,.21,.01,.27,48,1200]],ring:[[.003,.32,.30,48],[.013,.19,.23,91],[.036,.12,.14,219]],grains:[.078,.65,.023,290,5600,24,.23]},
 wave:{air:[[.006,.64,.003,.022,320,4200],[.100,.36,.003,.036,180,2300]],ring:[[.009,.18,.058,418],[.013,.09,.046,1593],[.103,.14,.051,297]]},
 // A short keypad tick, the disengaging metal catch, and the heavy seated latch.
 'airlock-key':{air:[[0,.32,.001,.012,950,5400]],ring:[[.007,.40,.038,1040],[.008,.16,.022,2080]]},
 'airlock-unlock':{air:[[0,.75,.002,.025,90,2200],[.058,.42,.004,.040,250,4600],[.092,.26,.004,.037,860,5900]],ring:[[.002,.24,.051,116],[.046,.18,.043,545],[.052,.14,.044,1387],[.114,.10,.060,893]]},
 'airlock-latch':{air:[[0,.88,.002,.045,70,2300],[.009,.42,.004,.038,210,5200],[.078,.28,.002,.024,470,6100]],ring:[[.003,.39,.078,83],[.011,.23,.067,175],[.014,.14,.09,545],[.024,.12,.064,1177],[.080,.12,.045,911]]},
};
// Mars chapter: original organic extraterrestrial Foley and abstract energy sounds.
// Per-kind masks keep impacts, footsteps and creature breaths distinguishable at
// range. These are one-shot textures, not speech, music, or real weapon models.
const MARS_VOICES=Object.freeze({
 call:[1.86,.34],move:[.43,.13],tentacle:[.39,.24],'tentacle-charge':[.35,.15],
 'orb-charge':[.80,.20],'orb-release':[.42,.27],
 'laser-charge':[.86,.19],'laser-release':[.32,.27],
 hit:[.30,.27],shutdown:[.72,.23],collapse:[.79,.31],grab:[.60,.29],slam:[.83,.34],
 inspect:[1.82,.19],'mpulse-single':[.42,.31],'mpulse-dual':[.31,.27],
 'mpulse-charge':[.91,.22],'mpulse-ultimate':[.90,.35],'mpulse-impact':[.42,.26],
 'mpulse-reload':[1.30,.20],'mpulse-empty':[.14,.14],
 'mars-finale-scream':[2.24,.49]
});
const MARS_PLAYER=new Set(['inspect','mpulse-single','mpulse-dual','mpulse-charge','mpulse-ultimate','mpulse-impact','mpulse-reload','mpulse-empty','mars-finale-scream']);
const MARS_SIZES=Object.freeze({small:{pitch:1.28,level:.72},medium:{pitch:1,level:.88},large:{pitch:.84,level:1.04},boss:{pitch:.67,level:1.26}});
const MARS_MAX_VOICES=16,MARS_MAX_MOVES=4,MARS_MAX_CACHE=72,MARS_PREPARED_MAX=64;
// Each shape is mixed from irregular bands, brief resonances, micro-grains
// and unstable body/energy resonances rather than a loop of tones. The thin Mars atmosphere
// has a much drier tail than the indoor lunar sounds.
const MARS_SHAPES={
 move:{
  air:[[0,.32,.021,.055,85,970],[.055,.43,.005,.041,160,2300],[.153,.23,.015,.08,250,2600],[.245,.32,.006,.035,680,3600]],
  ring:[[.057,.19,.037,91],[.072,.08,.026,178]],
  grains:[.015,.221,.008,350,3800,12,.19],
  whoosh:[0,.34,.47,110,2100]
 },
 'tentacle-charge':{
  air:[[0,.45,.018,.070,130,2600],[.13,.34,.021,.064,190,1700]],
  ring:[[.07,.08,.038,127]],grains:[.03,.22,.006,400,3100,10,.12],
  whoosh:[.005,.285,.48,140,2700]
 },
 tentacle:{
  air:[[.055,.61,.003,.022,270,4400],[.073,.50,.005,.042,55,1550],[.102,.22,.009,.061,260,2800],[.18,.21,.005,.031,760,3800]],
  ring:[[.066,.24,.046,87],[.094,.10,.040,193]],
  whoosh:[.005,.177,.76,160,4200],grains:[.073,.18,.006,290,3800,11,.16]
 },
 'orb-charge':{
  air:[[0,.31,.025,.11,210,2700],[.23,.29,.024,.15,470,4100],[.57,.55,.009,.045,600,5800]],
  ring:[[.011,.14,.12,137],[.56,.18,.073,331],[.56,.08,.04,1381]],
  grains:[.20,.43,.009,850,5900,18,.24],whoosh:[.015,.585,.38,120,4200],
  slides:[[.012,.62,.34,83,318,7.5],[.23,.32,.19,169,710,12.7]]
 },
 'orb-release':{
  air:[[0,.82,.0016,.024,210,5100],[.012,.49,.006,.064,60,1800],[.045,.22,.013,.072,550,4500]],
  ring:[[.008,.27,.078,96],[.026,.13,.077,258],[.026,.08,.051,781]],
  whoosh:[.02,.31,.63,300,5100],grains:[.012,.18,.008,1100,6900,12,.27],
  slides:[[.002,.215,.38,460,83,9.1]]
 },
 'laser-charge':{
  air:[[0,.36,.002,.048,700,4600],[.19,.25,.016,.14,450,2800],[.62,.49,.003,.062,1000,6100]],
  ring:[[.003,.17,.041,637],[.604,.15,.052,1913]],whoosh:[.03,.68,.38,430,4800],
  grains:[.08,.67,.006,1300,6200,23,.21],
  slides:[[.022,.67,.34,258,1040,11.3],[.43,.26,.16,440,1820,19.1]]
 },
 'laser-release':{
  air:[[0,.94,.0012,.017,1600,7900],[.004,.55,.005,.045,230,2500],[.019,.31,.006,.036,1400,6800],[.105,.32,.003,.032,2000,7200]],
  ring:[[.009,.12,.033,341],[.013,.09,.024,1240]],
  whoosh:[.009,.206,.58,740,6800],grains:[.02,.145,.004,2300,7600,15,.28],
  slides:[[.001,.155,.33,1700,480,22],[.024,.09,.17,930,1830,13.6]]
 },
 hit:{
  air:[[0,.73,.003,.020,120,2800],[.017,.42,.004,.039,72,1100],[.040,.27,.005,.026,500,3100]],
  ring:[[.004,.26,.034,91],[.008,.12,.038,189],[.012,.07,.030,310]],
  grains:[.02,.16,.006,660,3900,10,.14],whoosh:[.025,.18,.34,220,2200]
 },
 shutdown:{
  air:[[0,.39,.015,.10,180,2700],[.10,.37,.017,.11,90,1300],[.265,.28,.013,.071,250,2100],[.49,.18,.017,.045,180,1600]],
  ring:[[.011,.14,.054,117],[.35,.085,.057,161]],
  whoosh:[.065,.51,.49,110,2100],grains:[.15,.42,.008,450,2800,15,.15]
 },
 collapse:{
  air:[[.01,.92,.004,.068,43,1450],[.019,.41,.005,.051,170,2700],[.10,.39,.006,.041,330,3100],[.21,.36,.009,.063,140,1800],[.32,.23,.005,.042,390,3400]],
  ring:[[.015,.36,.094,61],[.034,.20,.060,141],[.212,.11,.050,91]],
  grains:[.008,.55,.013,230,3800,25,.23],whoosh:[.008,.47,.42,110,1850]
 },
 grab:{
  air:[[0,.45,.014,.071,120,1900],[.06,.40,.008,.047,100,2100],[.15,.58,.004,.050,270,3300],[.31,.48,.010,.063,130,2300]],
  ring:[[.065,.21,.057,85],[.156,.22,.053,167],[.317,.20,.058,124]],
  grains:[.035,.39,.011,310,3200,18,.20],whoosh:[.02,.39,.57,95,2500]
 },
 slam:{
  air:[[0,.95,.004,.086,32,1180],[.01,.58,.005,.070,140,2700],[.045,.42,.011,.097,380,3900],[.16,.27,.009,.092,90,1600]],
  ring:[[.004,.38,.15,46],[.008,.26,.10,83],[.027,.14,.079,169]],
  grains:[.018,.58,.014,260,4300,27,.27],whoosh:[.035,.49,.47,140,2700]
 },
 inspect:{
  air:[[.015,.39,.031,.11,230,2900],[.205,.34,.017,.07,450,3800],[.495,.63,.002,.019,550,6900],[.515,.35,.005,.035,470,4200],[.81,.26,.028,.14,150,2100],[1.294,.34,.019,.082,400,3100],[1.52,.47,.002,.025,420,5300],[1.61,.27,.015,.048,350,2700]],
  ring:[[.494,.19,.047,803],[.504,.09,.028,2197],[1.52,.20,.041,574],[1.524,.13,.039,1459]],
  grains:[.015,1.56,.006,850,5200,29,.11],whoosh:[.56,.84,.29,190,2800],
  slides:[[.535,.82,.18,76,106,4.7],[.565,.58,.09,148,185,10.1]]
 },
 'mpulse-single':{
  air:[[0,.86,.0016,.021,380,5700],[.009,.45,.004,.052,85,1800],[.049,.32,.008,.080,680,5500]],
  ring:[[.004,.22,.066,124],[.019,.17,.045,497],[.026,.08,.037,1693]],
  grains:[.008,.19,.006,1300,7100,13,.28],whoosh:[.018,.30,.56,410,5200],
  slides:[[.004,.22,.37,825,112,12.5]]
 },
 'mpulse-dual':{
  air:[[0,.80,.0013,.014,900,7300],[.013,.24,.002,.022,90,2700],[.033,.78,.0014,.020,1200,7800],[.056,.29,.003,.043,600,5100]],
  ring:[[.002,.20,.035,244],[.003,.11,.031,1103],[.034,.19,.036,311],[.045,.11,.038,1387]],
  grains:[.013,.15,.004,2100,8000,14,.26],whoosh:[.008,.195,.51,740,6200],
  slides:[[.001,.102,.32,1040,335,19.5],[.032,.121,.28,1500,427,21.2]]
 },
 'mpulse-charge':{
  air:[[0,.45,.013,.10,190,2900],[.33,.25,.02,.15,360,4100],[.69,.55,.004,.043,820,5700]],
  ring:[[.004,.20,.09,151],[.67,.17,.071,524]],whoosh:[.025,.69,.36,180,4700],
  grains:[.06,.69,.009,950,6400,20,.24],
  slides:[[.017,.69,.37,98,521,8.4],[.33,.48,.19,188,1200,13.1]]
 },
 'mpulse-ultimate':{
  air:[[0,.93,.002,.043,34,3500],[.013,.72,.005,.078,75,1800],[.048,.42,.010,.14,750,4500],[.14,.36,.012,.12,150,2400]],
  ring:[[.004,.40,.17,54],[.026,.28,.14,116],[.046,.14,.12,236],[.067,.10,.10,623]],
  grains:[.012,.66,.012,420,6500,28,.30],whoosh:[.025,.74,.72,180,5700],
  slides:[[.002,.58,.41,364,42,6.1],[.044,.36,.22,1320,216,12.8]]
 },
 'mpulse-reload':{
  air:[[.014,.35,.024,.085,300,3000],[.143,.45,.003,.035,550,5300],[.302,.35,.008,.058,170,2300],[.462,.32,.022,.13,420,3400],[.935,.39,.010,.082,460,4100],[1.121,.67,.002,.023,360,6000],[1.20,.31,.005,.033,650,4600]],
  ring:[[.143,.22,.043,697],[.148,.10,.043,1693],[1.125,.27,.059,327],[1.13,.14,.039,1293]],
  grains:[.07,1.16,.007,620,4700,21,.14],whoosh:[.34,.68,.38,120,3100],
  slides:[[.36,.63,.24,85,195,5.3],[.58,.40,.11,146,431,11.3]]
 },
 'mpulse-empty':{
  air:[[0,.57,.0015,.018,450,4600],[.033,.25,.003,.022,90,2000]],
  ring:[[.002,.22,.032,628],[.005,.12,.028,1391]],
  grains:[.005,.070,.004,800,4000,5,.11]
 },
 'mpulse-impact':{
  air:[[0,.78,.002,.024,160,5000],[.012,.46,.004,.050,80,2200],[.061,.35,.003,.070,720,6200]],
  ring:[[.002,.24,.058,108],[.025,.13,.066,427],[.037,.10,.046,1469]],
  grains:[.018,.29,.007,700,6200,17,.29],whoosh:[.013,.31,.46,240,4100],
  slides:[[.007,.19,.22,590,88,10.0]]
 },
};
function layerNoise(out,rate,rnd,events,drift){
 // Separate bands for each onset keep overlapping ticks distinct.
 for(const [at,volume,rise,fall,lo,hi] of events){
  let low=0,high=0;const al=1-Math.exp(-TAU*Math.min(rate*.42,lo*drift)/rate),ah=1-Math.exp(-TAU*Math.min(rate*.44,hi*drift)/rate);
  const from=Math.round(at*rate),end=Math.min(out.length,from+Math.ceil((rise+fall*6.8)*rate)),r=-Math.expm1(-1/(rise*rate)),e=Math.exp(-1/(fall*rate));
  let attack=0,tail=volume;
  for(let i=from;i<end;i++){const n=rnd();low+=al*(n-low);high+=ah*(n-high);attack+=(1-attack)*r;tail*=e;out[i]+=(high-low)*attack*tail;}
 }
}
function modes(out,rate,rnd,events,drift){
 for(const [at,amp,decay,f0] of events){
  const frequency=f0*(drift+(.019*rnd()));if(frequency>rate*.44)continue;
  const from=Math.round(at*rate),end=Math.min(out.length,from+Math.ceil(decay*6.8*rate));
  const e=Math.exp(-1/(rate*decay)),phase=TAU*frequency/rate,c=Math.cos(phase),s=Math.sin(phase);
  let u=1,v=0,level=amp,attack=0;const rise=-Math.expm1(-1/(.0025*rate));
  for(let i=from;i<end;i++){const x=u*c-v*s;v=u*s+v*c;u=x;attack+=(1-attack)*rise;out[i]+=v*level*attack;level*=e;}
 }
}
function grains(out,rate,rnd,spec,drift){
 if(!spec)return;const [start,span,decay,lo,hi,count,amp]=spec;
 const events=Array.from({length:count},(_,i)=>[start+span*(i+.33+.30*rnd())/count,amp*(.74+.25*rnd()),.0014,decay*(1+.3*rnd()),lo*(1+.28*rnd()),hi*(1+.19*rnd())]);layerNoise(out,rate,rnd,events,drift);
}
function wind(out,rate,rnd,spec){
 if(!spec)return;const [start,length,amp,lo,hi]=spec;
 let a=0,b=0,c=0;const from=Math.round(start*rate),len=Math.round(length*rate),end=Math.min(from+len,out.length);
 for(let i=from;i<end;i++){
  const p=(i-from)/len,env=Math.pow(Math.sin(Math.PI*p),1.68),n=rnd(),shape=.68+.32*Math.sin(Math.PI*p);
  a+=(1-Math.exp(-TAU*lo/rate))*(n-a);b+=(1-Math.exp(-TAU*Math.min(rate*.44,hi*shape)/rate))*(n-b);c+=.07*(rnd()-c);
  out[i]+=(b-a)*env*amp*(.62+c*.75);
 }
}
function motorGlides(out,rate,rnd,events,drift){
 // Aperiodic commutation/tremor and falling/rising servo resonances. No
 // pitched sequence or musical timing; each texture is acoustically one cue.
 for(const [at,len,amp,f0,f1,friction] of events||[]){
  const from=Math.round(at*rate),length=Math.max(1,Math.round(len*rate)),end=Math.min(out.length,from+length);
  let phase=TAU*(rnd()+1)*.5,tremor=0;
  for(let i=from;i<end;i++){
   const p=(i-from)/length,t=(i-from)/rate,env=Math.sin(Math.PI*p)**1.4;
   tremor+=.032*(rnd()-tremor);
   const f=(f0+(f1-f0)*(p*p*(3-2*p)))*drift*(1+.05*tremor+.025*Math.sin(TAU*friction*t));
   phase+=TAU*Math.min(rate*.35,f)/rate;
   const commutation=.65+.23*Math.sin(TAU*friction*t+.5*Math.sin(TAU*friction*.37*t))+.1*tremor;
   out[i]+=env*amp*commutation*(Math.sin(phase)+.23*Math.sin(phase*2.013+.31*Math.sin(phase*.31))+.10*Math.sin(phase*3.071));
  }
 }
}
// The red Martian wildlife has no metallic voice. It combines an uneven
// glottal pulse train, independently jittering subharmonics, turbulent breath,
// several deliberately broad, slowly moving cavities and soft body resonance.
// Each animal profile changes vocal anatomy, not just playback pitch.
const CREATURE_PROFILES=Object.freeze({
 small:{duration:1.08,f0:240,jitter:.24,sub:.22,breath:.55,rasp:.51,chest:.09,
  formants:[[684,220,.49],[1470,340,.53],[2480,490,.37],[3670,680,.19]],
  pitch:[[0,.63],[.11,1.33],[.27,1.12],[.42,.72],[.58,1.20],[.79,.78],[1,.64]],
  envelope:[[0,0],[.045,.18],[.115,1],[.25,.87],[.39,.36],[.48,.42],[.59,.76],[.71,.56],[.88,.21],[1,0]]},
 medium:{duration:1.44,f0:91,jitter:.31,sub:.54,breath:.39,rasp:.62,chest:.32,
  formants:[[214,98,.68],[520,180,.55],[1130,330,.38],[2180,570,.15]],
  pitch:[[0,.73],[.11,.86],[.23,1.32],[.41,.94],[.56,1.13],[.73,.79],[1,.61]],
  envelope:[[0,0],[.055,.15],[.16,.66],[.26,1],[.43,.88],[.54,.50],[.62,.75],[.79,.69],[.90,.34],[1,0]]},
 large:{duration:1.62,f0:64,jitter:.34,sub:.64,breath:.41,rasp:.65,chest:.43,
  formants:[[151,100,.72],[377,145,.57],[830,260,.38],[1710,480,.22]],
  pitch:[[0,.79],[.14,1.15],[.25,1.27],[.44,.95],[.61,.91],[.78,.74],[1,.52]],
  envelope:[[0,0],[.055,.14],[.17,.77],[.30,1],[.48,.92],[.61,.68],[.73,.72],[.88,.36],[1,0]]},
 boss:{duration:1.86,f0:47,jitter:.38,sub:.75,breath:.46,rasp:.72,chest:.63,
  formants:[[117,65,.77],[278,115,.59],[655,230,.42],[1370,400,.23]],
  pitch:[[0,.74],[.10,.94],[.24,1.32],[.39,1.04],[.55,.91],[.70,.96],[.85,.70],[1,.51]],
  envelope:[[0,0],[.04,.10],[.12,.39],[.24,.90],[.35,1],[.51,.94],[.62,.81],[.77,.67],[.91,.32],[1,0]]}
});
const BIO_CALLS=Object.freeze({
 move:[[.015,.30,.23,.69]],'tentacle-charge':[[.005,.29,.26,.88]],
 tentacle:[[.030,.22,.32,1.12]],'orb-charge':[[.015,.25,.15,.78]],
 'laser-charge':[[.018,.29,.13,.91]],hit:[[.014,.24,.34,1.24]],
 shutdown:[[.002,.64,.43,.70]],collapse:[[.015,.23,.12,.60]],
 grab:[[.01,.54,.42,.80]],slam:[[.02,.49,.30,.73]]
});
function contour(points,x){
 for(let i=1;i<points.length;i++){if(x<=points[i][0]){
  const [a,y]=points[i-1],[b,z]=points[i],p=clamp((x-a)/(b-a),0,1),v=p*p*(3-2*p);return y+(z-y)*v;
 }}return points.at(-1)[1];
}
function glottal(p,open){
 // Short, abrupt closing gives a rough acoustic source with real harmonics.
 // No regular sine/bleep sequence is used as the vocal oscillator.
 const rise=open*.72;
 if(p<rise)return .5-.5*Math.cos(Math.PI*p/rise);
 if(p<open)return .5+.5*Math.cos(Math.PI*(p-rise)/(open-rise));
 return 0;
}
function organicVocal(out,rate,rnd,{start=0,length,amp=1,size='medium',color=1,full=false,drift=1}={}){
 const profile=CREATURE_PROFILES[size]||CREATURE_PROFILES.medium;
 const from=Math.round(start*rate),n=Math.max(1,Math.round(length*rate)),end=Math.min(out.length,from+n);
 const bands=profile.formants.map(([freq,bw,level])=>{
  const r=Math.exp(-Math.PI*bw/rate),f=Math.min(rate*.40,freq*drift*(1+.035*rnd()));
  return {f,k:(1-r)*1.6,r,decay:r*r,a:level,coef:2*r*Math.cos(TAU*f/rate),y:0,prev:0};
 });
 let phase=.13*(rnd()+1),p2=.39*(rnd()+1),prior=0,prior2=0,period=1,open=.58,cycleAmp=1,cycle=0;
 let low=0,breathLow=0,breathHigh=0,body=0,slow=0,randomFlutter=0,crackle=0;
 const aBody=1-Math.exp(-TAU*Math.min(rate*.40,profile.f0*1.65)/rate),aLo=1-Math.exp(-TAU*62/rate);
 const aBreathLo=1-Math.exp(-TAU*(size==='small'?360:130)/rate),aBreathHi=1-Math.exp(-TAU*Math.min(rate*.42,size==='small'?6200:3600)/rate);
 for(let i=from;i<end;i++){
  const p=(i-from)/n,t=(i-from)/rate,rand=rnd();
  slow+=.00049*(rand-slow);randomFlutter+=.007*(rnd()-randomFlutter);
  const c=full?contour(profile.pitch,p):(.86+.25*Math.sin(Math.PI*p)-.30*p);
  const env=full?contour(profile.envelope,p):Math.sin(Math.PI*p)**.84;
  const flutter=1+.088*Math.sin(TAU*(size==='boss'?7.1:12.9)*t+.83*Math.sin(TAU*2.7*t))+.20*randomFlutter+.32*slow;
  const f=clamp(profile.f0*c*color*flutter*period*drift,23,rate*.12);
  phase+=f/rate;
  if(phase>=1){
   phase-=1;cycle++;
   // Irregular cycle length, open fraction and alternating partial collapse
   // create the non-periodic gravel of an animal growl; no perfect motor hum.
   period=1+profile.jitter*(.72*rnd()+.28*Math.sin(cycle*1.618));
   open=.53+.13*rnd();
   cycleAmp=(.76+.22*rnd())*(cycle%2?1:1-profile.sub*.62)*(cycle%5===0?.68:1);
  }
  p2+=f*(.501+.081*randomFlutter+.024*Math.sin(TAU*3.1*t))/rate;
  if(p2>=1)p2-=1;
  const g=glottal(phase,open),g2=glottal(p2,.47);const dp=clamp((g-prior)*rate/(Math.max(28,f)*5.5),-1.6,1.6),dp2=clamp((g2-prior2)*rate/(Math.max(28,f)*4.3),-1.6,1.6);prior=g;prior2=g2;
  low+=aLo*(rand-low);breathLow+=aBreathLo*(rand-breathLow);breathHigh+=aBreathHi*(rand-breathHigh);
  const turbulence=(breathHigh-breathLow)*(.46+.54*g);
  const breathNoise=(breathHigh-breathLow)*(.60+.25*Math.sin(TAU*4.3*t+.5*Math.sin(TAU*1.9*t))+.15*randomFlutter);
  crackle+=.028*(rnd()-crackle);
  const voice=dp*cycleAmp*(1+.21*crackle)+dp2*profile.sub*.52;
  const exc=voice*.68+turbulence*profile.rasp+breathNoise*.16;
  body+=aBody*(voice-body);
  // Jaw/throat cavities move slowly and independently; coefficient updates
  // are bounded and infrequent to keep a generated voice inexpensive.
  if((i-from)%40===0){
   const jaw=.84+.25*Math.sin(Math.PI*p)+.045*Math.sin(TAU*2.4*t)+.06*slow;
   for(let j=0;j<bands.length;j++){const b=bands[j],center=Math.min(rate*.43,b.f*(jaw+.045*Math.sin(TAU*(.83+j*.67)*t+j*.7)));b.coef=2*b.r*Math.cos(TAU*center/rate);}
  }
  let resonant=0;
  for(const b of bands){const y=b.coef*b.y-b.decay*b.prev+b.k*exc;b.prev=b.y;b.y=y;resonant+=b.a*y;}
  const grain=.80+.16*Math.sin(TAU*(size==='small'?17.2:7.8)*t+.60*Math.sin(TAU*3.3*t))+.12*crackle;
  const chest=(body*.67+low*.68)*profile.chest;
  const exhale=breathNoise*profile.breath*(full?.7:1.1);
  out[i]+=env*amp*grain*(Math.tanh(resonant*.91+voice*.12+chest*.66)+exhale);
 }
}
function alienCalls(out,rate,rnd,events,size,variationDrift){
 for(const [at,len,amp,color] of events||[])organicVocal(out,rate,rnd,{start:at,length:len,amp,size,color,drift:variationDrift});
}
function creatureCall(rate,rnd,size,variationDrift){
 const profile=CREATURE_PROFILES[size],out=new Float32Array(Math.round(rate*profile.duration));
 // Short intake at the beginning, variable vocal articulation, dust-laden
 // exhalation at the end. Nothing in this voice is electronically glissandoed.
 organicVocal(out,rate,rnd,{length:profile.duration,amp:1,size,full:true,drift:variationDrift});
 const d=profile.duration,small=size==='small';
 layerNoise(out,rate,rnd,[[.008,.19,.021,.10,small?380:90,small?5300:1700],[d*.30,.14,.038,.12,small?650:150,small?3800:2300],[d*.69,.33,.045,.15,small?420:80,small?5200:2100]],1);
 if(size==='boss'||size==='large')layerNoise(out,rate,rnd,[[d*.14,.25,.081,.31,28,270],[d*.43,.16,.053,.29,42,410]],1);
 // A little dry, short natural cavity/terrain response. No soundtrack.
 return finish(out,rate,.81,.033);
}
// Fictional transformation: one continuous, original nonverbal "ah" shout
// gradually changes vocal anatomy into the Martian creature. The human
// opening uses a broad open-vowel /a/ vocal tract; pressure, uneven breath
// and pitch breaks are organic rather than a sine or electronic glissando.
// Morphing the resonances and excitation continuously avoids splicing a
// separate voice or real recording. This is purely a game Foley effect.
function transformationScream(rate,rnd,drift){
 const duration=2.24,N=Math.round(rate*duration),out=new Float32Array(N);
 const pitch=[[0,.56],[.035,.85],[.07,1.34],[.14,1.14],[.24,1.22],[.36,.91],[.46,1.03],[.56,.68],[.66,.47],[.77,.35],[.90,.28],[1,.23]];
 const energy=[[0,0],[.012,.07],[.032,.22],[.062,.89],[.106,1],[.21,.86],[.31,.94],[.40,.73],[.49,.89],[.60,.79],[.72,.66],[.82,.50],[.93,.18],[1,0]];
 // Open human vowel, followed by broad, more cavernous alien chambers.
 const cavities=[
  [823,151,134,91,.76], [1270,200,348,155,.56],
  [2535,320,755,250,.39], [3500,590,1510,420,.17],
  [4230,720,2310,590,.09]
 ].map(([human,hbw,alien,abw,amp])=>({human,hbw,alien,abw,amp,r:0,k:0,decay:0,co:0,y:0,prev:0}));
 let phase=.18,p2=.37,prior=0,prior2=0,cycle=0,period=1,open=.55,cycleAmp=1,slow=0,grain=0,low=0,body=0,mid=0,high=0,air=0;
 const aLow=1-Math.exp(-TAU*65/rate),aBody=1-Math.exp(-TAU*190/rate),aMid=1-Math.exp(-TAU*430/rate),aHigh=1-Math.exp(-TAU*Math.min(rate*.43,5400)/rate),aAir=1-Math.exp(-TAU*Math.min(rate*.43,2900)/rate);
 for(let i=0;i<N;i++){
  const t=i/rate,p=i/N,m=clamp((t-.70)/.95,0,1),morph=m*m*(3-2*m);
  const x=rnd();slow+=.0012*(x-slow);grain+=.015*(rnd()-grain);
  const wiggle=1+(.022+.071*morph)*Math.sin(TAU*(6.1+.8*morph)*t+.7*Math.sin(TAU*2.7*t))+.07*grain+.13*slow;
  const f=clamp(242*contour(pitch,p)*drift*wiggle*period,39,rate*.14);
  phase+=f/rate;
  if(phase>=1){
   phase-=1;cycle++;
   const jitter=.055+.32*morph;
   period=1+jitter*(.7*rnd()+.3*Math.sin(cycle*1.618));
   open=.53+.08*rnd()+.08*morph*rnd();
   cycleAmp=(.86+.13*rnd())*(cycle%2?1:1-.63*morph)*(cycle%7===0?1-.40*morph:1);
  }
  p2+=f*(.501+.025*Math.sin(TAU*2.2*t)+.06*grain*morph)/rate;if(p2>=1)p2-=1;
  const pulse=glottal(phase,open),sub=glottal(p2,.48),dp=clamp((pulse-prior)*rate/(f*4.8),-1.6,1.6),dp2=clamp((sub-prior2)*rate/(f*4.1),-1.6,1.6);prior=pulse;prior2=sub;
  low+=aLow*(x-low);mid+=aMid*(x-mid);high+=aHigh*(x-high);air+=aAir*(rnd()-air);
  const breath=(high-mid)*(.42+.58*pulse),hiss=(high-air)*.20;
  const source=dp*cycleAmp*.81+dp2*.48*morph+breath*(.24+.52*morph)+hiss;
  body+=aBody*(source-body);
  if(i%32===0){
   const jaw=.96+.072*Math.sin(TAU*2.1*t)+.045*slow;
   for(let j=0;j<cavities.length;j++){
    const c=cavities[j],freq=(c.human+(c.alien-c.human)*morph)*jaw*(1+.025*Math.sin(TAU*(.89+j*.47)*t+j*.9));
    const bw=c.hbw+(c.abw-c.hbw)*morph,r=Math.exp(-Math.PI*bw/rate);
    c.r=r;c.k=(1-r)*1.8;c.decay=r*r;c.co=2*r*Math.cos(TAU*Math.min(rate*.42,freq)/rate);
   }
  }
  let vocal=0;for(const c of cavities){const y=c.co*c.y-c.decay*c.prev+c.k*source;c.prev=c.y;c.y=y;vocal+=c.amp*y;}
  const breathGrain=1+.09*Math.sin(TAU*(5.2+3.1*morph)*t+.47*Math.sin(TAU*1.7*t))+.11*grain;
  const env=contour(energy,p);
  out[i]=(Math.tanh(1.12*vocal+.12*source+.59*morph*body+.22*morph*low)+breath*(.27+.14*morph))*env*breathGrain;
 }
 // A short organic tail is mixed into the same continuous scream; no gore,
 // no sample, speech or musical content. The chest rumble fades in gently.
 organicVocal(out,rate,rnd,{start:1.04,length:1.19,amp:.25,size:'boss',color:.93,full:true,drift});
 layerNoise(out,rate,rnd,[[.008,.24,.009,.046,240,4800],[.74,.19,.018,.13,220,3500],[1.12,.32,.060,.24,42,1100],[1.60,.19,.024,.20,85,2200]],1);
 return finish(out,rate,.81,.065);
}
/** Original Mars Foley; a small throat/body palette represents alien scales. */
export function synthMarsFX(kind,sampleRate=48000,variation=0,size='medium'){
 const voice=MARS_VOICES[kind],shape=MARS_SHAPES[kind];
 if(!voice||(!shape&&kind!=='call'&&kind!=='mars-finale-scream'))return new Float32Array(0);
 const actor=MARS_PLAYER.has(kind)?'medium':(MARS_SIZES[size]?size:'medium'),rate=sampleSpec(sampleRate);
 const v=Math.max(0,Math.floor(Number(variation)||0))%VARIATIONS;
 const seed=(kind+actor).split('').reduce((h,ch)=>Math.imul(h^ch.charCodeAt(0),100003),0x6ba05a91)+(v+1)*7919;
 const rnd=random(seed),variant=1+(v-1.5)*.032+.014*rnd(),drift=MARS_SIZES[actor].pitch*variant;
 if(kind==='call')return creatureCall(rate,rnd,actor,variant);
 if(kind==='mars-finale-scream')return transformationScream(rate,rnd,variant);
 const out=new Float32Array(Math.round(voice[0]*rate));
 layerNoise(out,rate,rnd,shape.air,drift);modes(out,rate,rnd,shape.ring,drift);
 grains(out,rate,rnd,shape.grains,drift);wind(out,rate,rnd,shape.whoosh);motorGlides(out,rate,rnd,shape.slides,drift);alienCalls(out,rate,rnd,BIO_CALLS[kind],actor,variant);
 if(actor==='boss'&&!MARS_PLAYER.has(kind)){
  // The boss has a large chest cavity, deep irregular call and dust-laden
  // movement, not metallic ringing or a motor. A bounded body response
  // distinguishes its scale even when sounds play at the same distance.
  const length=Math.min(voice[0]*.78,.53);
  modes(out,rate,rnd,[[.012,.21,.10,53],[.041,.12,.12,87]],1);
  alienCalls(out,rate,rnd,[[.005,length,.18,.59]],'boss',variant);
  layerNoise(out,rate,rnd,[[.012,.22,.017,.13,45,570]],1);
 }
 return finish(out,rate,.79,.016);
}
/** Boot compression and loose stone on Mars: dry crunch, no plate ringing. */
export function synthMarsFootstep(sampleRate=48000,variation=0){
 const rate=sampleSpec(sampleRate),out=new Float32Array(Math.round(rate*.245)),rnd=random(0xe5546ca3+(variation+1)*0x26aa),drift=1+(variation-2)*.028+.013*rnd();
 const shift=.055+.010*rnd();
 layerNoise(out,rate,rnd,[[0,.69,.008,.035,67,1300],[.004,.43,.008,.044,39,650],[.008,.40,.002,.021,850,4400],[shift,.52,.008,.041,160,2200],[shift+.034,.28,.004,.031,1100,4900],[.127,.18,.005,.025,550,3000]],drift);
 modes(out,rate,rnd,[[.005,.23,.031,91],[.012,.08,.028,177]],drift);
 grains(out,rate,rnd,[.007,.186,.007,540,5000,30,.31],drift);
 wind(out,rate,rnd,[.076,.134,.24,380,4000]);
 return finish(out,rate,.73,.011);
}
function finish(out,rate,peak=.76,space=.085){
 // A short colored room response, not an echoing loop. Use unmodified
 // prior samples so the tail remains bounded and predictable.
 if(space>0){const dry=out.slice();const a=Math.round(rate*.031),b=Math.round(rate*.057);let dark=0;
  for(let i=a;i<out.length;i++){dark+=.16*(dry[i-a]-dark);out[i]+=space*dark+(i>=b?space*.46*dry[i-b]:0);}
 }
 let max=0;for(let i=0;i<out.length;i++){const trim=clamp(i/(rate*.0008),0,1)*clamp((out.length-i-1)/(rate*.019),0,1);out[i]*=trim;max=Math.max(max,Math.abs(out[i]));}
 const gain=Math.min(6,peak/Math.max(.0001,max));for(let i=0;i<out.length;i++)out[i]*=gain;
 return out;
}
/** Original sound textures generated once per deterministic cached variant. */
export function synthFX(kind,sampleRate=48000,variation=0){
 if(!VOICES[kind])return new Float32Array(0);
 const rate=sampleSpec(sampleRate),out=new Float32Array(Math.round(VOICES[kind][0]*rate)),p=SHAPES[kind],rnd=random(kind.split('').reduce((h,ch)=>Math.imul(h^ch.charCodeAt(0),100003),0x1981c73)+(variation+1)*7919);
 const drift=1+(variation-(VARIATIONS-1)/2)*.025+.015*rnd();
 layerNoise(out,rate,rnd,p.air,drift);modes(out,rate,rnd,p.ring,drift);grains(out,rate,rnd,p.grains,drift);wind(out,rate,rnd,p.whoosh);
 return finish(out,rate,.81,kind==='sky-impact'?.23:kind==='reload'?0.047:.095);
}
export function synthFootstep(surface,sampleRate=48000,variation=0){
 if(surface==='mars')return synthMarsFootstep(sampleRate,variation);
 const metal=surface==='metal',rate=sampleSpec(sampleRate),out=new Float32Array(Math.round(rate*(metal?.225:.19))),rnd=random((metal?0x9ca873:0x5c82a1)+(variation+1)*0x2231),drift=1+(variation-2)*.022+.012*rnd();
 const shift=.033+.007*rnd(),puff=metal?[[0,.84,.0018,.015,360,4800],[.006,.54,.003,.019,37,600],[shift,.39,.0025,.026,360,3200]]:[[0,.80,.004,.041,85,1550],[.004,.46,.004,.034,34,720],[shift,.48,.003,.027,180,2900],[shift+.028,.27,.005,.022,350,2400]];
 layerNoise(out,rate,rnd,puff,drift);
 modes(out,rate,rnd,metal?[[.002,.25,.034,86],[.004,.25,.073,346],[.008,.15,.068,541],[.004,.105,.047,782],[.009,.10,.054,1297],[.010,.061,.031,2164],[shift,.13,.049,467],[shift,.04,.025,1559]]:[[.002,.22,.031,75],[.013,.09,.026,151]],drift);
 grains(out,rate,rnd,metal?[.012,.058,.005,800,3500,7,.18]:[.005,.135,.009,210,2700,17,.24],drift);
 return finish(out,rate,metal?.73:.72,metal?.11:.027);
}
export function synthSurfaceImpact(kind,sampleRate=48000,variation=0){
 const rate=sampleSpec(sampleRate),metal=kind==='metal',out=new Float32Array(Math.round(rate*(metal?.24:.19))),rnd=random((metal?174491:74421)+(variation+1)*613),drift=1+(variation-1.5)*.043+.015*rnd(),delay=.040+.012*rnd();
 layerNoise(out,rate,rnd,metal?[[0,.83,.0011,.009,400,6000],[.004,.24,.002,.026,200,2200],[delay,.40,.001,.017,450,7000]]:[[0,.89,.002,.029,170,2700],[.005,.42,.004,.040,40,1200],[delay,.26,.002,.020,310,3800]],drift);
 if(metal)modes(out,rate,rnd,[[0,.26,.052,1009],[.005,.20,.044,1659],[.004,.10,.043,2543],[delay,.14,.033,1297],[delay,.08,.031,2071]],drift);
 else modes(out,rate,rnd,[[.004,.23,.036,115]],drift);
 grains(out,rate,rnd,[.009,.104,.007,metal?1500:260,metal?7600:4300,metal?8:15,.22],drift);
 return finish(out,rate,.77,metal?.09:.022);
}
// Non-musical original loop: motor harmonic hum under dry, repeating metal rollers.
// A seamless deterministic period and quiet taper at the seam prevent a click.
export function synthAirlockMotor(sampleRate=48000){
 const rate=sampleSpec(sampleRate),out=new Float32Array(Math.round(rate*.8)),rnd=random(0xe0706767);
 let low=0,mid=0,hi=0;const len=out.length,a=1-Math.exp(-TAU*150/rate),b=1-Math.exp(-TAU*970/rate),c=1-Math.exp(-TAU*3300/rate);
 for(let i=0;i<len;i++){
  const p=i/len,tick=(p*8)%1,n=rnd();low+=a*(n-low);mid+=b*(n-mid);hi+=c*(n-hi);
  const wobble=.82+.18*Math.cos(TAU*4*p),motor=.27*Math.sin(TAU*50*p)+.14*Math.sin(TAU*100*p+.21*Math.sin(TAU*4*p))+.08*Math.sin(TAU*150*p)+.04*Math.sin(TAU*200*p);
  const rollers=Math.sin(Math.PI*tick)**.6*Math.exp(-tick*5.5),friction=(mid-low)*.38+(hi-mid)*(.15+.45*rollers);
  const seam=clamp(Math.min(i,len-1-i)/(rate*.004),0,1);out[i]=(motor*wobble+low*.18+friction)*seam;
 }
 return finish(out,rate,.73,0);
}
export class FX{
 constructor(){this.ctx=null;this.muted=false;this.stepBanks=null;this.stepSerial=0;this.stepSources=new Set();this.eventSources=new Set();this.eventBank=new Map();this.eventSerial=new Map();this.contactBank=null;this.contactSerial=0;this.master=null;this.masterContext=null;this.nodeDispose=new Map();this.airlockMotor=null;this.airlockMotorBank=null;this.marsSources=new Set();this.marsMovementSources=new Set();this.marsBank=new Map();this.marsPrepared=new Map();this.marsSerial=new Map();this.marsLast=new Map();this.marsContext=null;}
 unlock(){if(this.muted)return;try{const A=window.AudioContext||window.webkitAudioContext;if(!A)return;this.ctx||=new A();if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{});}catch{}}
 toggle(){this.muted=!this.muted;if(this.muted){this.stopFootsteps();this.stopSources(this.eventSources);this.stopAirlockMotor();this.stopMarsSounds();}else this.unlock();return this.muted}
 stopSources(pool){for(const node of [...pool]){try{node.stop();}catch{}this.nodeDispose.get(node)?.();}pool.clear();}
 stopFootsteps(){this.stopSources(this.stepSources);}
 /** Explicit stop: only Mars cues/inspection, no unrelated stock lunar SFX. */
 stopMarsSounds(){this.stopSources(this.marsSources);this.stopSources(this.marsMovementSources);this.marsLast.clear();}
 output(){
  const c=this.ctx;if(this.masterContext!==c){this.masterContext=c;this.master=null;this.eventBank.clear();
   // A conservative hard knee on overlapping waves keeps short details clear.
   if(typeof c.createDynamicsCompressor==='function'){
    const limiter=c.createDynamicsCompressor();limiter.threshold.value=-8;limiter.knee.value=7;limiter.ratio.value=8;limiter.attack.value=.002;limiter.release.value=.086;limiter.connect(c.destination);this.master=limiter;
   }else this.master=c.destination;
  }return this.master;
 }
 buffer(samples){const c=this.ctx,b=c.createBuffer(1,samples.length,c.sampleRate||48000);b.getChannelData(0).set(samples);return b;}
 start(buffer,pool,{level=1,delay=0,speed=1,side=0}={}){
  const c=this.ctx;if(!buffer||pool.size>=MAX_VOICES)return false;
  const node=c.createBufferSource(),g=c.createGain();node.buffer=buffer;g.gain.value=level;node.playbackRate.value=speed;node.connect(g);
  let pan=null;if(side&&typeof c.createStereoPanner==='function'){pan=c.createStereoPanner();pan.pan.value=side;g.connect(pan);pan.connect(this.output());}else g.connect(this.output());
  const dispose=()=>{pool.delete(node);this.nodeDispose.delete(node);try{node.disconnect();g.disconnect();pan?.disconnect();}catch{}};
  node.onended=dispose;pool.add(node);this.nodeDispose.set(node,dispose);
  try{node.start(c.currentTime+delay);}catch{dispose();return false;}return true;
 }
 stopAirlockMotor(){
  const m=this.airlockMotor;if(!m)return;this.airlockMotor=null;
  try{m.node.stop();}catch{}try{m.node.disconnect();m.gain.disconnect();}catch{}
 }
 /** Motor follows the currently simulated shutter position, not wall-clock timers. */
 airlockMotion(active,progress=0){
  if(!active||!this.ready()){this.stopAirlockMotor();return false;}
  try{
   const c=this.ctx,p=clamp(Number(progress)||0,0,1);
   if(this.airlockMotor&&this.airlockMotor.ctx!==c)this.stopAirlockMotor();
   if(!this.airlockMotor){
    if(this.airlockMotorBank?.ctx!==c)this.airlockMotorBank={ctx:c,buffer:this.buffer(synthAirlockMotor(c.sampleRate))};
    const node=c.createBufferSource(),gain=c.createGain();node.buffer=this.airlockMotorBank.buffer;node.loop=true;node.connect(gain);gain.connect(this.output());gain.gain.value=0;
    this.airlockMotor={ctx:c,node,gain};
    node.start(c.currentTime,(p*.37)%node.buffer.duration);
   }
   const m=this.airlockMotor,speed=.78+.22*Math.sin(Math.PI*p)+p*.04,level=.19+.10*Math.sin(Math.PI*p);
   m.node.playbackRate.setTargetAtTime(speed,c.currentTime,.028);m.gain.gain.setTargetAtTime(level,c.currentTime,.022);return true;
  }catch{this.stopAirlockMotor();return false;}
 }
 ready(){return !this.muted&&!!this.ctx&&this.ctx.state==='running';}
 footstep(surface,{sprint=false,landing=false,side=0}={}){
  if(!this.ready()||(surface!=='metal'&&surface!=='lunar'&&surface!=='mars'))return false;
  try{
   const c=this.ctx,rate=c.sampleRate||48000;if(!this.stepBanks||this.stepBanks.ctx!==c)this.stepBanks={ctx:c,metal:[],lunar:[],mars:[]};
   const i=this.stepSerial++%5,v=this.stepBanks[surface];v[i]||=this.buffer(synthFootstep(surface,rate,i));
   return this.start(v[i],this.stepSources,{level:(surface==='metal'?.19:surface==='mars'?.20:.17)*(landing?1.18:sprint?1.08:1),speed:(sprint?1.045:landing?.92:1)*(1+(i-2)*.013),side:side===-1?-.10:side===1?.10:0});
  }catch{return false;}
 }
 /** Contact sounds shared by the fictional pulse and katana visuals. */
 surfaceImpact(kind,distance=1){
  if(!this.ready()||(kind!=='metal'&&kind!=='lunar'))return false;
  try{
   const c=this.ctx,rate=c.sampleRate||48000;
   if(!this.contactBank||this.contactBank.ctx!==c)this.contactBank={ctx:c,variants:{metal:[],lunar:[]}};
   const i=this.contactSerial++%VARIATIONS,variants=this.contactBank.variants[kind];
   variants[i]||=this.buffer(synthSurfaceImpact(kind,rate,i));this.contactBank[kind]=variants[i];
   return this.start(variants[i],this.stepSources,{level:(kind==='metal'?.19:.23)/(1+.055*Math.max(0,Number(distance)||0)),delay:.023,speed:1+(i-1.5)*.012});
  }catch{return false;}
 }
 /** Position is presentation only. Distance smooths volume, with far-off
  * quiet movement skipped before synthesis. No catch-up playback on pause. */
 marsEvent(kind,{size='medium',distance=0,side=0}={}){
  if(!MARS_VOICES[kind]||MARS_PLAYER.has(kind)||!this.ready())return false;
  const d=Number(distance),pan=Number(side);
  if(!Number.isFinite(d)||!Number.isFinite(pan)||d<0||d>(kind==='move'?27:kind==='call'?49:64))return false;
  return this.marsPlay(kind,{size,distance:d,side:clamp(pan,-1,1)});
 }
 marsPlay(kind,{size='medium',distance=0,side=0}={}){
  if(!MARS_VOICES[kind]||!this.ready())return false;
  try{
   const c=this.ctx,rate=c.sampleRate||48000,player=MARS_PLAYER.has(kind),actor=player?'medium':(MARS_SIZES[size]?size:'medium'),moving=kind==='move';
   if(this.marsContext!==c){this.stopMarsSounds();this.marsContext=c;this.marsBank.clear();this.marsPrepared.clear();this.marsSerial.clear();}
   const pool=moving?this.marsMovementSources:this.marsSources;
   if(this.marsSources.size+this.marsMovementSources.size>=MARS_MAX_VOICES||moving&&pool.size>=MARS_MAX_MOVES)return false;
   // At most a few movement/breath cues in a crowded scene; do not let per-frame
   // callers generate footsteps, or stack dozens of identical laser sounds.
   const lastKey=kind+'|'+actor,now=c.currentTime,interval=kind==='mars-finale-scream'?2.5:kind==='call'?2.8:moving?.105:player?.025:.043;
   if(now-(this.marsLast.get(lastKey)??-Infinity)<interval||kind==='call'&&now-(this.marsLast.get('call|all')??-Infinity)<.38)return false;
   const i=(this.marsSerial.get(lastKey)||0)%VARIATIONS,key=lastKey+'|'+i;
   let buffer=this.marsBank.get(key);
   if(buffer){this.marsBank.delete(key);this.marsBank.set(key,buffer);}
   else if(this.marsPrepared.has(key)){buffer=this.marsPrepared.get(key);this.marsPrepared.delete(key);this.marsBank.set(key,buffer);if(this.marsBank.size>MARS_MAX_CACHE)this.marsBank.delete(this.marsBank.keys().next().value);}
   else{
    buffer=this.buffer(synthMarsFX(kind,rate,i,actor));this.marsBank.set(key,buffer);
    if(this.marsBank.size>MARS_MAX_CACHE)this.marsBank.delete(this.marsBank.keys().next().value);
   }
   const sizeLevel=player?1:MARS_SIZES[actor].level,fade=player?1:1/(1+.075*distance+.004*distance*distance);
   const played=this.start(buffer,pool,{level:MARS_VOICES[kind][1]*sizeLevel*fade,speed:1+(i-1.5)*.012,side:player?0:side});
   if(played){this.marsSerial.set(lastKey,i+1);this.marsLast.set(lastKey,now);if(kind==='call')this.marsLast.set('call|all',now);}
   return played;
  }catch{return false;}
 }
 /** Prepare the next existing one-shot without starting any source.
  * Called off the medical input path, after the user unlocked audio. */
 prewarm(kind){
  if(!this.ready()||!VOICES[kind])return false;
  try{
   this.output();const c=this.ctx,rate=c.sampleRate||48000,i=(this.eventSerial.get(kind)||0)%VARIATIONS;
   if(!this.eventBank.has(kind))this.eventBank.set(kind,[]);
   const bank=this.eventBank.get(kind);bank[i]||=this.buffer(synthFX(kind,rate,i));return true;
  }catch{return false;}
 }
 /** Prepare ordinary Mars and finale's exact existing buffers on one worker; no playback,
  * no AudioContext creation, no serial changes and no effect changes.
  * A bounded one-job-per-idle fallback keeps unsupported browsers working. */
 queueFinalePrewarm(phase='boss'){
  const c=this.ctx;if(!c||!this.ready())return false;
  phase=phase==='encounter'?'encounter':'boss';
  if(this.finaleWarm?.ctx===c&&this.finaleWarm.pending>0){if(this.finaleWarm.phase!==phase)this.finaleWarm.nextPhase=phase;return true;}
  try{
   this.output();
   if(this.marsContext!==c){this.stopMarsSounds();this.marsContext=c;this.marsBank.clear();this.marsPrepared.clear();this.marsSerial.clear();}
   // The prepared bank is separate from the played LRU. Warming an
   // encounter cannot evict a currently hot cue or change its serial.
   if(phase==='boss'){
    for(const key of this.marsPrepared.keys())if(/\|(small|medium|large)\|/.test(key)&&!key.startsWith('mars-finale-scream|'))this.marsPrepared.delete(key);
   }else{
    for(const key of this.marsPrepared.keys())if(key.includes('|boss|')&&!/^(hit|shutdown|call)\|/.test(key))this.marsPrepared.delete(key);
   }
   const jobs=[],rate=c.sampleRate||48000;
   const stock=kind=>{const i=(this.eventSerial.get(kind)||0)%VARIATIONS;if(!this.eventBank.get(kind)?.[i])jobs.push({kind,i,stock:true});};
   const mars=(kind,size,i=(this.marsSerial.get(kind+'|'+size)||0)%VARIATIONS)=>{const key=kind+'|'+size+'|'+i;if(!this.marsBank.has(key)&&!this.marsPrepared.has(key)&&!jobs.some(j=>j.key===key))jobs.push({kind,size,i,key});};
   const all=(kind,size)=>{for(let i=0;i<VARIATIONS;i++)mars(kind,size,i);};
   const upcoming=(kind,size,count=1)=>{const start=(this.marsSerial.get(kind+'|'+size)||0)%VARIATIONS;for(let i=0;i<count;i++)mars(kind,size,(start+i)%VARIATIONS);};
   if(phase==='encounter'){
    // Exact real roster: small tentacle, medium sphere, large eye beam.
    // Prioritize first attack cues before movement/impact variants.
    for(const [kind,size] of [['orb-charge','medium'],['orb-release','medium'],['laser-charge','large'],['laser-release','large'],['tentacle','small']])all(kind,size);
    for(const size of ['small','medium','large']){
     upcoming('call',size);all('move',size);all('hit',size);upcoming('shutdown',size,size==='small'?2:1);upcoming('collapse',size,size==='small'?2:1);
    }
   }else{
    for(const kind of ['move','tentacle','orb-charge','orb-release','laser-charge','laser-release','hit','grab','slam'])all(kind,'boss');
    upcoming('collapse','boss');
   }
   all('hit','boss');upcoming('shutdown','boss');upcoming('call','boss');upcoming('mars-finale-scream','medium');
   for(const kind of ['ultimate-start','sky-pulse','sky-impact'])stock(kind);
   if(!jobs.length){this.finaleWarm={ctx:c,pending:0,phase};return true;}
   const task={ctx:c,pending:jobs.length,phase,nextPhase:null,worker:null,url:null,done:new Set()};this.finaleWarm=task;
   const accept=(index,samples)=>{if(this.ctx!==c||this.finaleWarm!==task||task.done.has(index))return;const j=jobs[index];if(!j)return;
    try{if(j.stock){if(!this.eventBank.has(j.kind))this.eventBank.set(j.kind,[]);const bank=this.eventBank.get(j.kind);bank[j.i]||=this.buffer(samples);}
    else if(!this.marsBank.has(j.key)&&!this.marsPrepared.has(j.key)&&this.marsPrepared.size<MARS_PREPARED_MAX){this.marsPrepared.set(j.key,this.buffer(samples));}}catch{}
    task.done.add(index);task.pending--;
   };
   const release=()=>{try{task.worker?.terminate();}catch{}if(task.url)URL.revokeObjectURL(task.url);task.worker=null;task.url=null;};
   const finish=()=>{release();if(this.ctx===c&&this.finaleWarm===task&&task.nextPhase)setTimeout(()=>{if(this.finaleWarm===task)this.queueFinalePrewarm(task.nextPhase);},0);};
   let fallbackStarted=false;
   const fallback=()=>{if(fallbackStarted)return;fallbackStarted=true;release();let i=0;
    const schedule=()=>{if(task.pending<=0){finish();return;}if(this.ctx!==c||this.finaleWarm!==task)return;if(typeof requestIdleCallback==='function')requestIdleCallback(next);else setTimeout(next,55);};
    const next=()=>{if(this.ctx!==c||this.finaleWarm!==task)return;while(i<jobs.length&&task.done.has(i))i++;if(i>=jobs.length)return;const j=jobs[i],index=i++;try{accept(index,j.stock?synthFX(j.kind,rate,j.i):synthMarsFX(j.kind,rate,j.i,j.size));}catch{task.done.add(index);task.pending--;}schedule();};schedule();
   };
   try{
    if(typeof Worker==='undefined'||typeof Blob==='undefined')throw Error('worker unavailable');
    const code='import {synthFX,synthMarsFX} from '+JSON.stringify(import.meta.url)+';self.onmessage=e=>{const {jobs,rate}=e.data;for(let i=0;i<jobs.length;i++){const j=jobs[i],pcm=j.stock?synthFX(j.kind,rate,j.i):synthMarsFX(j.kind,rate,j.i,j.size);self.postMessage({i,pcm},[pcm.buffer]);}};';
    task.url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));task.worker=new Worker(task.url,{type:'module'});
    task.worker.onmessage=e=>{accept(e.data?.i,e.data?.pcm);if(task.pending<=0)finish();else if(this.ctx!==c)release();};task.worker.onerror=e=>{e.preventDefault?.();fallback();};task.worker.onmessageerror=fallback;task.worker.postMessage({jobs,rate});
   }catch{fallback();}
   return true;
  }catch{return false;}
 }
 play(kind){
  if(MARS_PLAYER.has(kind))return this.marsPlay(kind);
  if(!this.ready()||!VOICES[kind])return false;
  try{
   this.output();const c=this.ctx,rate=c.sampleRate||48000,i=(this.eventSerial.get(kind)||0)%VARIATIONS;this.eventSerial.set(kind,i+1);
   if(!this.eventBank.has(kind))this.eventBank.set(kind,[]);
   const bank=this.eventBank.get(kind);bank[i]||=this.buffer(synthFX(kind,rate,i));
   return this.start(bank[i],this.eventSources,{level:VOICES[kind][1],speed:1+(i-1.5)*.012});
  }catch{return false;}
 }
}
