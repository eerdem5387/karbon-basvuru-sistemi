// TC Kimlik No algoritma kontrolü (başvuru formu ve sınav giriş belgesi sorgusu kullanır)
export const tcKimlikValidator = (tc: string): boolean => {
  if (!/^\d{11}$/.test(tc)) return false

  const digits = tc.split("").map(Number)
  if (digits[0] === 0) return false

  const sum1 = (digits[0] + digits[2] + digits[4] + digits[6] + digits[8]) * 7
  const sum2 = digits[1] + digits[3] + digits[5] + digits[7]
  // JS'de % negatif sonuç verebilir; matematiksel mod için +10 eklenir
  const digit10 = (((sum1 - sum2) % 10) + 10) % 10
  if (digits[9] !== digit10) return false

  const digit11 = digits.slice(0, 10).reduce((a, b) => a + b, 0) % 10
  return digits[10] === digit11
}
