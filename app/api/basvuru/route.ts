import { NextResponse } from "next/server"

export async function POST() {
  return NextResponse.json(
    {
      error: "Şu anda sınav başvurusu alınmamaktadır. İlginiz için teşekkür ederiz.",
    },
    { status: 403 }
  )
}
