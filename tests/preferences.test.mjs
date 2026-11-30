import test from 'node:test';
import assert from 'node:assert/strict';
import {get,put} from '../src/preferences.mjs';

test('keeps preference keys compatible and uses storage when available', () => {
 const store=new Map();
 globalThis.localStorage={
  getItem:key=>store.get(key) ?? null,
  setItem:(key,value)=>store.set(key,value),
 };
 store.set('aureon.v1.theme','light');
 assert.equal(get('theme'),'light');
 put('theme','dark');
 assert.equal(store.get('aureon.v1.theme'),'dark');
 // An update saved by another tab is visible on the next read.
 store.set('aureon.v1.theme','light');
 assert.equal(get('theme'),'light');
});

test('keeps preferences in memory if accessing storage throws and resumes saving when it recovers', () => {
 Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){throw new Error('storage blocked');}});
 assert.equal(get('environment'),null);
 put('environment','testnet');
 assert.equal(get('environment'),'testnet');
 const store=new Map();
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
  getItem:key=>store.get(key) ?? null,
  setItem:(key,value)=>store.set(key,value),
 }});
 assert.equal(get('environment'),'testnet');
 put('environment','mainnet');
 assert.equal(store.get('aureon.v1.environment'),'mainnet');
 assert.equal(get('environment'),'mainnet');
});
