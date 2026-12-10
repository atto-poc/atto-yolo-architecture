// Self-contained, input-dependent synthetic ONNX Reshape graph; not trained inference.
export function fixtureBytes(){
 const varint=(v)=>{let n=BigInt(v),a=[];while(n>=128n){a.push(Number(n&127n)|128);n>>=7n;}a.push(Number(n));return a;};
 const v=(f,n)=>[...varint(f*8),...varint(n)];
 const b=(f,a)=>[...varint(f*8+2),...varint(a.length),...a];
 const s=(f,t)=>b(f,Array.from(t,c=>c.charCodeAt(0)));
 const value=(name,dims)=>[...s(1,name),...b(2,b(1,[...v(1,1),...b(2,dims.flatMap(n=>b(1,v(1,n))))]))];
 const shape=[...v(1,2),...v(2,7),...v(7,1),...v(7,6),...s(8,"shape")];
 const node=[...s(1,"images"),...s(1,"shape"),...s(2,"detections"),...s(4,"Reshape")];
 const graph=[...b(1,node),...s(2,"synthetic_reshape"),...b(5,shape),...b(11,value("images",[1,3,1,2])),...b(12,value("detections",[1,6]))];
 return Uint8Array.from([...v(1,8),...s(2,"atto-synthetic-fixture"),...b(7,graph),...b(8,v(2,13))]);
}
