// Lokale ZIP-Kopie: echte Freigabe erst bei Eingang; deshalb den vom Kern
// erzeugten vorläufigen Freigabetext durch den tatsächlichen lokalen Stand ersetzen.
"use strict";
(function () {
  const enc = new TextEncoder(), dec = new TextDecoder();
  const crcTable = Array.from({length:256}, (_, n) => {
    let c=n; for(let i=0;i<8;i++) c=(c&1)?0xedb88320^(c>>>1):c>>>1; return c>>>0;
  });
  function crc32(bytes) { let c=0xffffffff; for(const b of bytes)c=crcTable[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0; }
  function cat(parts) {const out=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let o=0;for(const p of parts){out.set(p,o);o+=p.length;}return out;}
  function u16(v,o,n){v.setUint16(o,n,true);} function u32(v,o,n){v.setUint32(o,n,true);}
  function entry(name,data,method=0,crc=crc32(data),size=data.length,time=0,date=0){return {name:enc.encode(name),data,method,crc,size,time,date};}
  window.ferrymanLokalesZip = function (input, avv, erklaerung) {
    const bytes=new Uint8Array(input), v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    let end=bytes.length-22;
    while(end>=0 && v.getUint32(end,true)!==0x06054b50)end--;
    if(end<0)throw Error("ZIP-Ende fehlt");
    const count=v.getUint16(end+10,true);let offset=v.getUint32(end+16,true);const entries=[];
    for(let i=0;i<count;i++){
      if(v.getUint32(offset,true)!==0x02014b50)throw Error("ZIP-Verzeichnis ungültig");
      const nl=v.getUint16(offset+28,true),el=v.getUint16(offset+30,true),cl=v.getUint16(offset+32,true);
      const name=dec.decode(bytes.subarray(offset+46,offset+46+nl));
      const local=v.getUint32(offset+42,true),compressed=v.getUint32(offset+20,true),size=v.getUint32(offset+24,true);
      if(v.getUint32(local,true)!==0x04034b50)throw Error("ZIP-Dateikopf ungültig");
      const start=local+30+v.getUint16(local+26,true)+v.getUint16(local+28,true);
      if(start+compressed>bytes.length)throw Error("ZIP-Datei unvollständig");
      if(!/_Freigabe\.txt$/i.test(name))entries.push(entry(name,bytes.slice(start,start+compressed),v.getUint16(offset+10,true),v.getUint32(offset+16,true),size,v.getUint16(offset+12,true),v.getUint16(offset+14,true)));
      offset+=46+nl+el+cl;
    }
    entries.push(entry("AVV_Ferryman_0.4.txt",enc.encode(avv)));
    entries.push(entry("Lokale_Erklaerung.json",enc.encode(erklaerung)));
    entries.push(entry("Hinweis_zur_lokalen_Vorbereitung.txt",enc.encode("Dieses ZIP wurde lokal erstellt. Es wurde keine Einreichung an Smarte Buchhaltung vorgenommen. Die Erklärungen sind nur lokal dokumentiert; sie sind kein Empfangsnachweis. Vor einer späteren Einreichung ist das vollständige Ergebnis zu prüfen.")));
    const locals=[],central=[];let pos=0;
    for(const e of entries){
      const h=new Uint8Array(30+e.name.length),hv=new DataView(h.buffer);
      u32(hv,0,0x04034b50);u16(hv,4,20);u16(hv,6,2048);u16(hv,8,e.method);u16(hv,10,e.time);u16(hv,12,e.date);
      u32(hv,14,e.crc);u32(hv,18,e.data.length);u32(hv,22,e.size);u16(hv,26,e.name.length);h.set(e.name,30);
      const c=new Uint8Array(46+e.name.length),cv=new DataView(c.buffer);
      u32(cv,0,0x02014b50);u16(cv,4,20);u16(cv,6,20);u16(cv,8,2048);u16(cv,10,e.method);u16(cv,12,e.time);u16(cv,14,e.date);
      u32(cv,16,e.crc);u32(cv,20,e.data.length);u32(cv,24,e.size);u16(cv,28,e.name.length);u32(cv,42,pos);c.set(e.name,46);
      locals.push(h,e.data);central.push(c);pos+=h.length+e.data.length;
    }
    const centralSize=central.reduce((n,p)=>n+p.length,0),tail=new Uint8Array(22),tv=new DataView(tail.buffer);
    u32(tv,0,0x06054b50);u16(tv,8,entries.length);u16(tv,10,entries.length);u32(tv,12,centralSize);u32(tv,16,pos);
    return cat([...locals,...central,tail]);
  };
})();
