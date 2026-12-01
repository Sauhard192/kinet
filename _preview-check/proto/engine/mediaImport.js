const MAX_SLOTS = 24;
const names = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
export function uploadSlots(project, target, replace = false) {
  if (target === "background") return [0];
  if (replace) return Array.from({length: MAX_SLOTS}, (_,i) => i);
  const indices = Array.from({length: MAX_SLOTS}, (_,i) => i);
  if (typeof target !== "number") return indices.filter((i) => !project.media[i]);
  return [target, ...indices.filter((i) => i>target && i<project.count && !project.media[i]),
    ...indices.filter((i) => i<target && !project.media[i]),
    ...indices.filter((i) => i>=project.count && i!==target && !project.media[i])];
}
async function decode(file) {
  if (!file.type.startsWith("image/") && !/\.(png|jpe?g|webp|gif|svg|avif|bmp)$/i.test(file.name)) throw Error("Unsupported image type");
  if (file.size>40*1024*1024) throw Error("Image exceeds 40 MB");
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    await new Promise((resolve,reject) => {
      const timer = setTimeout(() => { image.src=""; reject(Error("Image decoding timed out")); },15000);
      image.onload = () => { clearTimeout(timer); resolve(); };
      image.onerror = () => { clearTimeout(timer); reject(Error("Unreadable image")); };
      image.src=url;
    });
    if (!image.naturalWidth || !image.naturalHeight || image.naturalWidth*image.naturalHeight>100000000) throw Error("Image dimensions are too large");
    if (Math.max(image.naturalWidth,image.naturalHeight)>4096 && !/gif|svg/.test(file.type)) {
      const scale=4096/Math.max(image.naturalWidth,image.naturalHeight);
      const canvas=document.createElement("canvas");
      canvas.width=Math.round(image.naturalWidth*scale); canvas.height=Math.round(image.naturalHeight*scale);
      canvas.getContext("2d").drawImage(image,0,0,canvas.width,canvas.height);
      const src=canvas.toDataURL("image/webp",0.92);
      canvas.width=canvas.height=0;
      return {src,name:file.name};
    }
    return await new Promise((resolve,reject) => {
      const reader=new FileReader();
      reader.onload=()=>resolve({src:reader.result,name:file.name});
      reader.onerror=()=>reject(Error("File could not be read"));
      reader.readAsDataURL(file);
    });
  } finally { URL.revokeObjectURL(url); }
}
export async function importImages(files, capacity, { cancelled, progress }) {
  const sorted=Array.from(files).map((file,index)=>({file,index})).sort((a,b)=>names.compare(a.file.name,b.file.name)||a.index-b.index);
  const media=[], failures=[];
  let skipped=0;
  for (let i=0;i<sorted.length;i++) {
    if (cancelled()) return null;
    if (media.length>=capacity) { skipped=sorted.length-i; break; }
    progress(i+1,sorted.length);
    try { media.push(await decode(sorted[i].file)); }
    catch (error) { failures.push(`${sorted[i].file.name}: ${error.message}`); }
    await new Promise((resolve)=>setTimeout(resolve,0));
  }
  return cancelled() ? null : {media,failures,skipped,total:sorted.length};
}
