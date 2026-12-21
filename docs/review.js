"use strict";
const el = id => document.getElementById(id);
const columns = "feed,date,title,source,signal,phrase,excerpt".split(",");
const all = columns.concat("decision","notes");
const choices = Array.from(el("filter").options, o=>o.value).slice(1);
let rows=[], offset=0, dirty=false;
function parse(text){
  const data=[];
  let quoted=false, field="", record=[], closed=false;
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(quoted){
      if(c!=='"') field+=c;
      else if(text[i+1]==='"'){field+='"';i++;}
      else {quoted=false;closed=true;}
    }else if(c===','||c==='\r'||c==='\n'){
      record.push(field);field="";closed=false;
      if(record.length>9) throw Error("Too many columns.");
      if(c!==','){
        if(record.length>1||record[0]) data.push(record);
        record=[];
        if(c==='\r'&&text[i+1]==='\n')i++;
      }
    }else if(closed) throw Error("Unexpected text after a quoted field.");
    else if(c==='"'&&!field)quoted=true;
    else field+=c;
  }
  if(quoted)throw Error("Unclosed quote.");
  if(field||record.length){record.push(field);data.push(record);}
  const header=data.shift();
  if(!header||![columns,all].some(a=>JSON.stringify(header)===JSON.stringify(a))) throw Error("Choose a CSV from Feed Disclosures or this worksheet.");
  return data.map((r,i)=>{
    if(r.length!==header.length)throw Error("Wrong number of fields in record "+(i+1));
    if(r.length===7)r.push(choices[0],"");
    if(!choices.includes(r[7]))throw Error("Unknown decision in record "+(i+1));
    return r;
  });
}
function update(){
  const reviewed=rows.filter(r=>r[7]!==choices[0]).length;
  el("stats").textContent=reviewed+" of "+rows.length+" reviewed";
  el("save").disabled=!rows.length;
}
function node(parent,tag,text){
  const child=document.createElement(tag);child.textContent=text;parent.append(child);return child;
}
function draw(){
  update();
  const shown=rows.filter(r=>!el("filter").selectedIndex||r[7]===el("filter").value);
  const cards=el("cards");cards.replaceChildren();
  if(offset>=shown.length)offset=Math.max(0,offset-20);
  el("prev").disabled=!offset;el("next").disabled=offset+20>=shown.length;
  el("page").textContent=shown.length?(offset+1)+"–"+Math.min(offset+20,shown.length)+" of "+shown.length:"No matches";
  for(const r of shown.slice(offset,offset+20)){
    const article=node(cards,"article","");
    node(article,"small",[r[0],r[1],r[4]].filter(Boolean).join(" · "));
    node(article,"h2",r[2]||"Untitled");
    try{
      const url=new URL(r[3]);
      if(!["https:","http:"].includes(url.protocol)||url.username||url.password)throw Error();
      const a=node(article,"a","Check source at "+url.hostname+" ↗");
      a.href=url.href;a.target="_blank";a.rel="noopener noreferrer nofollow";
    }catch{node(article,"small","No usable source URL");}
    const quote=node(article,"blockquote",""), pos=r[6].indexOf(r[5]);
    if(pos<0||!r[5])quote.textContent=r[6];
    else {quote.append(r[6].slice(0,pos));node(quote,"mark",r[5]);quote.append(r[6].slice(pos+r[5].length));}
    const bar=node(article,"div","");bar.className="bar";
    const label=node(bar,"label","Decision");label.className="field";
    const sel=node(label,"select","");choices.forEach(c=>sel.add(new Option(c,c)));sel.value=r[7];
    const note=node(bar,"label","Brand and evidence");note.className="field";
    const input=node(note,"input","");input.placeholder="Add your review note";input.value=r[8];
    input.oninput=()=>{dirty=true;r[8]=input.value;};
    sel.onchange=()=>{dirty=true;r[7]=sel.value;if(el("filter").selectedIndex)draw();else update();};
  }
}
function load(data){
  if(dirty&&!confirm("Discard your unexported changes?"))return;
  rows=data;offset=0;dirty=false;el("filter").selectedIndex=0;el("error").textContent="";draw();
}
el("demo").onclick=()=>load([
 ["Example newsletter","","Choosing a message queue","","sponsor","Sponsored by","Sponsored by Example Labs. Today we compare retry strategies."],
 ["Example podcast","","Planning a launch","","affiliate","affiliate links","The show notes contain affiliate links. We may earn a commission."],
 ["Example blog","","A reader’s guide","","sponsor","sponsored by","This article was not sponsored by any of the vendors mentioned."]
].map(r=>r.concat(choices[0],"")));
el("file").onchange=async e=>{
  const f=e.target.files[0];e.target.value="";if(!f)return;
  try{if(f.size>10000000)throw Error("Choose a CSV under 10 MB.");load(parse(await f.text()));}
  catch(err){el("error").textContent=err.message;}
};
el("filter").onchange=()=>{offset=0;draw();};
el("prev").onclick=()=>{offset-=20;draw();};
el("next").onclick=()=>{offset+=20;draw();};
el("save").onclick=()=>{
  const cell=s=>'"'+(/^\s*[=+@-]/.test(s)?"'":"")+s.replaceAll('"','""')+'"';
  const csv=[all,...rows].map(row=>row.map(cell).join(",")).join("\r\n");
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob(["\uFEFF",csv],{type:"text/csv"}));
  a.download="reviewed-disclosures.csv";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);dirty=false;
};
window.addEventListener("beforeunload",e=>{if(dirty){e.preventDefault();e.returnValue=true;}});
