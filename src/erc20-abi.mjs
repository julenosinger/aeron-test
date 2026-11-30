import {evmAddress} from './token-registry.mjs';

const selectors=Object.freeze({balanceOf:'0x70a08231',decimals:'0x313ce567',symbol:'0x95d89b41',name:'0x06fdde03'});
/** @typedef {keyof typeof selectors} TokenMethod */

/** @param {TokenMethod} method @param {string} [account] */
export function encodeTokenRead(method,account) {
 if(!Object.hasOwn(selectors,method)) throw new RangeError('Unsupported token read.');
 if(method==='balanceOf') return selectors.balanceOf+evmAddress(account).slice(2).padStart(64,'0');
 if(account!==undefined) throw new TypeError('Unexpected token read argument.');
 return selectors[method];
}

/** @param {unknown} value */
export function decodeUint(value) {
 if(typeof value!=='string'||!/^0x[0-9a-f]{64}$/i.test(value)) throw new TypeError('Invalid ABI word.');
 return BigInt(value);
}

/** @param {unknown} value */
export function decodeTokenText(value) {
 if(typeof value!=='string'||!/^0x(?:[0-9a-f]{2}){96,192}$/i.test(value)) throw new TypeError('Invalid ABI string.');
 if(decodeUint('0x'+value.slice(2,66))!==32n) throw new TypeError('Invalid ABI offset.');
 const length=decodeUint('0x'+value.slice(66,130));
 if(length<1n||length>128n) throw new TypeError('Invalid ABI string size.');
 const bytes=Number(length);
 const data=value.slice(130);
 if(data.length!==Math.ceil(bytes/32)*64||/[^0]/.test(data.slice(bytes*2))) throw new TypeError('Invalid ABI padding.');
 const text=new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from({length:bytes},(_,index)=>Number.parseInt(data.slice(index*2,index*2+2),16)));
 if(/[\p{Cc}\p{Cf}]/u.test(text)||!text.trim()) throw new TypeError('Invalid ABI text.');
 return text;
}
