import { NextRequest, NextResponse } from "next/server";
import { validateCheckoutOrder } from "@/lib/checkout/validation";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid JSON request payload.",
        },
        { status: 400 }
      );
    }

    const validationResult = await validateCheckoutOrder(body);

    if (!validationResult.success) {
      return NextResponse.json(validationResult, { status: 400 });
    }

    return NextResponse.json(validationResult, { status: 200 });
  } catch (error: any) {
    console.error("Unhandled error in /api/checkout/validate:", error);
    return NextResponse.json(
      {
        success: false,
        error: "An unexpected server error occurred while validating checkout.",
      },
      { status: 500 }
    );
  }
}
