import test from 'node:test';
import assert from 'node:assert/strict';
import {tokens,uniqueUnderlyingBalances} from '../src/token-registry.mjs';
import {decodeTokenText,decodeUint,encodeTokenRead} from '../src/erc20-abi.mjs';
import {createReadAdapter} from '../src/read-adapters.mjs';
import {createRpcReader} from '../src/rpc-read.mjs';

const word = number => '0x'+number.toString(16).padStart(64,'0');

test('Arc native and ERC-20 views identify one asset per environment', () => {
 const [native,erc20]=tokens.filter(token=>token.chainId===5042);
 const [testnet]=tokens.filter(token=>token.chainId===5042002);
 assert.equal(native.decimals,18);
 assert.equal(erc20.decimals,6);
 assert.equal(native.underlyingAssetId,erc20.underlyingAssetId);
 assert.notEqual(testnet.underlyingAssetId,native.underlyingAssetId);
 const atomic=1234567n*10n**12n+5n;
 const observations=[{token:erc20,atoms:1234567n},{token:native,atoms:atomic},{token:testnet,atoms:atomic}];
 assert.deepEqual(uniqueUnderlyingBalances(observations),observations.slice(1));
 assert.deepEqual(uniqueUnderlyingBalances(observations.toReversed()).map(value=>value.atoms),[atomic,atomic]);
 assert.throws(()=>uniqueUnderlyingBalances([{token:native,atoms:atomic},{token:erc20,atoms:1234568n}]),/Conflicting/);
});

test('typed ABI accepts a full uint256 and rejects invalid output and arbitrary selectors', () => {
 const max=2n**256n-1n;
 assert.equal(decodeUint(word(max)),max);
 assert.throws(()=>decodeUint('0x0'),TypeError);
 assert.throws(()=>decodeTokenText(word(64n)+word(4n).slice(2)+'55534443'.padEnd(64,'0')),TypeError);
 assert.throws(()=>decodeTokenText(word(32n)+word(4n).slice(2)+'55534443'.padEnd(64,'1')),TypeError);
 assert.throws(()=>encodeTokenRead('transfer'),RangeError);
 assert.throws(()=>encodeTokenRead('balanceOf','0x'),TypeError);
});

test('binds three independent EVM adapters to the selected environment', () => {
 const reader=createRpcReader();
 assert.equal(createReadAdapter(reader,'arc','testnet').chainId,5042002);
 assert.equal(createReadAdapter(reader,'hyperevm','mainnet').chainId,999);
 assert.equal(createReadAdapter(reader,'robinhood','testnet').chainId,46630);
 assert.throws(()=>createReadAdapter(reader,'hypercore','mainnet'),RangeError);
});
