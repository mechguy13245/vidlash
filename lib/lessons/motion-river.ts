import { circle, group, label, line, opacity, path, rect, repeat } from "./art-tools";
import { captionPages } from "./captions";
import type { Cue } from "./media-speech";
import { riverSequence } from "./river-story";
import type { Lesson } from "./types";

const night = "#122338", edge = "#16263b", brass = "#ffc776", foam = "#bbfff4", coral = "#fc704d";
const ease = (t: number) => { const x = Math.max(0, Math.min(1, t)); return x*x*(3-2*x); };
const paint = (id: string, top: string, bottom: string) =>
  `<linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient>`;
const defs = "<defs>" + paint("sky", "#344d83", "#ffa574") + paint("lake", "#43e6df", "#106794") +
  paint("deep","#1c94b1","#092844") + paint("brick","#ff9968","#9c4341") +
  '<radialGradient id="glow"><stop stop-color="#fffbb2"/><stop offset="1" stop-color="#ffc355" stop-opacity="0"/></radialGradient></defs>';

function pines(count: number, y: number, color: string) {
  return repeat(count, i => group(path("M-52 0L-24 -52H-42L-16 -104H-30L0 -191L32 -104H16L43 -52H25L53 0Z",color),
    i*1100/count, y, .45+((i*43)%91)/100));
}
const valley = rect(0,0,1080,1396,0,"url(#sky)") +
  circle(754,324,270,"url(#glow)") + circle(754,324,101,"#ffe1a0") +
  path("M0 466L297 111L600 448L713 377L1001 184L1080 302V790H0Z","#685d81") +
  path("M297 111L407 421L309 336L272 387L167 270Z M1001 184L933 376L869 356L809 410Z","#f7d5c7") +
  path("M0 486L186 312L447 562L615 459L703 518L1080 339V790H0Z","#3a536b") +
  pines(27,690,"#284359") + pines(16,821,"#173549") +
  path("M0 552Q237 619 448 879L626 858L757 822H1080V1396H0Z","#183044") +
  path("M0 1147L369 1155L692 1078L1080 982V1396H0Z","url(#deep)");
const house = rect(691,647,303,191,4,"url(#brick)",edge,9) +
  repeat(7,i=>line("M698 "+(676+i*24)+"h290","#974348",4)) +
  rect(905,447,48,140,3,night) +
  path("M643 672L845 468L1045 672Z","#ed8858",edge,10) +
  line("M638 674L845 459L1051 674",night,37) + line("M635 661L845 447L1056 662","#ffe0c1",10) +
  circle(845,596,32,night) + rect(761,682,169,126,6,night,"#ffca87",10) +
  path("M615 834H1080V1009L904 1074L698 1010Z","#274356") +
  line("M618 836H1080","#6da891",20);
function cabin(lit: number) {
  return house + opacity(lit,circle(845,752,262,"url(#glow)") + rect(763,684,165,122,3,"#fff598") +
    path("M767 806L695 840H1010L924 806Z","#ffc46c")) + line("M845 684V807M766 747H927",night,9);
}
const rotor = circle(0,0,151,night,brass,10) + repeat(10,i=>group(
  path("M-12 -33Q-80 -82 -43 -127L17 -135Q-18 -75 15 -37Z","#df7143",brass,5),0,0,1,36*i)) +
  circle(0,0,43,brass,night,7)+circle(0,0,18,night);
