import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Help centre | Parrel",
  description: "Answers about ordering, delivery, refunds, selling and your account on Parrel.",
  alternates: { canonical: "/help" },
};

const SECTIONS: { title: string; items: { q: string; a: string }[] }[] = [
  {
    title: "Buying",
    items: [
      { q: "How do I place an order?", a: "Open a product, choose a size or option if there is one, and add it to your cart. Open your cart, check the delivery details and pay at checkout. You get a notification as soon as the seller has your order." },
      { q: "How can I pay?", a: "Payment is by card through Paystack. Your full card number never reaches Parrel, and the seller does not see any of your card details." },
      { q: "Where is my order?", a: "Open Settings, then My orders, and tap the order. You see its stage and, once the seller ships it, the delivery details they added. You also get a notification at every stage." },
      { q: "What if my order does not arrive or is not what I ordered?", a: "Open the order and tap the option to report a problem, or use Get help with this order. The money is held safely until you confirm delivery, so you are protected while we sort it out." },
      { q: "Can I cancel an order?", a: "You can cancel until the seller starts packing it. Open the order and tap Cancel. After that, use the report option on the order." },
      { q: "Can I ask the seller a question before I buy?", a: "Yes. Scroll down on the product page to Questions and answers, type your question and tap Ask. The seller answers there, so other shoppers can read it too, and you get a notice when it is answered. You need to be signed in." },
      { q: "How do refunds work?", a: "If a refund is agreed, it goes back to the card you paid with. How long it takes to show depends on your bank. Read the Refund policy for the details." },
    ],
  },
  {
    title: "Selling",
    items: [
      { q: "How do I open a store?", a: "Go to Settings and open your store, or choose Open your store from the menu. Pick a name and a store link, then add your logo, a banner and your delivery areas." },
      { q: "How do I add products?", a: "In your dashboard open Products and tap Add product. You can add up to 10 pictures, sizes and options, and set the price and stock. To add many at once, use Import with a CSV file." },
      { q: "How and when do I get paid?", a: "When a buyer pays, the money is held. After the order is delivered and confirmed, or after the confirmation period passes with no problem, it moves to your balance and you can request a payout to your bank account. Read the Seller policy for the details." },
      { q: "How do I ship an order?", a: "Open Orders in your dashboard. Tap Mark as packed, print the packing slip if you like, hand the parcel to your courier, then tap Mark as shipped and add the courier name or tracking link." },
      { q: "How do I answer questions and reply to reviews?", a: "Open Questions in your dashboard to see what shoppers asked, waiting ones first, and tap Answer. To reply to a review, open your product, find the review and tap Reply. Your replies are public. You can also add a private note to any order, which only you can see." },
      { q: "Will I know when a product is running low?", a: "Yes. You get a notice when a product reaches its low stock number and again when it sells out. Set the low stock number when you edit the product." },
      { q: "Why can I not message a buyer directly?", a: "Buyers and sellers do not message each other on Parrel. This protects both sides. Everything about an order is shown on the order itself, and our team helps if something goes wrong. Questions about a product are different: shoppers ask them in public on the product page, and the seller answers there." },
    ],
  },
  {
    title: "Your account",
    items: [
      { q: "I forgot my password.", a: "On the log in page tap Forgot password, enter your email and open the link we send. The link works for one hour. Check your spam folder if it does not arrive." },
      { q: "How do I change my email or password?", a: "Open Settings, then Account. You can change your password or your email there, and log out of all devices if you think someone else has your login." },
      { q: "How do I delete my account?", a: "Open Settings, then Account, then Delete account. This removes your profile, posts, files and saved items. You can download a copy of your data first from the same area." },
      { q: "How do I report something or block someone?", a: "Tap the three dots on a post, product or profile to report it or block the person. Reports are reviewed by our team. Our Community guidelines explain what is not allowed." },
    ],
  },
];

export default function HelpCentre() {
  return (
    <main className="min-h-screen bg-white dark:bg-black text-gray-900 dark:text-gray-100">
      <div className="max-w-2xl mx-auto px-5 py-10">
        <Link href="/" className="text-sm font-semibold text-gray-500 hover:underline">Back to Parrel</Link>
        <h1 className="text-3xl font-black mt-4">Help centre</h1>
        <p className="text-gray-500 mt-2">Quick answers. If you cannot find yours, write to us and we will reply in the app.</p>

        {SECTIONS.map((s) => (
          <section key={s.title} className="mt-8">
            <h2 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">{s.title}</h2>
            <div className="rounded-2xl border border-gray-200 dark:border-gray-800 divide-y divide-gray-100 dark:divide-gray-800 overflow-hidden">
              {s.items.map((i) => (
                <details key={i.q} className="group px-4 py-3">
                  <summary className="cursor-pointer list-none flex items-center justify-between gap-3 font-semibold text-[15px]">{i.q}<span className="text-gray-400 group-open:rotate-180 transition-transform shrink-0">&#9662;</span></summary>
                  <p className="mt-2 text-sm text-gray-600 dark:text-gray-300 leading-relaxed">{i.a}</p>
                </details>
              ))}
            </div>
          </section>
        ))}

        <div className="mt-10 rounded-2xl bg-gray-50 dark:bg-[#0A084B] p-5">
          <p className="font-bold">Still need help?</p>
          <p className="text-sm text-gray-500 mt-1">Send us a message and we will answer inside the app.</p>
          <Link href="/settings/help" className="inline-block mt-3 h-11 leading-[2.75rem] px-6 rounded-full bg-black dark:bg-white text-white dark:text-black font-bold text-sm">Contact the Parrel team</Link>
        </div>

        <p className="mt-8 text-xs text-gray-500">Read our <Link href="/terms" className="underline">Terms</Link>, <Link href="/privacy" className="underline">Privacy policy</Link>, <Link href="/refund-policy" className="underline">Refund policy</Link>, <Link href="/seller-policy" className="underline">Seller policy</Link> and <Link href="/guidelines" className="underline">Community guidelines</Link>.</p>
      </div>
    </main>
  );
}
