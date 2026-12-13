let activeMachine = null;
let animationPath = [], currentStep = 0, timer = null;
const $ = id => document.getElementById(id);
const input = () => $("inputString").value.trim();

function setError(message){ $("errorMessage").textContent = message; }
function setResult(kind, message){
  $("result").className = "result " + kind;
  $("result").lastElementChild.textContent = message;
}
function parseRule(raw){
  const text = raw.trim().toLowerCase().replace(/[’']/g, "'").replace(/[.!?]+$/g, "");
  const patternMatch = text.match(/([01]+)\s*$/);
  if(!patternMatch) return {error:"Add a binary pattern made only of 0 and 1. Example: String ending with 011."};
  const pattern = patternMatch[1];
  let type = null;
  if(/\b(start(?:s|ing)?|begin(?:s|ning)?)\b/.test(text)) type = "starts";
  else if(/\b(end(?:s|ing)?|finish(?:es|ing)?)\b/.test(text)) type = "ends";
  else if(/\b(contain(?:s|ing)?|include(?:s|ing)?)\b/.test(text)) type = "contains";
  if(!type) return {error:"Specify whether the string starts with, ends with, or contains the pattern."};
  return {type, pattern, title:`Strings ${type === "starts" ? "starting" : type === "ends" ? "ending" : "containing"} with ${pattern}`};
}
function prefixFunction(p){
  const pi = Array(p.length).fill(0);
  for(let i=1,j=0;i<p.length;i++){
    while(j>0 && p[i]!==p[j]) j=pi[j-1];
    if(p[i]===p[j]) j++;
    pi[i]=j;
  }
  return pi;
}
function buildMachine(rule){
  const {type,pattern,title}=rule, m=pattern.length, transitions={}, states=[];
  if(type === "starts"){
    for(let i=0;i<=m;i++) states.push(`q${i}`);
    states.push("qd");
    for(let i=0;i<m;i++){
      transitions[`q${i}`]={"0":"qd","1":"qd"};
      transitions[`q${i}`][pattern[i]]=`q${i+1}`;
    }
    transitions[`q${m}`]={"0":`q${m}`,"1":`q${m}`};
    transitions.qd={"0":"qd","1":"qd"};
    return {title,start:"q0",final:[`q${m}`],transitions};
  }
  const pi=prefixFunction(pattern);
  for(let i=0;i<=m;i++) states.push(`q${i}`);
  for(let i=0;i<=m;i++){
    transitions[`q${i}`]={};
    for(const ch of ["0","1"]){
      if(type === "contains" && i===m){transitions[`q${i}`][ch]=`q${m}`;continue;}
      let j=i;
      while(j>0 && (j===m || pattern[j]!==ch)) j=pi[j-1];
      if(j<m && pattern[j]===ch) j++;
      transitions[`q${i}`][ch]=`q${j}`;
    }
  }
  return {title,start:"q0",final:[`q${m}`],transitions};
}
function validate(){
  if(!activeMachine){setError("Please enter and apply a valid DFA rule first.");return false;}
  if(!input()){setError("Please enter a binary string first.");return false;}
  if(!/^[01]+$/.test(input())){setError("Invalid input. Use only 0 and 1.");return false;}
  setError("");return true;
}
function updateFormalTuple(){
  const m=activeMachine,states=Object.keys(m.transitions);
  $("tupleQ").textContent="{ "+states.join(", ")+" }";
  $("tupleStart").textContent=m.start;
  $("tupleFinal").textContent="{ "+m.final.join(", ")+" }";
}
function updateTransitionTable(){
  const m=activeMachine;
  $("transitionTable").innerHTML="";$("transitionDetails").innerHTML="";
  Object.keys(m.transitions).forEach(state=>{
    const tr=m.transitions[state],row=document.createElement("tr");
    [state,tr["0"],tr["1"]].forEach((value,i)=>{const td=document.createElement("td");td.textContent=value;if(i===0)td.className="state-name";row.appendChild(td);});
    $("transitionTable").appendChild(row);
    const group=document.createElement("div");group.className="transition-group";
    const heading=document.createElement("h4");heading.textContent=`From state ${state}`;group.appendChild(heading);
    ["0","1"].forEach(symbol=>{
      const line=document.createElement("div");line.className="function-line";
      const code=document.createElement("code");code.textContent=`δ(${state}, ${symbol}) = ${tr[symbol]}`;
      const desc=document.createElement("span");desc.textContent=`When the DFA is in ${state} and reads ${symbol}, it moves to ${tr[symbol]}.`;
      line.append(code,desc);group.appendChild(line);
    });
    $("transitionDetails").appendChild(group);
  });
  $("finalStateExplanation").textContent=`Rule: ${m.title}. Start state: ${m.start}. Final state(s): ${m.final.join(", ")}. The string is accepted only if the DFA finishes in a final state.`;
}
function buildPath(){
  const m=activeMachine;let state=m.start;
  const path=[{state,character:"Start",index:0}];
  for(let i=0;i<input().length;i++){
    const ch=input()[i],from=state;state=m.transitions[state][ch];
    path.push({state,from,character:ch,index:i+1});
  }
  return path;
}
function prepare(){if(!activeMachine&&!applyRule())return false;if(!validate())return false;animationPath=buildPath();currentStep=0;showStep();return true;}
function showStep(){
  if(!animationPath.length)return;
  const m=activeMachine,item=animationPath[currentStep],total=animationPath.length-1;
  const shown=animationPath.slice(0,currentStep+1).map(x=>x.state);
  drawDFA(shown,currentStep>0?item:null);
  $("stepInfo").textContent=currentStep===0?`Start at initial state ${item.state}`:`Read input '${item.character}': ${item.from} → ${item.state}`;
  $("stepCounter").textContent=`${currentStep} / ${total}`;
  $("progressBar").style.width=total?`${currentStep/total*100}%`:"0%";
  $("stepList").innerHTML="";
  animationPath.forEach((step,i)=>{const li=document.createElement("li");li.textContent=i===0?`Start at ${step.state}`:`Read '${step.character}': ${step.from} → ${step.state}`;if(i===currentStep)li.classList.add("current");$("stepList").appendChild(li);});
  if(currentStep===total){const accepted=m.final.includes(item.state);setResult(accepted?"accepted":"rejected",accepted?"ACCEPTED — the final state belongs to F.":"REJECTED — the final state does not belong to F.");}
  else setResult("neutral","Simulation in progress — move to the next step.");
}
function checkFull(){pause();if(!activeMachine&&!applyRule())return;if(!validate())return;animationPath=buildPath();currentStep=animationPath.length-1;showStep();}
function next(){pause();if(!animationPath.length&&!prepare())return;if(currentStep<animationPath.length-1){currentStep++;showStep();}}
function previous(){pause();if(!animationPath.length){if(!prepare())return;}else if(currentStep>0){currentStep--;showStep();}}
function play(){if(!animationPath.length&&!prepare())return;pause();if(currentStep===animationPath.length-1){currentStep=0;showStep();}timer=setInterval(()=>{if(currentStep<animationPath.length-1){currentStep++;showStep();}else pause();},1000);}
function pause(){if(timer!==null)clearInterval(timer);timer=null;}
function restart(){pause();if(!animationPath.length&&!prepare())return;currentStep=0;showStep();}
function reset(){
  pause();animationPath=[];currentStep=0;$("inputString").value="";setError("");
  setResult("neutral","Enter a binary string to begin.");
  $("stepInfo").textContent="Ready to start at the initial state.";$("stepCounter").textContent="0 / 0";$("progressBar").style.width="0%";
  $("stepList").innerHTML="<li>Enter a string, then press Next Step or Play.</li>";
  if(activeMachine){updateFormalTuple();updateTransitionTable();drawDFA();}
}
function applyRule(){
  const parsed=parseRule($("ruleInput").value);
  if(parsed.error){activeMachine=null;setError(parsed.error);setResult("neutral","Enter a valid DFA rule to begin.");$("tupleQ").textContent="—";$("tupleStart").textContent="—";$("tupleFinal").textContent="—";$("transitionTable").innerHTML="";$("transitionDetails").innerHTML="";$("dfaDiagram").innerHTML="";return false;}
  const savedInput=$("inputString").value;
  activeMachine=buildMachine(parsed);reset();$("inputString").value=savedInput;
  setResult("neutral",`DFA ready: ${activeMachine.title}. Enter a binary string to test it.`);return true;
}
function drawDFA(visited=[],active=null){
  if(!activeMachine)return;
  const m=activeMachine,states=Object.keys(m.transitions),svg=$("dfaDiagram"),ns="http://www.w3.org/2000/svg";
  const W=Math.max(540,states.length*145+130),H=300,Y=160,R=31,pos={};
  states.forEach((s,i)=>pos[s]={x:75+i*(W-150)/Math.max(1,states.length-1),y:Y});
  const add=(tag,attrs={},parent=svg)=>{const e=document.createElementNS(ns,tag);Object.entries(attrs).forEach(([k,v])=>e.setAttribute(k,v));parent.appendChild(e);return e;};
  svg.setAttribute("viewBox",`0 0 ${W} ${H}`);svg.innerHTML="";
  const defs=add("defs");
  [["arrow","#7890aa"],["arrowHot","#45dfd0"]].forEach(([id,color])=>{const mk=add("marker",{id,markerWidth:8,markerHeight:8,refX:7,refY:3,orient:"auto",markerUnits:"strokeWidth"},defs);add("path",{d:"M0,0 L0,6 L7,3 z",fill:color},mk);});
  const start=pos[m.start];add("path",{d:`M ${start.x-72} ${Y} L ${start.x-R-5} ${Y}`,class:"start-arrow","marker-end":"url(#arrow)"});
  const groups={};states.forEach(from=>["0","1"].forEach(symbol=>{const to=m.transitions[from][symbol],key=from+"|"+to;if(!groups[key])groups[key]={from,to,symbols:[]};groups[key].symbols.push(symbol);}));
  Object.values(groups).forEach(edge=>{
    const a=pos[edge.from],b=pos[edge.to],hot=!!(active&&active.from===edge.from&&active.state===edge.to&&edge.symbols.includes(active.character));let d,lx,ly;
    if(edge.from===edge.to){d=`M ${a.x-15} ${Y-25} C ${a.x-58} ${Y-94}, ${a.x+58} ${Y-94}, ${a.x+15} ${Y-25}`;lx=a.x;ly=Y-70;}
    else{const dir=b.x>a.x?1:-1,x1=a.x+dir*R,x2=b.x-dir*R,curve=dir>0?-42:42;d=`M ${x1} ${Y} Q ${(x1+x2)/2} ${Y+curve} ${x2} ${Y}`;lx=(x1+x2)/2;ly=Y+curve/2+(curve<0?-7:17);}
    add("path",{d,class:"edge"+(hot?" active":""),"marker-end":`url(#${hot?"arrowHot":"arrow"})`});const label=add("text",{x:lx,y:ly,class:"edge-label"+(hot?" active":"")});label.textContent=edge.symbols.join(",");
  });
  states.forEach(state=>{const p=pos[state],g=add("g",{class:"state"+(m.final.includes(state)?" final":"")+(visited.length&&visited[visited.length-1]===state?" active":"")});add("circle",{cx:p.x,cy:Y,r:R,class:"outer"},g);if(m.final.includes(state))add("circle",{cx:p.x,cy:Y,r:R-6,class:"inner"},g);const t=add("text",{x:p.x,y:Y+1},g);t.textContent=state;});
}
$("checkBtn").addEventListener("click",checkFull);
$("resetBtn").addEventListener("click",reset);
$("nextBtn").addEventListener("click",next);
$("previousBtn").addEventListener("click",previous);
$("playBtn").addEventListener("click",play);
$("pauseBtn").addEventListener("click",pause);
$("restartBtn").addEventListener("click",restart);
$("ruleInput").addEventListener("keydown",e=>{if(e.key==="Enter")applyRule();});
$("inputString").addEventListener("input",()=>{pause();animationPath=[];currentStep=0;setError("");setResult("neutral","Input changed. Start the simulation again.");$("stepInfo").textContent="Ready to start at the initial state.";$("stepCounter").textContent="0 / 0";$("progressBar").style.width="0%";$("stepList").innerHTML="<li>Press Next Step or Play to begin.</li>";if(activeMachine)drawDFA();});
$("ruleInput").addEventListener("input",()=>{activeMachine=null;animationPath=[];pause();setResult("neutral","Apply your DFA rule before checking a string.");});
// Apply rule when the user clicks Check, so the workflow stays simple.
const originalCheck=checkFull;
function checkFullWithRule(){if(!activeMachine&&!applyRule())return;originalCheck();}
$("checkBtn").removeEventListener("click",checkFull);
$("checkBtn").addEventListener("click",checkFullWithRule);
$("ruleInput").value="String ending with 011";
applyRule();
