import { RIZE_MAHALLELER } from "./rize/adres"
import { RIZE_ILETISIM } from "./rize/iletisim"
import { RIZE_MESLEKLER } from "./rize/meslekler"
import { RIZE_OKULLAR } from "./rize/okullar"
import { RIZE_SINIFLAR } from "./rize/siniflar"
import { TRABZON_MAHALLELER } from "./trabzon/adres"
import { TRABZON_ILETISIM } from "./trabzon/iletisim"
import { TRABZON_MESLEKLER } from "./trabzon/meslekler"
import { TRABZON_OKULLAR } from "./trabzon/okullar"
import { TRABZON_SINIFLAR } from "./trabzon/siniflar"
import { SUBE_KODLARI, type SubeKod, type SubeVeri } from "./tanim"

/**
 * Her şubenin form verisi tamamen kendine aittir; şubeler hiçbir liste paylaşmaz.
 * Bu modül yalnızca sunucuda kullanılır; istemciye sadece ilgili şubenin verisi prop olarak gönderilir.
 */
const SUBE_VERILERI: Record<SubeKod, SubeVeri> = {
  rize: {
    kod: "rize",
    ad: "Rize",
    il: "Rize",
    okullar: RIZE_OKULLAR,
    mahalleler: RIZE_MAHALLELER,
    meslekler: RIZE_MESLEKLER,
    siniflar: RIZE_SINIFLAR,
    iletisim: RIZE_ILETISIM,
  },
  trabzon: {
    kod: "trabzon",
    ad: "Trabzon",
    il: "Trabzon",
    okullar: TRABZON_OKULLAR,
    mahalleler: TRABZON_MAHALLELER,
    meslekler: TRABZON_MESLEKLER,
    siniflar: TRABZON_SINIFLAR,
    iletisim: TRABZON_ILETISIM,
  },
}

export function subeVerisi(kod: string): SubeVeri | undefined {
  return (SUBE_KODLARI as readonly string[]).includes(kod) ? SUBE_VERILERI[kod as SubeKod] : undefined
}

export function subeVerisiAdIle(ad: string): SubeVeri | undefined {
  return Object.values(SUBE_VERILERI).find((s) => s.ad === ad)
}
