const staticOnly=false;
export {staticOnly};

// A failed initial handshake may switch to private practice. Never replace
// an active shared match or a server rejection (e.g. room full) with bots.
export function openMatch(endpoint) {
  const connection=new EventTarget();
  connection.readyState=0;
  connection.local=staticOnly;
  let transport, timeout;

  function detach() {
    clearTimeout(timeout);
    const old=transport;
    transport=null;
    if(connection.local)old?.terminate();
    else if(old){
      if(old.readyState===1)old.send('{"type":"leave"}');
      old.close();
    }
  }
  connection.close=()=>{
    connection.readyState=3;
    detach();
  };
  connection.send=data=>{
    if(connection.readyState!==1)return;
    if(connection.local)transport.postMessage(data);
    else transport.send(data);
  };

  function failed(event) {
    if(event && event.currentTarget!==transport)return;
    if(connection.readyState===0 && !connection.local) {
      localMatch();
      return;
    }
    connection.close();
    connection.dispatchEvent(new Event(event?.type==='close'?'close':'error'));
  }
  function listen(channel) {
    transport=channel;
    channel.addEventListener('error',failed);
    channel.addEventListener('message',event=>{
      if(channel!==transport)return;
      if(connection.readyState===0){
        let packet;
        try { packet=JSON.parse(event.data); }
        catch { failed(); return; }
        if(packet?.type!=='welcome' && packet?.type!=='error')return;
        clearTimeout(timeout);
        connection.readyState=1;
      }
      connection.dispatchEvent(new MessageEvent('message',{data:event.data}));
    });
  }
  function localMatch() {
    detach();
    connection.local=true;
    try {
      listen(new Worker(new URL('./match-worker.js',import.meta.url),{type:'module'}));
      transport.postMessage(endpoint.search);
    } catch { failed(); }
  }
  // Let the client attach event handlers and capture the mouse on the
  // initial user gesture even if a browser rejects a connection synchronously.
  queueMicrotask(()=>{
    if(connection.readyState!==0)return;
    if(staticOnly)return localMatch();
    try {
      listen(new WebSocket(endpoint));
      transport.addEventListener('close',failed);
      timeout=setTimeout(localMatch,4000);
    } catch { localMatch(); }
  });
  return connection;
}
