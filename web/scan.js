const el=id=>document.getElementById(id);
el("theme").onclick=()=>{
  const root=document.documentElement;
  root.dataset.theme=root.dataset.theme==="light"?"dark":"light";
};
async function showCode(){
  const response=await fetch("/api/scan",{cache:"no-store"});
  if(!response.ok)throw Error();
  const {mode,url}=await response.json();
  if(mode==="local"){
    el("caption").textContent="仅本机预览 · 未开启手机访问";
    el("note").textContent="在可信局域网启动手机入口后再展示二维码";
    el("scope").textContent="回环地址只供电脑本机使用，无法用于手机扫码";
    return;
  }
  const lan=mode==="lan";
  const image=el("code");
  image.src="/guest-qr.svg";
  await image.decode();
  el("headline").textContent="Scan for guest services";
  el("caption").textContent="扫码打开住客助手";
  el("mode").textContent=lan?"Same Wi-Fi only · 仅限同一局域网":"Guest guide · 住客专用";
  el("address").href=url;
  el("address").textContent=url;
  el("save").download=lan?"bagong-guest-lan.svg":"bagong-guest.svg";
  for(const id of ["code","address","copy","save","print"])el(id).hidden=false;
  el("copy").onclick=async()=>{
    try{
      await navigator.clipboard.writeText(url);
      el("note").textContent="手机网址已复制";
    } catch {
      const range=document.createRange();
      range.selectNodeContents(el("address"));
      const selection=window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      el("note").textContent="已选中网址，请手动复制";
    }
  };
  el("print").onclick=()=>window.print();
  el("note").textContent=lan?"现场试用 · 换网后请重新取码":"已按配置生成 · 正式印刷前请用手机流量复验";
  el("scope").textContent=lan?"手机须与电脑处于能互访的同一可信网络。请保持电脑和服务运行，此码不适合长期印刷。":"二维码指向所配置的 HTTPS 住客入口。生成二维码不能证明网站已上线。";
}
showCode().catch(()=>{
  el("caption").textContent="无法加载住客码";
  el("note").textContent="请确认服务已启动后刷新页面";
});
