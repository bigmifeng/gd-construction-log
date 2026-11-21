/* 最终验证：打印态线宽 / 导出 HTML·doc·docx / 全链路功能 */
const PORT=process.argv[2]||9390;
const fs=require("fs"),path=require("path"),sleep=ms=>new Promise(r=>setTimeout(r,ms));
const OUT=path.join(__dirname,"lineout");
(async()=>{
  fs.mkdirSync(OUT,{recursive:true});
  const l=await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
  const t=l.find(x=>x.type==="page"&&/^file:/.test(x.url));
  const ws=new WebSocket(t.webSocketDebuggerUrl);let id=0;const pend=new Map();
  const send=(m,pa={})=>new Promise((res,rej)=>{const i=++id;pend.set(i,{res,rej});ws.send(JSON.stringify({id:i,method:m,params:pa}));});
  ws.addEventListener("message",e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){const p=pend.get(m.id);pend.delete(m.id);m.error?p.rej(new Error(JSON.stringify(m.error))):p.res(m.result);}});
  await new Promise(r=>ws.addEventListener("open",r));
  const ev=async c=>{const r=await send("Runtime.evaluate",{expression:"(async()=>{"+c+"})()",awaitPromise:true,returnByValue:true});
    return r.exceptionDetails?{__err:(r.exceptionDetails.exception||{}).description}:r.result.value;};
  const R=[];const ok=(n,c,i)=>{R.push({n,p:!!c});console.log(`${c?"PASS":"FAIL"}  ${n}${i!==undefined?"  → "+JSON.stringify(i):""}`);};

  await send("Page.reload",{ignoreCache:true});await sleep(2600);
  await ev(`window.confirm=()=>true;window.prompt=(m,d)=>d;window.alert=()=>{};return 1;`);
  await ev(`rows.length=0;
    for(let i=1;i<=2;i++)rows.push({date:"2026-11-0"+i,content:"第"+i+"层梁板钢筋绑扎",sub2:"主体结构",
      seg:"1#楼 "+i+" 层",team:"钢筋班",workers:"8",weather:"晴",wind:"2级",rain:"0",wet:"0",
      quality:"合格",safety:"无",machine:"塔吊1台",material:"钢筋 3t",note:"",ex1:"",ex2:"",ex3:""});
    buildLogs();if(typeof EXP_MODE!=="undefined")EXP_MODE="all";return 1;`);

  console.log("===== 单线网格：每方向只画一次 =====");
  const probe=`const tbl=document.querySelector("#logs .log-page table.gd317-tbl"),cells=[...tbl.querySelectorAll("th,td")];
    const tc=getComputedStyle(tbl),c0=getComputedStyle(cells[0]);
    const h={};const add=v=>h[v]=(h[v]||0)+1;
    [tc.borderTopWidth,tc.borderRightWidth,tc.borderBottomWidth,tc.borderLeftWidth].forEach(add);
    cells.forEach(e=>{const c=getComputedStyle(e);[c.borderTopWidth,c.borderRightWidth,c.borderBottomWidth,c.borderLeftWidth].forEach(add);});
    return {hist:h,tbl:[tc.borderTopWidth,tc.borderRightWidth,tc.borderBottomWidth,tc.borderLeftWidth],
      cell:[c0.borderTopWidth,c0.borderRightWidth,c0.borderBottomWidth,c0.borderLeftWidth],
      collapse:getComputedStyle(tbl).borderCollapse,spacing:getComputedStyle(tbl).borderSpacing,
      pageBorder:getComputedStyle(document.querySelector("#logs .log-page")).borderTopWidth,
      cells:cells.length};`;
  const a=await ev(`return (function(){${probe}})();`);
  ok("separate + 0 间距",a.collapse==="separate"&&/^0px/.test(a.spacing),{c:a.collapse,s:a.spacing});
  ok("table 只画上/左，格子只画右/下",a.tbl[0]===a.tbl[3]&&a.tbl[1]==="0px"&&a.tbl[2]==="0px"&&a.cell[0]==="0px"&&a.cell[3]==="0px"&&a.cell[1]===a.cell[2],{tbl:a.tbl,cell:a.cell});
  ok("可见线宽只有一种",[...new Set([a.tbl[0],a.cell[1],a.cell[2]])].length===1,{v:[a.tbl[0],a.cell[1],a.cell[2]]});
  ok("纸张无框",a.pageBorder==="0px",a.pageBorder);
  await send("Emulation.setEmulatedMedia",{media:"print"});await sleep(300);
  const b=await ev(`return (function(){${probe}})();`);
  ok("打印态同样单线且线宽一致",[...new Set([b.tbl[0],b.cell[1],b.cell[2]])].length===1&&b.cell[0]==="0px",{tbl:b.tbl,cell:b.cell});
  await send("Emulation.setEmulatedMedia",{media:""});

  console.log("===== 导出文件 =====");
  for(const [bid,fn] of [["btnExport","log.html"],["btnDoc","log.doc"],["btnDocx","log.docx"]]){
    const b64=await ev(`
      let d=null;const old=window.saveFile;window.saveFile=(b,n)=>{d=b;return true;};
      document.getElementById("${bid}").click();
      for(let i=0;i<150&&!d;i++)await new Promise(r=>setTimeout(r,100));
      if(!d){window.saveFile=old;return null;}
      const u=new Uint8Array(await d.arrayBuffer());let s="";const CH=0x8000;
      for(let i=0;i<u.length;i+=CH)s+=String.fromCharCode.apply(null,u.subarray(i,i+CH));
      window.saveFile=old;return btoa(s);`);
    if(b64){fs.writeFileSync(path.join(OUT,fn),Buffer.from(b64,"base64"));ok("导出 "+fn,fs.statSync(path.join(OUT,fn)).size>2000,fs.statSync(path.join(OUT,fn)).size);}
    else ok("导出 "+fn,false);
  }

  console.log("===== 全链路 =====");
  const env=await ev(`return{ver:APP_VER,desktop:!!(window.gdDesktop&&gdDesktop.isDesktop),inner:[innerWidth,innerHeight],
    avail:[screen.availWidth,screen.availHeight],scrollH:document.documentElement.scrollHeight};`);
  ok("版本/最大化/首屏",/r7\d/.test(env.ver)&&env.desktop&&Math.abs(env.inner[0]-env.avail[0])<20&&env.scrollH<=env.inner[1]+30,env.ver.slice(0,24));
  const lib=await ev(`const X=await loadXLSX();await loadLib("lib_jspdf","jspdf",[]);await loadLib("lib_h2c","html2canvas",[]);
    return{x:X.version,j:!!(window.jspdf&&window.jspdf.jsPDF),h:typeof window.html2canvas};`);
  ok("三库解压",lib.x==="0.18.5"&&lib.j&&lib.h==="function",lib);
  const loc=await ev(`const i=document.getElementById("cfgCity");i.value="中山";i.dispatchEvent(new Event("input",{bubbles:true}));
    await autoLocateCity(false);return{s:(document.getElementById("status")||{}).textContent,lat:LAST_LOC&&LAST_LOC.lat};`);
  ok("定位",/已定位到/.test(loc.s)&&typeof loc.lat==="number",loc.lat);
  const gen=await ev(`rows.length=0;for(let i=1;i<=100;i++)rows.push({date:"2026-11-"+String((i%30)+1).padStart(2,"0"),content:"第"+i+"层梁板钢筋绑扎",sub2:"主体结构",
    seg:"1#楼",team:"钢筋班",workers:"8",weather:"晴",wind:"2级",rain:"0",wet:"0",quality:"合格",safety:"无",machine:"",material:"",note:"",ex1:"",ex2:"",ex3:""});
    const t0=performance.now();buildLogs();return{p:document.querySelectorAll("#logs .log-page").length,ms:Math.round(performance.now()-t0),
    ov:[...document.querySelectorAll("#logs .gd317-tbl th")].filter(x=>x.scrollWidth>x.clientWidth+1).length};`);
  ok("100 页 / 表头无溢出",gen.p===100&&gen.ov===0,gen);
  const a4=await ev(`openPv();await new Promise(r=>setTimeout(r,300));const p=document.querySelector("#logs .log-page"),r=p.getBoundingClientRect();
    const o={ratio:(r.width/r.height).toFixed(3),h:Math.round(r.height),heads:p.querySelectorAll(".gd317-tbl th").length};
    if(typeof closePv==="function")closePv();document.body.classList.remove("pv");return o;`);
  ok("A4 794×1123 / 表头完整",/^0\.70/.test(a4.ratio)&&a4.h>1000&&a4.heads>=6,a4);
  const foot=await ev(`const f=document.getElementById("foot"),l=f.querySelector(".tj-line"),q=f.querySelector(".tj-qr");
    return{one:Math.round(l.getBoundingClientRect().height)<=24,qr:Math.round(q.getBoundingClientRect().width),
    noFrame:getComputedStyle(f.querySelector(".tj-inner")).backgroundColor==="rgba(0, 0, 0, 0)"};`);
  ok("底部挂件未受影响",foot.one&&Math.abs(foot.qr-58)<=2&&foot.noFrame,foot);
  const empty=await ev(`document.getElementById("btnClear").click();let n=0;const old=window.saveFile;
    window.saveFile=()=>{n++;return true;};
    for(const id of ["btnXlsx","btnDocx","btnDoc","btnExport"])document.getElementById(id).click();
    await new Promise(r=>setTimeout(r,300));window.saveFile=old;return n;`);
  ok("空表导出拦截",empty===0,empty);

  console.log("===== 多分辨率线宽唯一 =====");
  await ev(`rows.length=0;for(let i=1;i<=3;i++)rows.push({date:"2026-11-0"+i,content:"第"+i+"层梁板钢筋绑扎",sub2:"主体结构",seg:"1#楼",team:"钢筋班",workers:"8",
    weather:"晴",wind:"2级",rain:"0",wet:"0",quality:"合格",safety:"无",machine:"",material:"",note:"",ex1:"",ex2:"",ex3:""});buildLogs();return 1;`);
  for(const [w,h,d] of [[1024,600,1],[1366,768,1],[1920,1080,1],[1280,720,1.5],[2560,1440,1],[3840,2160,2]]){
    await send("Emulation.setDeviceMetricsOverride",{width:w,height:h,deviceScaleFactor:d,mobile:false});await sleep(300);
    const r=await ev(`const r=(function(){${probe}})();return{...r,ov:document.documentElement.scrollWidth>innerWidth+2};`);
    ok(`${w}×${h}@${d}`,[...new Set([r.tbl[0],r.cell[1],r.cell[2]])].length===1&&!r.ov,{t:r.tbl[0],c:r.cell[1],ov:r.ov});
  }
  await send("Emulation.clearDeviceMetricsOverride");
  const pass=R.filter(x=>x.p).length;console.log(`\n${pass}/${R.length} 通过`);
  ws.close();process.exit(pass===R.length?0:1);
})().catch(e=>{console.log("ERR",e&&e.message);process.exit(1);});
