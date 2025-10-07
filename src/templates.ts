import { parser, t } from "./babel.js";

// Source of the helpers the string array pass plants in the output. The
// deobfuscator knows these shapes too (see deobfuscate/stringDecode.ts).

export const KEY_MAX = 0xffff;

export function encodeString(s: string, key: number): string {
  let out = "";
  for (let i = 0; i < s.length; i++) {
    out += (s.charCodeAt(i) ^ key).toString(16).padStart(4, "0");
  }
  return out;
}

export function decodeString(s: string, key: number): string {
  let out = "";
  for (let i = 0; i < s.length; i += 4) {
    out += String.fromCharCode(parseInt(s.substr(i, 4), 16) ^ key);
  }
  return out;
}

export function decoderSource(fn: string, arr: string, key: number): string {
  return `function ${fn}(i) {
  var s = ${arr}[i], o = "", k;
  for (k = 0; k < s.length; k += 4) o += String.fromCharCode(parseInt(s.substr(k, 4), 16) ^ ${key});
  return o;
}`;
}

export function rotateSource(arr: string, n: number): string {
  return `(function (a, n) { while (n--) a.push(a.shift()); })(${arr}, ${n});`;
}

export function statements(src: string): t.Statement[] {
  return parser.parse(src, { sourceType: "script" }).program.body;
}
