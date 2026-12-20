/*
  Unduh data wilayah Indonesia (provinsi, kota/kabupaten, kecamatan) supaya website
  tidak perlu mengambil dari internet lagi. Cukup dijalankan SEKALI:

      node unduh-wilayah.js

  Hasilnya disimpan di folder assets/wilayah/ . Setelah itu upload ulang foldernya ke hosting.
  Butuh Node.js versi 18 atau lebih baru dan koneksi internet.
  Sumber data: https://github.com/emsifa/api-wilayah-indonesia
*/
const fs = require("fs"), path = require("path");
const BASES = ["https://emsifa.github.io/api-wilayah-indonesia/api/", "https://www.emsifa.com/api-wilayah-indonesia/api/"];
const OUT = path.join(__dirname, "assets", "wilayah");

async function get(p) {
  for (let t = 0; t < 3; t++) for (const b of BASES) {
    try { const r = await fetch(b + p + ".json"); if (r.ok) return await r.json(); } catch (e) {}
  }
  throw new Error("Gagal mengunduh " + p);
}
function save(p, data) {
  const f = path.join(OUT, p + ".json");
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify(data));
}
(async () => {
  const prov = await get("provinces"); save("provinces", prov);
  let kab = 0, kec = 0;
  for (const p of prov) {
    const regs = await get("regencies/" + p.id); save("regencies/" + p.id, regs); kab += regs.length;
    for (const r of regs) {
      const ds = await get("districts/" + r.id); save("districts/" + r.id, ds); kec += ds.length;
    }
    console.log(p.name + " selesai");
  }
  console.log("Selesai: " + prov.length + " provinsi, " + kab + " kota/kabupaten, " + kec + " kecamatan.");
})().catch(e => { console.error(e.message); process.exit(1); });
