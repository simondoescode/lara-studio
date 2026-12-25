import {toCanvas} from 'html-to-image';
import {ditherRgba} from './eink.mjs';
import {frameworkDocument} from './framework.mjs';
import {deviceProfile} from './display-profiles.mjs';
import {captureDocument} from './eink-preview';

const size={width:800,height:480};

function encode(canvas,type,quality){
    return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('Could not prepare the image.')),type,quality));
}
const bytesOf=async blob=>new Uint8Array(await blob.arrayBuffer());

function draw(image,width,height,background){
    const canvas=document.createElement('canvas');
    canvas.width=width;canvas.height=height;
    const context=canvas.getContext('2d');
    if(background){context.fillStyle=background;context.fillRect(0,0,width,height);}
    const scale=Math.min(width/image.width,height/image.height);
    context.imageSmoothingQuality='high';
    context.drawImage(image,(width-image.width*scale)/2,(height-image.height*scale)/2,image.width*scale,image.height*scale);
    return canvas;
}
async function open(file){
    try{return await createImageBitmap(file);}catch{throw new Error('Choose a PNG, JPEG, WebP or SVG image.');}
}

/** An SVG is kept as it is; other pictures are scaled to a small square. */
export async function prepareIcon(file){
    if(file.type==='image/svg+xml'||/\.svg$/i.test(file.name)){
        if(file.size>100000)throw new Error('Choose an SVG under 100 KB.');
        return {bytes:await bytesOf(file),type:'image/svg+xml'};
    }
    const image=await open(file);
    for(const edge of [256,128])for(const type of ['image/png','image/webp']){
        const blob=await encode(draw(image,edge,edge),type,0.9);
        if(blob.size<=100000)return {bytes:await bytesOf(blob),type:blob.type};
    }
    throw new Error('This image is too detailed for an icon. Try a simpler one.');
}
export async function prepareThumbnail(file){
    const canvas=draw(await open(file),size.width,size.height,'#fff');
    let blob=await encode(canvas,'image/png');
    if(blob.size>500000)blob=await encode(canvas,'image/jpeg',0.85);
    return {bytes:await bytesOf(blob),type:blob.type};
}

/** Photographs a rendered full-screen layout in four greys. The frame can never run scripts. */
export async function capturePreview(html,framework,assetUrl){
    const frame=document.createElement('iframe');
    frame.setAttribute('sandbox','allow-same-origin');
    frame.referrerPolicy='no-referrer';
    frame.setAttribute('aria-hidden','true');
    Object.assign(frame.style,{position:'fixed',left:'-10000px',top:'0',width:size.width+'px',height:size.height+'px',border:'0'});
    let timer;
    try{
        const work=async()=>{
            const loaded=new Promise(resolve=>{frame.onload=resolve;});
            frame.srcdoc=captureDocument(frameworkDocument(html,framework,deviceProfile('og','landscape',null),{key:'full',...size},undefined,assetUrl));
            document.body.append(frame);
            await loaded;
            const doc=frame.contentDocument;
            await doc.fonts?.ready;
            await Promise.all([...doc.images].map(image=>{image.loading='eager';return image.decode();}));
            const canvas=await toCanvas(doc.body,{...size,canvasWidth:size.width,canvasHeight:size.height,pixelRatio:1,skipAutoScale:true,backgroundColor:'#fff',includeQueryParams:true});
            const context=canvas.getContext('2d');
            const image=context.getImageData(0,0,size.width,size.height);
            ditherRgba(image.data,size.width,size.height,Boolean(doc.querySelector('img.image-dither, img.image--dither')),2);
            context.putImageData(image,0,0);
            return {bytes:await bytesOf(await encode(canvas,'image/png')),type:'image/png'};
        };
        return await Promise.race([work(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('timeout')),25000);})]);
    }catch{
        throw new Error('Could not capture this preview. Upload an image instead.');
    }finally{clearTimeout(timer);frame.remove();}
}