function ribbon(d: string, width: number, f: number, flow: number) {
  return line(d,edge,width+28)+line(d,"#7e96a4",width+13)+line(d,"#15405c",width) +
    opacity(flow,line(d,"#18bace",width-3)+
      `<path d="${d}" stroke="${foam}" stroke-width="${width*.24}" stroke-linecap="round" stroke-dasharray="32 58" stroke-dashoffset="${-f*7}" fill="none"/>`);
}
function pool(f: number, height: number, gate: number) {
  const y = 1027-465*height;
  return path(`M0 ${y}H302V1185H0Z`,"url(#lake)") +
    repeat(9,i=>line(`M${(i*97+f*1.8)%260} ${y+16+i*13}h23`,foam,4)) +
    path(`M289 ${y-37}H368L454 1164H286Z`,"#a5b7ba",night,9)+
    path(`M325 ${y-28}H363L437 1154H346Z`,"#597487") +
    ribbon("M225 843H330Q365 843 395 878L486 972",57,f,gate) +
    group(rect(-15,-111,30,142,5,coral,edge,7)+line("M-32 -111H32",brass,13),324,849-90*gate);
}
function stream(f: number) {
  return repeat(25,i=>{
    const x=(f*(3+i%5)+i*209)%1220-135;
    return line(`M${x} ${1190+(i*43)%200}q21 -12 42 0t42 0`, i%3?"#52bfce":foam,5+i%4);
  }) + repeat(6,i=>group(path("M-54 0L-37 -36L8 -55L49 -21L62 0Z",night)+line("M-40 -30L4 -52L36 -30","#71858f",6),i*231,1378-i%2*66));
}
function generator(f: number, voltage: number) {
  const angle = f*2.8;
  const field = repeat(5,i=>opacity(.7,line(`M-130 0C-315 ${-55-i*75} 315 ${-55-i*75} 130 0C315 ${55+i*75} -315 ${55+i*75} -130 0`,foam,4)));
  const coils = repeat(2,i=>group(rect(-54,-166,108,332,27,"#56687b",edge,8)+
    repeat(11,j=>rect(-76,-139+j*26,152,19,9,"#f38a46","#ffcf83",4)),i?354:-354));
  return rect(0,0,1080,1396,0,night) + label("Inside the generator",540,174,920,64,"#ffe8b3") +
    group(circle(0,0,473,"#213d54","#507489",16) +
      repeat(18,i=>group(circle(0,-445,11,"#adc3c8"),0,0,1,20*i)) +
      group(field + rect(-152,-47,304,94,10,coral) + rect(0,-47,152,94,8,"#4895cd")+
        label("N",-103,0,63,48)+label("S",103,0,63,48)+circle(0,0,36,brass,night,9),0,0,1,angle) + coils,540,711)+
    opacity(voltage, label("Voltage",244,1264,330,56,brass) +
      line("M449 1264H959","#71899b",4) + line("M"+Array.from({length:78},(_,i)=>
        (449+i*6.5)+" "+(1264-55*Math.sin(i*.16-angle*Math.PI/180))).join("L"),brass,8));
}
type Clock = {frames:number; words?:Cue[]; cues:Cue[]};
export function riverFilm(lesson: Lesson, voices: Clock[]) {
  if (!riverSequence(lesson)) return;
  const short = voices.length === 5;
  let total = 0;
  const starts = voices.map(v=>{ const offset=total; total+=v.frames; return offset; });
  const tokens = voices.map(v => v.words?.length ? v.words : captionPages(v,"classic").flatMap(p=>p.tokens));
  const cue = (i:number,re:RegExp,fallback:number) => starts[i]+
    (tokens[i].find(w=>re.test(w.text))?.start ?? voices[i].frames*fallback);
  const drop=cue(0,/wheel/i,.35), build=cue(1,/dam/i,.32), open=cue(1,/open/i,.68);
  const spin=cue(2,/spin/i,.23), connect=cue(4,/connect/i,.02), on=cue(4,/lights|glows/i,.46);
  const close=short?total+1:cue(4,/shut/i,.78), reopen=short?total+2:cue(5,/open/i,.29);
  const shaft=cue(3,/shaft|magnet/i,.12);
  return voices.map((_,i)=>(frame:number)=>{
    const f=starts[i]+frame;
    const go=(start:number,n=24)=>ease((f-start)/n);
    const inside=go(shaft,16)*(1-go(connect-14,14));
    const interior=inside?generator(f,go(cue(3,/voltage/i,.7)-10)): "";
    if(inside===1)return defs+interior;
    const gate=go(open)*(1-go(close))+go(reopen);
    const lit=go(on-8,14)*(1-go(close+55,18))+go(reopen+22,16);
    const angle= Math.min(Math.max(f-drop,0),spin-drop)*.32 +
      (Math.max(0,f-spin)-Math.max(0,f-close-30)+Math.max(0,f-reopen-8))*6.2;
    const wheelY=1075-566*(1-go(drop-12,31));
    // Pull back to expose the upstream drop, cut inside the same shaft, then
    // return to the cabin. Keep the whole window and wheel inside the frame.
    const pullback = 1-go(-13,drop+53);
    const upstream = go(drop+40,59)*(1-go(build-20,68));
    const detail = go(open+9,58)*(1-go(shaft-100,73));
    const answer = go(on-42,49)*(1-go(close-28,58));
    const end = go(reopen+39,99);
    const zoom = 1 + .41*pullback + .17*upstream + .23*detail + .17*answer + .16*end;
    const x = -(zoom-1)*(857-502*upstream-109*detail);
    const water=opacity(go(build-17,35),pool(f,go(build,56),gate)) +
      opacity(1-go(build-17,35),path("M0 1045Q299 1092 575 1186L0 1232Z","url(#lake)")+
        repeat(11,j=>line(`M${(j*39+f*4)%445} ${1117+j*7}h45`,foam,5)));
    const shaftLine = line("M533 1074H779","#9fa7b4",32)+rect(723,997,186,154,24,"#596e85",night,9)+
      repeat(5,j=>line(`M${754+j*26} 1030v75`,brass,9));
    const wires=line("M812 997V879H833V810M849 997V909H870V810",lit>.5?brass:night,10);
    const clouds = repeat(3,j=>group(
      path("M0 0Q8 -26 48 -28Q78 -85 136 -32Q182 -29 204 0Z","#ffe0c8"),
      ((f*.68+j*433)%1500)-245,79+j*64,1+j*.21));
    const spray = gate ? repeat(13,j=>{
      const u=((f+j*17)%25)/25;
      return circle(531+u*(95+7*j),1190-(j%4+1)*21*Math.sin(u*Math.PI)+u*48,7*(1-u),foam);
    }) : "";
    const view=valley + opacity(.42,clouds) + cabin(lit)+ water + opacity(go(shaft-26),shaftLine)+opacity(go(connect),wires) +
      group(rotor,528,wheelY,.94,angle) + stream(f) + opacity(gate,spray) +
      opacity(go(spin+26)*(1-go(shaft-40)),rect(379,684,302,98,42,night)+label("Turbine",532,733,270,56,brass)+line("M529 795V902",brass,6));
    return defs+group(view,x,-(zoom-1)*915,zoom)+opacity(inside,interior);
  });
}
