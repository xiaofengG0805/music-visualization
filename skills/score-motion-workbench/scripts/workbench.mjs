// scripts/skill-runner.mjs
import { createHash, randomUUID } from "node:crypto";
import { createWriteStream } from "node:fs";
import { access, chmod, lstat, mkdir, open, readFile, realpath, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { spawn, spawnSync } from "node:child_process";

// node_modules/fflate/esm/index.mjs
import { createRequire } from "module";
var require2 = createRequire("/");
var Worker;
try {
  Worker = require2("worker_threads").Worker;
} catch (e) {
}
var u8 = Uint8Array;
var u16 = Uint16Array;
var i32 = Int32Array;
var fleb = new u8([
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  1,
  1,
  1,
  1,
  2,
  2,
  2,
  2,
  3,
  3,
  3,
  3,
  4,
  4,
  4,
  4,
  5,
  5,
  5,
  5,
  0,
  /* unused */
  0,
  0,
  /* impossible */
  0
]);
var fdeb = new u8([
  0,
  0,
  0,
  0,
  1,
  1,
  2,
  2,
  3,
  3,
  4,
  4,
  5,
  5,
  6,
  6,
  7,
  7,
  8,
  8,
  9,
  9,
  10,
  10,
  11,
  11,
  12,
  12,
  13,
  13,
  /* unused */
  0,
  0
]);
var clim = new u8([16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]);
var freb = function(eb, start) {
  var b = new u16(31);
  for (var i = 0; i < 31; ++i) {
    b[i] = start += 1 << eb[i - 1];
  }
  var r = new i32(b[30]);
  for (var i = 1; i < 30; ++i) {
    for (var j = b[i]; j < b[i + 1]; ++j) {
      r[j] = j - b[i] << 5 | i;
    }
  }
  return { b, r };
};
var _a = freb(fleb, 2);
var fl = _a.b;
var revfl = _a.r;
fl[28] = 258, revfl[258] = 28;
var _b = freb(fdeb, 0);
var fd = _b.b;
var revfd = _b.r;
var rev = new u16(32768);
for (i = 0; i < 32768; ++i) {
  x = (i & 43690) >> 1 | (i & 21845) << 1;
  x = (x & 52428) >> 2 | (x & 13107) << 2;
  x = (x & 61680) >> 4 | (x & 3855) << 4;
  rev[i] = ((x & 65280) >> 8 | (x & 255) << 8) >> 1;
}
var x;
var i;
var hMap = (function(cd, mb, r) {
  var s = cd.length;
  var i = 0;
  var l = new u16(mb);
  for (; i < s; ++i) {
    if (cd[i])
      ++l[cd[i] - 1];
  }
  var le = new u16(mb);
  for (i = 1; i < mb; ++i) {
    le[i] = le[i - 1] + l[i - 1] << 1;
  }
  var co;
  if (r) {
    co = new u16(1 << mb);
    var rvb = 15 - mb;
    for (i = 0; i < s; ++i) {
      if (cd[i]) {
        var sv = i << 4 | cd[i];
        var r_1 = mb - cd[i];
        var v = le[cd[i] - 1]++ << r_1;
        for (var m = v | (1 << r_1) - 1; v <= m; ++v) {
          co[rev[v] >> rvb] = sv;
        }
      }
    }
  } else {
    co = new u16(s);
    for (i = 0; i < s; ++i) {
      if (cd[i]) {
        co[i] = rev[le[cd[i] - 1]++] >> 15 - cd[i];
      }
    }
  }
  return co;
});
var flt = new u8(288);
for (i = 0; i < 144; ++i)
  flt[i] = 8;
var i;
for (i = 144; i < 256; ++i)
  flt[i] = 9;
var i;
for (i = 256; i < 280; ++i)
  flt[i] = 7;
var i;
for (i = 280; i < 288; ++i)
  flt[i] = 8;
var i;
var fdt = new u8(32);
for (i = 0; i < 32; ++i)
  fdt[i] = 5;
var i;
var flrm = /* @__PURE__ */ hMap(flt, 9, 1);
var fdrm = /* @__PURE__ */ hMap(fdt, 5, 1);
var max = function(a) {
  var m = a[0];
  for (var i = 1; i < a.length; ++i) {
    if (a[i] > m)
      m = a[i];
  }
  return m;
};
var bits = function(d, p, m) {
  var o = p / 8 | 0;
  return (d[o] | d[o + 1] << 8) >> (p & 7) & m;
};
var bits16 = function(d, p) {
  var o = p / 8 | 0;
  return (d[o] | d[o + 1] << 8 | d[o + 2] << 16) >> (p & 7);
};
var shft = function(p) {
  return (p + 7) / 8 | 0;
};
var slc = function(v, s, e) {
  if (s == null || s < 0)
    s = 0;
  if (e == null || e > v.length)
    e = v.length;
  return new u8(v.subarray(s, e));
};
var ec = [
  "unexpected EOF",
  "invalid block type",
  "invalid length/literal",
  "invalid distance",
  "stream finished",
  "no stream handler",
  ,
  "no callback",
  "invalid UTF-8 data",
  "extra field too long",
  "date not in range 1980-2099",
  "filename too long",
  "stream finishing",
  "invalid zip data"
  // determined by unknown compression method
];
var err = function(ind, msg, nt) {
  var e = new Error(msg || ec[ind]);
  e.code = ind;
  if (Error.captureStackTrace)
    Error.captureStackTrace(e, err);
  if (!nt)
    throw e;
  return e;
};
var inflt = function(dat, st, buf, dict) {
  var sl = dat.length, dl = dict ? dict.length : 0;
  if (!sl || st.f && !st.l)
    return buf || new u8(0);
  var noBuf = !buf;
  var resize = noBuf || st.i != 2;
  var noSt = st.i;
  if (noBuf)
    buf = new u8(sl * 3);
  var cbuf = function(l2) {
    var bl = buf.length;
    if (l2 > bl) {
      var nbuf = new u8(Math.max(bl * 2, l2));
      nbuf.set(buf);
      buf = nbuf;
    }
  };
  var final = st.f || 0, pos = st.p || 0, bt = st.b || 0, lm = st.l, dm = st.d, lbt = st.m, dbt = st.n;
  var tbts = sl * 8;
  do {
    if (!lm) {
      final = bits(dat, pos, 1);
      var type = bits(dat, pos + 1, 3);
      pos += 3;
      if (!type) {
        var s = shft(pos) + 4, l = dat[s - 4] | dat[s - 3] << 8, t = s + l;
        if (t > sl) {
          if (noSt)
            err(0);
          break;
        }
        if (resize)
          cbuf(bt + l);
        buf.set(dat.subarray(s, t), bt);
        st.b = bt += l, st.p = pos = t * 8, st.f = final;
        continue;
      } else if (type == 1)
        lm = flrm, dm = fdrm, lbt = 9, dbt = 5;
      else if (type == 2) {
        var hLit = bits(dat, pos, 31) + 257, hcLen = bits(dat, pos + 10, 15) + 4;
        var tl = hLit + bits(dat, pos + 5, 31) + 1;
        pos += 14;
        var ldt = new u8(tl);
        var clt = new u8(19);
        for (var i = 0; i < hcLen; ++i) {
          clt[clim[i]] = bits(dat, pos + i * 3, 7);
        }
        pos += hcLen * 3;
        var clb = max(clt), clbmsk = (1 << clb) - 1;
        var clm = hMap(clt, clb, 1);
        for (var i = 0; i < tl; ) {
          var r = clm[bits(dat, pos, clbmsk)];
          pos += r & 15;
          var s = r >> 4;
          if (s < 16) {
            ldt[i++] = s;
          } else {
            var c = 0, n = 0;
            if (s == 16)
              n = 3 + bits(dat, pos, 3), pos += 2, c = ldt[i - 1];
            else if (s == 17)
              n = 3 + bits(dat, pos, 7), pos += 3;
            else if (s == 18)
              n = 11 + bits(dat, pos, 127), pos += 7;
            while (n--)
              ldt[i++] = c;
          }
        }
        var lt = ldt.subarray(0, hLit), dt = ldt.subarray(hLit);
        lbt = max(lt);
        dbt = max(dt);
        lm = hMap(lt, lbt, 1);
        dm = hMap(dt, dbt, 1);
      } else
        err(1);
      if (pos > tbts) {
        if (noSt)
          err(0);
        break;
      }
    }
    if (resize)
      cbuf(bt + 131072);
    var lms = (1 << lbt) - 1, dms = (1 << dbt) - 1;
    var lpos = pos;
    for (; ; lpos = pos) {
      var c = lm[bits16(dat, pos) & lms], sym = c >> 4;
      pos += c & 15;
      if (pos > tbts) {
        if (noSt)
          err(0);
        break;
      }
      if (!c)
        err(2);
      if (sym < 256)
        buf[bt++] = sym;
      else if (sym == 256) {
        lpos = pos, lm = null;
        break;
      } else {
        var add = sym - 254;
        if (sym > 264) {
          var i = sym - 257, b = fleb[i];
          add = bits(dat, pos, (1 << b) - 1) + fl[i];
          pos += b;
        }
        var d = dm[bits16(dat, pos) & dms], dsym = d >> 4;
        if (!d)
          err(3);
        pos += d & 15;
        var dt = fd[dsym];
        if (dsym > 3) {
          var b = fdeb[dsym];
          dt += bits16(dat, pos) & (1 << b) - 1, pos += b;
        }
        if (pos > tbts) {
          if (noSt)
            err(0);
          break;
        }
        if (resize)
          cbuf(bt + 131072);
        var end = bt + add;
        if (bt < dt) {
          var shift = dl - dt, dend = Math.min(dt, end);
          if (shift + bt < 0)
            err(3);
          for (; bt < dend; ++bt)
            buf[bt] = dict[shift + bt];
        }
        for (; bt < end; ++bt)
          buf[bt] = buf[bt - dt];
      }
    }
    st.l = lm, st.p = lpos, st.b = bt, st.f = final;
    if (lm)
      final = 1, st.m = lbt, st.d = dm, st.n = dbt;
  } while (!final);
  return bt != buf.length && noBuf ? slc(buf, 0, bt) : buf.subarray(0, bt);
};
var et = /* @__PURE__ */ new u8(0);
var b2 = function(d, b) {
  return d[b] | d[b + 1] << 8;
};
var b4 = function(d, b) {
  return (d[b] | d[b + 1] << 8 | d[b + 2] << 16 | d[b + 3] << 24) >>> 0;
};
var b8 = function(d, b) {
  return b4(d, b) + b4(d, b + 4) * 4294967296;
};
function inflateSync(data, opts) {
  return inflt(data, { i: 2 }, opts && opts.out, opts && opts.dictionary);
}
var td = typeof TextDecoder != "undefined" && /* @__PURE__ */ new TextDecoder();
var tds = 0;
try {
  td.decode(et, { stream: true });
  tds = 1;
} catch (e) {
}
var dutf8 = function(d) {
  for (var r = "", i = 0; ; ) {
    var c = d[i++];
    var eb = (c > 127) + (c > 223) + (c > 239);
    if (i + eb > d.length)
      return { s: r, r: slc(d, i - 1) };
    if (!eb)
      r += String.fromCharCode(c);
    else if (eb == 3) {
      c = ((c & 15) << 18 | (d[i++] & 63) << 12 | (d[i++] & 63) << 6 | d[i++] & 63) - 65536, r += String.fromCharCode(55296 | c >> 10, 56320 | c & 1023);
    } else if (eb & 1)
      r += String.fromCharCode((c & 31) << 6 | d[i++] & 63);
    else
      r += String.fromCharCode((c & 15) << 12 | (d[i++] & 63) << 6 | d[i++] & 63);
  }
};
function strFromU8(dat, latin1) {
  if (latin1) {
    var r = "";
    for (var i = 0; i < dat.length; i += 16384)
      r += String.fromCharCode.apply(null, dat.subarray(i, i + 16384));
    return r;
  } else if (td) {
    return td.decode(dat);
  } else {
    var _a2 = dutf8(dat), s = _a2.s, r = _a2.r;
    if (r.length)
      err(8);
    return s;
  }
}
var slzh = function(d, b) {
  return b + 30 + b2(d, b + 26) + b2(d, b + 28);
};
var zh = function(d, b, z) {
  var fnl = b2(d, b + 28), fn = strFromU8(d.subarray(b + 46, b + 46 + fnl), !(b2(d, b + 8) & 2048)), es = b + 46 + fnl, bs = b4(d, b + 20);
  var _a2 = z && bs == 4294967295 ? z64e(d, es) : [bs, b4(d, b + 24), b4(d, b + 42)], sc = _a2[0], su = _a2[1], off = _a2[2];
  return [b2(d, b + 10), sc, su, fn, es + b2(d, b + 30) + b2(d, b + 32), off];
};
var z64e = function(d, b) {
  for (; b2(d, b) != 1; b += 4 + b2(d, b + 2))
    ;
  return [b8(d, b + 12), b8(d, b + 4), b8(d, b + 20)];
};
function unzipSync(data, opts) {
  var files = {};
  var e = data.length - 22;
  for (; b4(data, e) != 101010256; --e) {
    if (!e || data.length - e > 65558)
      err(13);
  }
  ;
  var c = b2(data, e + 8);
  if (!c)
    return {};
  var o = b4(data, e + 16);
  var z = o == 4294967295 || c == 65535;
  if (z) {
    var ze = b4(data, e - 12);
    z = b4(data, ze) == 101075792;
    if (z) {
      c = b4(data, ze + 32);
      o = b4(data, ze + 48);
    }
  }
  var fltr = opts && opts.filter;
  for (var i = 0; i < c; ++i) {
    var _a2 = zh(data, o, z), c_2 = _a2[0], sc = _a2[1], su = _a2[2], fn = _a2[3], no = _a2[4], off = _a2[5], b = slzh(data, off);
    o = no;
    if (!fltr || fltr({
      name: fn,
      size: sc,
      originalSize: su,
      compression: c_2
    })) {
      if (!c_2)
        files[fn] = slc(data, b, b + sc);
      else if (c_2 == 8)
        files[fn] = inflateSync(data.subarray(b, b + sc), { out: new u8(su) });
      else
        err(14, "unknown compression type " + c_2);
    }
  }
  return files;
}

// scripts/skill-runner.mjs
var ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
var sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
var exists = (path) => access(path).then(() => true, () => false);
var result = (data) => console.log("WORKBENCH_RESULT_JSON:" + JSON.stringify(data));
function validateRelease(release) {
  if (release.schema !== 1 || release.product !== "score-motion-workbench" || !/^workbench-[a-f0-9]{8,40}$/.test(release.release) || !/^[a-f0-9]{64}$/.test(release.sha256) || !Number.isSafeInteger(release.bytes) || release.bytes <= 0 || release.bytes > 256 * 1024 * 1024 || safePath(release.folder).length !== 1 || new URL(release.url).protocol !== "https:") {
    throw new Error("\u7A0B\u5E8F\u7248\u672C\u6216\u6821\u9A8C\u914D\u7F6E\u65E0\u6548\u3002");
  }
  return release;
}
function channel(config) {
  if (config.schema !== 2 || config.product !== "score-motion-workbench" || config.channel !== "latest-verified" || config.repository !== "xiaofengG0805/music-visualization" || config.asset !== "score-motion-workbench.zip" || config.folder !== "\u4E50\u8C31\u52A8\u753B\u5DE5\u4F5C\u53F0") throw new Error("Skill \u6700\u65B0\u6B63\u5F0F\u7248\u914D\u7F6E\u65E0\u6548\u3002");
  return config;
}
function releaseFromGitHub(metadata, config) {
  channel(config);
  if (metadata.draft !== false || metadata.prerelease !== false || !/^workbench-[a-f0-9]{8,40}$/.test(metadata.tag_name)) {
    throw new Error("\u6700\u65B0\u53D1\u5E03\u4E0D\u662F\u5DF2\u9A8C\u8BC1\u7684\u6B63\u5F0F\u7528\u6237\u7248\u3002");
  }
  const matches = metadata.assets?.filter((a) => a.name === config.asset) || [];
  if (matches.length !== 1) throw new Error("\u6B63\u5F0F\u7248\u7F3A\u5C11\u552F\u4E00\u7684\u7528\u6237\u7A0B\u5E8F ZIP\u3002");
  const asset = matches[0];
  const expectedUrl = `https://github.com/${config.repository}/releases/download/${metadata.tag_name}/${config.asset}`;
  if (asset.browser_download_url !== expectedUrl || !/^sha256:[a-f0-9]{64}$/.test(asset.digest || "")) {
    throw new Error("\u6B63\u5F0F\u7248\u4E0B\u8F7D\u6765\u6E90\u6216 SHA-256 \u6821\u9A8C\u503C\u65E0\u6548\uFF0C\u5DF2\u505C\u6B62\u3002");
  }
  return validateRelease({
    schema: 1,
    product: config.product,
    release: metadata.tag_name,
    sourceCommit: metadata.target_commitish,
    url: expectedUrl,
    sha256: asset.digest.slice(7),
    bytes: asset.size,
    folder: config.folder
  });
}
async function resolveRelease(config, dest, { offline = false, fetchImpl = fetch, token = process.env.WORKBENCH_GITHUB_TOKEN } = {}) {
  if (config.schema === 1) return validateRelease(config);
  channel(config);
  await noSymlink(dest);
  if (offline) {
    await noSymlink(join(dest, "selected-release.json"));
    const saved = JSON.parse(await readFile(join(dest, "selected-release.json"), "utf8").catch(() => {
      throw new Error("\u6CA1\u6709\u53EF\u7528\u7684\u5DF2\u5B89\u88C5\u7248\u672C\u8BB0\u5F55\uFF0C\u8BF7\u5148\u8054\u7F51\u5B89\u88C5\u4E00\u6B21\u3002");
    }));
    const release = validateRelease(saved);
    const expected = `https://github.com/${config.repository}/releases/download/${release.release}/${config.asset}`;
    if (release.url !== expected || release.folder !== config.folder) throw new Error("\u7F13\u5B58\u7248\u672C\u6765\u6E90\u4E0E\u672C Skill \u4E0D\u7B26\u3002");
    console.log(`\u4F7F\u7528\u5DF2\u6821\u9A8C\u7684\u672C\u5730\u7248\u672C\uFF1A${release.release}\uFF08\u672A\u68C0\u67E5\u6700\u65B0\u53D1\u5E03\uFF09\u3002`);
    return release;
  }
  console.log("\u6B63\u5728\u68C0\u67E5\u6700\u65B0\u901A\u8FC7\u9A8C\u8BC1\u7684\u6B63\u5F0F\u7528\u6237\u7248\u2026\u2026");
  try {
    const headers = { "Accept": "application/vnd.github+json", "User-Agent": "score-motion-workbench-skill" };
    if (token) headers.Authorization = `Bearer ${token}`;
    const response = await fetchImpl(`https://api.github.com/repos/${config.repository}/releases/latest`, {
      signal: AbortSignal.timeout(15e3),
      headers,
      cache: "no-store"
    });
    if (!response.ok) throw new Error(`GitHub HTTP ${response.status}`);
    const text = await response.text();
    if (text.length > 1024 * 1024) throw new Error("\u53D1\u5E03\u4FE1\u606F\u8FC7\u5927");
    return releaseFromGitHub(JSON.parse(text), config);
  } catch (error) {
    throw new Error(`\u6700\u65B0\u6B63\u5F0F\u7248\u68C0\u67E5\u5931\u8D25\uFF1A${error.message}\u3002\u5DF2\u6709\u7A0B\u5E8F\u4E0D\u4F1A\u88AB\u5220\u9664\uFF1B\u9700\u8981\u4F7F\u7528\u4E0A\u6B21\u7248\u672C\u65F6\u52A0 --offline\u3002`);
  }
}
async function rememberRelease(dest, release) {
  const target = join(dest, "selected-release.json");
  await noSymlink(target);
  const temporary = join(dest, `.selected-release-${randomUUID()}.json`);
  try {
    await writeFile(temporary, JSON.stringify(release, null, 2) + "\n", { flag: "wx" });
    await rename(temporary, target);
  } finally {
    await rm(temporary, { force: true });
  }
}
function safePath(name) {
  if (typeof name !== "string" || !name || name.includes("\\") || /^[\/]/.test(name) || /[\x00-\x1f\x7f:]/.test(name)) throw new Error(`\u4E0D\u5B89\u5168\u7684 ZIP \u8DEF\u5F84\uFF1A${name}`);
  const parts = name.replace(/\/$/, "").split("/");
  if (parts.some((p) => !p || p === "." || p === ".." || /[. ]$/.test(p) || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(p))) throw new Error(`\u4E0D\u5B89\u5168\u7684 ZIP \u8DEF\u5F84\uFF1A${name}`);
  return parts;
}
function inspectArchive(bytes, folder) {
  const b = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) {
    if (b.readUInt32LE(i) === 101010256 && i + 22 + b.readUInt16LE(i + 20) === b.length) {
      end = i;
      break;
    }
  }
  if (end < 0) throw new Error("\u4E0D\u662F\u5B8C\u6574 ZIP \u6587\u4EF6\u3002");
  const count = b.readUInt16LE(end + 10), start = b.readUInt32LE(end + 16), size = b.readUInt32LE(end + 12);
  if (b.readUInt16LE(end + 4) || b.readUInt16LE(end + 6) || count !== b.readUInt16LE(end + 8) || count === 65535 || count > 1e4 || start + size !== end) throw new Error("\u4E0D\u652F\u6301\u5206\u5377\u3001ZIP64 \u6216\u5F02\u5E38 ZIP\u3002");
  const entries = /* @__PURE__ */ new Map(), names = /* @__PURE__ */ new Set();
  let offset = start, total = 0;
  for (let i = 0; i < count; i++) {
    if (offset + 46 > end || b.readUInt32LE(offset) !== 33639248) throw new Error("ZIP \u76EE\u5F55\u635F\u574F\u3002");
    const n = b.readUInt16LE(offset + 28), extra = b.readUInt16LE(offset + 30), comment = b.readUInt16LE(offset + 32);
    if (offset + 46 + n + extra + comment > end) throw new Error("ZIP \u76EE\u5F55\u8D8A\u754C\u3002");
    const name = b.subarray(offset + 46, offset + 46 + n).toString("utf8");
    const parts = safePath(name), key = name.replace(/\/$/, "").normalize("NFC").toLowerCase();
    if (names.has(key)) throw new Error(`ZIP \u8DEF\u5F84\u91CD\u590D\uFF1A${name}`);
    names.add(key);
    const mode = b.readUInt32LE(offset + 38) >>> 16;
    const ignored = parts.some((p) => p === "__MACOSX" || p.startsWith(".") && p !== ".gitignore") || (mode & 61440) === 40960;
    const length = b.readUInt32LE(offset + 24);
    if (b.readUInt16LE(offset + 8) & 1) throw new Error("\u4E0D\u652F\u6301\u52A0\u5BC6 ZIP\u3002");
    total += length;
    if (length > 128 * 1024 * 1024 || total > 512 * 1024 * 1024) throw new Error("ZIP \u89E3\u538B\u4F53\u79EF\u8D85\u51FA\u9650\u5236\u3002");
    if (!ignored && parts[0] !== folder) throw new Error(`ZIP \u9876\u5C42\u76EE\u5F55\u4E0D\u7B26\uFF1A${name}`);
    entries.set(name, { ignored, mode, length });
    offset += 46 + n + extra + comment;
  }
  if (offset !== end) throw new Error("ZIP \u76EE\u5F55\u5927\u5C0F\u4E0D\u7B26\u3002");
  return entries;
}
async function extractArchive(bytes, stage, folder) {
  const entries = inspectArchive(bytes, folder);
  const unpacked = unzipSync(bytes, { filter(entry) {
    const meta = entries.get(entry.name);
    if (!meta || meta.length !== entry.originalSize) throw new Error("ZIP \u6587\u4EF6\u4E0E\u76EE\u5F55\u8BB0\u5F55\u4E0D\u7B26\u3002");
    return !meta.ignored;
  } });
  for (const [name, data] of Object.entries(unpacked)) {
    const path = join(stage, ...safePath(name));
    if (!path.startsWith(resolve(stage) + sep)) throw new Error("ZIP \u8DEF\u5F84\u8D8A\u754C\u3002");
    if (name.endsWith("/")) {
      await mkdir(path, { recursive: true });
      continue;
    }
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, data, { flag: "wx" });
    const meta = entries.get(name);
    if (process.platform !== "win32") await chmod(path, meta.mode & 73 ? 493 : 420);
  }
}
async function noSymlink(path) {
  let current = resolve(path);
  while (true) {
    const s = await lstat(current).catch((e) => {
      if (e.code === "ENOENT") return null;
      throw e;
    });
    if (s?.isSymbolicLink()) throw new Error(`\u5B89\u88C5\u8DEF\u5F84\u4E0D\u80FD\u5305\u542B\u8F6F\u94FE\u63A5\uFF1A${current}`);
    const parent = dirname(current);
    if (parent === current) break;
    current = parent;
  }
}
async function verifyProduct(product) {
  const manifest = JSON.parse(await readFile(join(product, "app/package-manifest.json"), "utf8"));
  if (manifest.format !== 1 || !Array.isArray(manifest.files) || !manifest.files.length) throw new Error("\u7A0B\u5E8F\u6E05\u5355\u65E0\u6548\u3002");
  const seen = /* @__PURE__ */ new Set();
  for (const entry of manifest.files) {
    const path = join(product, ...safePath(entry.path));
    if (seen.has(entry.path) || !/^[a-f0-9]{64}$/.test(entry.sha256)) throw new Error("\u7A0B\u5E8F\u6E05\u5355\u6761\u76EE\u65E0\u6548\u3002");
    seen.add(entry.path);
    await noSymlink(path);
    if (sha(await readFile(path)) !== entry.sha256) throw new Error(`\u7A0B\u5E8F\u6587\u4EF6\u5DF2\u4FEE\u6539\u6216\u635F\u574F\uFF1A${entry.path}\u3002\u8BF7\u4FDD\u7559\u4FEE\u6539\u5E76\u4F7F\u7528\u65B0\u7684\u5B89\u88C5\u76EE\u5F55\u3002`);
  }
  for (const name of ["app/scripts/start.mjs", "app/package-lock.json", "app/public/soundfonts/MS-Basic.sf3", "\u793A\u4F8B\u7D20\u6750/practice.musicxml", "\u793A\u4F8B\u7D20\u6750/practice.mid"]) {
    if (!seen.has(name)) throw new Error(`\u7A0B\u5E8F\u6E05\u5355\u7F3A\u5C11\u5FC5\u9700\u6587\u4EF6\uFF1A${name}`);
  }
  return manifest.files.length;
}
async function verifyZip(path, release) {
  const bytes = await readFile(path);
  if (bytes.length !== release.bytes || sha(bytes) !== release.sha256) throw new Error("\u7A0B\u5E8F ZIP \u7684\u5927\u5C0F\u6216 SHA-256 \u4E0D\u7B26\uFF0C\u5DF2\u505C\u6B62\uFF0C\u672A\u6267\u884C\u5176\u4E2D\u4EE3\u7801\u3002");
  return bytes;
}
async function download(url, output, expectedBytes) {
  if (new URL(url).protocol !== "https:") throw new Error("\u4E0B\u8F7D\u5730\u5740\u5FC5\u987B\u4F7F\u7528 HTTPS\u3002");
  console.log(`\u6B63\u5728\u4E0B\u8F7D\u5B8C\u6574\u7A0B\u5E8F\uFF08\u7EA6 ${(expectedBytes / 1024 / 1024).toFixed(1)} MiB\uFF09\u2026\u2026`);
  const response = await fetch(url, { signal: AbortSignal.timeout(12e4) });
  if (!response.ok || !response.body) throw new Error(`\u4E0B\u8F7D\u5931\u8D25\uFF1AHTTP ${response.status}\uFF1B\u8BF7\u68C0\u67E5\u516C\u5F00 Release \u7684\u8BBF\u95EE\u6743\u9650\u548C\u7F51\u7EDC\u3002`);
  let total = 0;
  const source = Readable.fromWeb(response.body);
  source.on("data", (data) => {
    total += data.length;
    if (total > expectedBytes) source.destroy(new Error("\u4E0B\u8F7D\u4F53\u79EF\u4E0E\u53D1\u5E03\u8BB0\u5F55\u4E0D\u7B26\u3002"));
  });
  await pipeline(source, createWriteStream(output, { flags: "wx" }));
}
async function install(dest, release, archive, { offline = false } = {}) {
  await noSymlink(dest);
  await mkdir(dest, { recursive: true });
  const version = join(dest, "releases", release.release), product = join(version, release.folder);
  await noSymlink(version);
  const stamp = join(version, "skill-install.json");
  if (await exists(version)) {
    const old = JSON.parse(await readFile(stamp, "utf8").catch(() => {
      throw new Error("\u76EE\u6807\u7248\u672C\u76EE\u5F55\u5DF2\u5B58\u5728\u4F46\u6CA1\u6709\u5B89\u88C5\u8BB0\u5F55\uFF1B\u8BF7\u4F7F\u7528\u65B0\u7684\u5B89\u88C5\u76EE\u5F55\u3002");
    }));
    if (old.sha256 !== release.sha256) throw new Error("\u5DF2\u6709\u7248\u672C\u4E0E\u672C Skill \u4E0D\u7B26\uFF1B\u8BF7\u4F7F\u7528\u65B0\u7684\u5B89\u88C5\u76EE\u5F55\u3002");
    await verifyProduct(product);
    return { product, reused: true };
  }
  await noSymlink(join(dest, "cache"));
  await mkdir(join(dest, "cache"), { recursive: true });
  await mkdir(join(dest, "releases"), { recursive: true });
  const lockPath = join(dest, ".skill-install.lock");
  const lock = await open(lockPath, "wx").catch(() => {
    throw new Error("\u53E6\u4E00\u4E2A\u5B89\u88C5\u8FDB\u7A0B\u6B63\u5728\u5DE5\u4F5C\uFF0C\u6216\u4E0A\u6B21\u5F02\u5E38\u9000\u51FA\u7559\u4E0B .skill-install.lock\u3002\u8BF7\u6838\u5B9E\u540E\u5904\u7406\uFF0C\u4E0D\u8981\u5E76\u884C\u5B89\u88C5\u3002");
  });
  const stage = join(dest, ".stage-" + randomUUID()), partial = join(dest, "cache", ".download-" + randomUUID());
  try {
    const path = archive ? resolve(archive) : join(dest, "cache", release.release + ".zip");
    let bytes;
    if (await exists(path)) bytes = await verifyZip(path, release);
    else {
      if (archive) throw new Error(`\u672C\u5730 ZIP \u4E0D\u5B58\u5728\uFF1A${path}`);
      if (offline) throw new Error("\u79BB\u7EBF\u7F13\u5B58\u4E2D\u7F3A\u5C11\u5DF2\u6821\u9A8C\u7684\u7A0B\u5E8F ZIP\uFF0C\u8BF7\u5148\u8054\u7F51\u5B89\u88C5\u3002");
      await download(release.url, partial, release.bytes);
      bytes = await verifyZip(partial, release);
      await rename(partial, path);
    }
    await mkdir(stage);
    await extractArchive(bytes, stage, release.folder);
    await verifyProduct(join(stage, release.folder));
    await writeFile(join(stage, "skill-install.json"), JSON.stringify({ schema: 1, release: release.release, sha256: release.sha256 }, null, 2));
    await rename(stage, version);
    return { product, reused: false };
  } finally {
    await lock.close();
    await rm(lockPath, { force: true });
    await rm(stage, { recursive: true, force: true });
    await rm(partial, { force: true });
  }
}
function kill(child, signal = "SIGTERM") {
  try {
    if (process.platform !== "win32") process.kill(-child.pid, signal);
    else spawnSync("taskkill.exe", ["/PID", String(child.pid), "/T", "/F"], { stdio: "ignore", timeout: 5e3 });
  } catch (e) {
    if (e.code !== "ESRCH") throw e;
  }
}
async function runBounded(command, args, options, ms) {
  const child = spawn(command, args, { ...options, detached: process.platform !== "win32" });
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    kill(child);
  }, ms);
  const hardTimer = setTimeout(() => kill(child, "SIGKILL"), ms + 3e3);
  const forward = () => kill(child, "SIGINT");
  process.once("SIGINT", forward);
  process.once("SIGTERM", forward);
  try {
    await new Promise((ok, fail) => {
      child.once("error", fail);
      child.once("exit", (code, signal) => code === 0 && !timedOut ? ok() : fail(new Error(timedOut ? `\u73AF\u5883\u51C6\u5907\u8D85\u8FC7 ${ms / 1e3} \u79D2\uFF0C\u5DF2\u7EC8\u6B62\u8FDB\u7A0B\u3002` : `\u73AF\u5883\u51C6\u5907\u5931\u8D25\uFF1A\u9000\u51FA\u7801 ${code}\uFF0C\u4FE1\u53F7 ${signal || "\u65E0"}\u3002\u8BF7\u67E5\u770B\u4E0A\u65B9\u5B8C\u6574\u9519\u8BEF\u3002`)));
    });
  } finally {
    clearTimeout(timer);
    clearTimeout(hardTimer);
    process.removeListener("SIGINT", forward);
    process.removeListener("SIGTERM", forward);
  }
}
async function probe(app, port) {
  const identity = sha(await realpath(app));
  try {
    const response = await fetch(`http://127.0.0.1:${port}/__workbench/status`, { signal: AbortSignal.timeout(1e3) });
    const data = await response.json();
    return data.app === "score-motion-workbench" && data.identity === identity;
  } catch {
    return false;
  }
}
async function startService(app, port, noOpen, env, ready) {
  const args = [join(app, "scripts/start.mjs"), "--port", String(port)];
  if (noOpen) args.push("--no-open");
  const child = spawn(process.execPath, args, { cwd: app, env, stdio: "inherit", detached: process.platform !== "win32" });
  const forward = () => kill(child, "SIGINT");
  process.once("SIGINT", forward);
  process.once("SIGTERM", forward);
  let polling = false, announced = false;
  const timer = setTimeout(() => {
    console.error("\u542F\u52A8\u8D85\u8FC7 45 \u79D2\uFF0C\u6B63\u5728\u505C\u6B62\u672C\u6B21\u8FDB\u7A0B\u3002");
    kill(child);
  }, 45e3);
  const hardTimer = setTimeout(() => kill(child, "SIGKILL"), 48e3);
  const interval = setInterval(async () => {
    if (polling || announced) return;
    polling = true;
    try {
      if (await probe(app, port)) {
        announced = true;
        clearTimeout(timer);
        clearTimeout(hardTimer);
        clearInterval(interval);
        result(ready);
      }
    } finally {
      polling = false;
    }
  }, 200);
  try {
    await new Promise((ok, fail) => {
      child.once("error", fail);
      child.once("exit", (code) => code === 0 && announced ? ok() : fail(new Error(`\u5DE5\u4F5C\u53F0\u8FDB\u7A0B\u9000\u51FA\uFF1A${code}\u3002\u8BF7\u68C0\u67E5\u7AEF\u53E3\u5360\u7528\u548C\u4E0A\u65B9\u9519\u8BEF\u3002`)));
    });
  } finally {
    clearInterval(interval);
    clearTimeout(timer);
    clearTimeout(hardTimer);
    process.removeListener("SIGINT", forward);
    process.removeListener("SIGTERM", forward);
  }
}
async function main(argv, skillDir = ROOT) {
  const [major, minor] = process.versions.node.split(".").map(Number);
  if (!(major >= 24 || major === 22 && minor >= 12)) throw new Error("\u9700\u8981 Node.js 24 \u6216 22.12+ \u7684 22.x\u3002\u8BF7\u4F7F\u7528\u672C Skill \u7684 bootstrap \u5165\u53E3\u3002");
  const command = argv[0];
  if (!["install", "prepare", "start", "status"].includes(command)) throw new Error("\u547D\u4EE4\uFF1Ainstall | prepare | start | status\uFF0C\u5FC5\u987B\u63D0\u4F9B --dest <\u72EC\u7ACB\u5B89\u88C5\u76EE\u5F55>\u3002");
  const values = { port: "5173", timeout: "600" };
  for (let i = 1; i < argv.length; i++) {
    if (argv[i] === "--no-open") {
      values.noOpen = true;
      continue;
    }
    if (argv[i] === "--offline") {
      values.offline = true;
      continue;
    }
    if (!["--dest", "--port", "--timeout", "--archive"].includes(argv[i]) || !argv[i + 1] || argv[i + 1].startsWith("--")) throw new Error(`\u53C2\u6570\u65E0\u6548\uFF1A${argv[i]}`);
    values[argv[i].slice(2)] = argv[++i];
  }
  if (!values.dest) throw new Error("\u8BF7\u63D0\u4F9B --dest <\u72EC\u7ACB\u5B89\u88C5\u76EE\u5F55>\u3002");
  const dest = resolve(values.dest), port = Number(values.port), timeout = Number(values.timeout);
  if (!Number.isInteger(port) || port < 1024 || port > 65535 || !Number.isInteger(timeout) || timeout < 1 || timeout > 1800) throw new Error("\u7AEF\u53E3\u987B\u4E3A 1024\u201365535\uFF1B\u73AF\u5883\u51C6\u5907\u8D85\u65F6\u987B\u4E3A 1\u20131800 \u79D2\u3002");
  const config = JSON.parse(await readFile(join(skillDir, "release.json"), "utf8"));
  if (command === "status" && config.schema === 2 && !await exists(join(dest, "selected-release.json"))) {
    channel(config);
    result({ status: "not_installed", directory: dest, url: `http://127.0.0.1:${port}/` });
    return;
  }
  const release = await resolveRelease(config, dest, { offline: values.offline || command === "status" });
  const product = join(dest, "releases", release.release, release.folder), app = join(product, "app");
  const info = { release: release.release, sha256: release.sha256, directory: product, app, examples: join(product, "\u793A\u4F8B\u7D20\u6750"), url: `http://127.0.0.1:${port}/`, launcher: join(product, process.platform === "win32" ? "02_\u542F\u52A8_Windows.cmd" : "01_\u542F\u52A8_Mac.command") };
  if (command === "status") {
    if (!await exists(app)) {
      result({ status: "not_installed", ...info });
      return;
    }
    await verifyProduct(product);
    result({ status: await probe(app, port) ? "ready" : "stopped", ...info });
    return;
  }
  const installed = await install(dest, release, values.archive, { offline: values.offline });
  await rememberRelease(dest, release);
  if (command === "install") {
    result({ status: "installed", reused: installed.reused, ...info });
    return;
  }
  if (command === "start" && await probe(app, port)) {
    result({ status: "ready", reused: true, ...info });
    return;
  }
  await noSymlink(join(dest, "cache/npm"));
  const env = { ...process.env, NPM_CONFIG_CACHE: join(dest, "cache/npm"), NPM_CONFIG_FETCH_RETRIES: "0", NPM_CONFIG_FETCH_TIMEOUT: "30000", NPM_CONFIG_UPDATE_NOTIFIER: "false", PATH: dirname(process.execPath) + (process.platform === "win32" ? ";" : ":") + (process.env.PATH || "") };
  await runBounded(process.execPath, [join(app, "scripts/start.mjs"), "--check"], { cwd: app, env, stdio: "inherit" }, timeout * 1e3);
  if (command === "prepare") {
    result({ status: "prepared", ...info });
    return;
  }
  await startService(app, port, values.noOpen, env, { status: "ready", reused: false, ...info });
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(error.stack || error.message);
    result({ status: "error", message: error.message });
    process.exitCode = 1;
  });
}
export {
  extractArchive,
  inspectArchive,
  install,
  main,
  probe,
  releaseFromGitHub,
  resolveRelease,
  runBounded,
  safePath,
  validateRelease,
  verifyProduct
};
