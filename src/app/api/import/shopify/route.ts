import { NextResponse } from "next/server";

// This is the API route that Shopify will redirect back to after a user logs in.
// In the future, you will swap the `client_id` and `client_secret` with your actual Shopify App credentials.
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const shop = searchParams.get("shop");

  if (!code || !shop) {
    return NextResponse.json({ error: "Missing code or shop parameter" }, { status: 400 });
  }

  try {
    // 1. Exchange the authorization code for a permanent access token
    // const response = await fetch(`https://${shop}/admin/oauth/access_token`, {
    //   method: 'POST',
    //   headers: { 'Content-Type': 'application/json' },
    //   body: JSON.stringify({
    //     client_id: process.env.SHOPIFY_CLIENT_ID,
    //     client_secret: process.env.SHOPIFY_CLIENT_SECRET,
    //     code
    //   })
    // });
    // const { access_token } = await response.json();

    // 2. Fetch products using the access token
    // const productsResponse = await fetch(`https://${shop}/admin/api/2024-01/products.json`, {
    //   headers: { 'X-Shopify-Access-Token': access_token }
    // });
    
    // 3. Parse and insert into Supabase (similar to the CSV parser)
    
    return NextResponse.json({ message: "Shopify OAuth successful. Sync in progress..." });
  } catch (error) {
    return NextResponse.json({ error: "Failed to connect to Shopify" }, { status: 500 });
  }
}