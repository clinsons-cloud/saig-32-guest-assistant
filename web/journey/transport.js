// A guest visit exists only in this tab. Only fixed service choices reach the server.
export async function api(name, body, visit) {
  const controller = new AbortController();
  const timer = setTimeout(()=>controller.abort(), name==='ask'?16000:6000);
  try {
    const response = await fetch(new URL('../api/'+name,import.meta.url), {method:body?'POST':'GET',cache:'no-store',
      headers:{'Content-Type':'application/json',...(visit?{'X-Visit':visit}:{})},
      body:body?JSON.stringify(body):undefined,signal:controller.signal});
    const result=await response.json();
    if(!response.ok) throw Error(result.error||'network');
    return result;
  } finally {clearTimeout(timer)}
}
export const at = (place, minute) => ({place, minute});
export const riverTrip = () => [at('banov',600),at('museum',635),at('han',760),at('lake',855)];
export const towerTrip = () => [at('banov',570),at('tower',615),at('clock',765)];
export const visit = (code) => api('enter',{code,staff:false});
export const guest = (token,action='beat',args={})=>api('guest',{action,...args},token);
