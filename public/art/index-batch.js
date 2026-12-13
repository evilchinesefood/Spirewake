import * as T from 'three';

// The material batcher expands every triangle corner. Reuse identical
// vertices from the preceding quads without merging a seam in the normal,
// paint or UV chart. A short search is sufficient for our generated runs of
// plates and pipes, and avoids building a string-keyed map of the entire level.
export function indexBatch(geometry) {
  const {position,normal,color,uv}=geometry.attributes;
  const xyz=position.array,n=normal.array,c=color.array,t=uv?.array;
  const indices=new Uint32Array(position.count);
  let count=0;
  for(let i=0;i<position.count;i++){
    const a=i*3;
    let j=count-1;
    for(;j>=0 && j>=count-12;j--){
      const b=j*3;
      if(xyz[a]===xyz[b] && xyz[a+1]===xyz[b+1] && xyz[a+2]===xyz[b+2] &&
         n[a]===n[b] && n[a+1]===n[b+1] && n[a+2]===n[b+2] &&
         c[a]===c[b] && c[a+1]===c[b+1] && c[a+2]===c[b+2] &&
         (!t || t[2*i]===t[2*j] && t[2*i+1]===t[2*j+1]))break;
    }
    if(j>=0 && j>=count-12){
      indices[i]=j;
      continue;
    }
    indices[i]=count;
    const b=count*3;
    for(let k=0;k<3;k++){
      xyz[b+k]=xyz[a+k];
      n[b+k]=n[a+k];
      c[b+k]=c[a+k];
    }
    if(t){t[2*count]=t[2*i];t[2*count+1]=t[2*i+1];}
    count++;
  }
  for(const [name,attribute] of Object.entries(geometry.attributes)){
    const size=attribute.itemSize;
    geometry.setAttribute(name,new T.BufferAttribute(attribute.array.slice(0,count*size),size));
  }
  geometry.setIndex(new T.BufferAttribute(count<65535?new Uint16Array(indices):indices,1));
}
