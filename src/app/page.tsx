const navItems = [
  { label: "Home", href: "#", active: true },
  { label: "Search", href: "#", active: false },
  { label: "Chat", href: "#", active: false },
  { label: "Me", href: "#", active: false },
];

const posts = [
  {
    author: "Mia Chen",
    handle: "@miastyle",
    time: "2h",
    body: "Layering neutrals for the transition into autumn. The oversized blazer is doing all the work here.",
    tag: "#OOTD",
    likes: 128,
    comments: 14,
  },
  {
    author: "Noah Park",
    handle: "@noahwears",
    time: "5h",
    body: "Found the perfect vintage denim jacket at a local market. Fit is everything.",
    tag: "#Vintage",
    likes: 86,
    comments: 9,
  },
  {
    author: "Ava Ruiz",
    handle: "@avaruiz",
    time: "1d",
    body: "Minimal silver accessories are my go-to for elevating a simple outfit.",
    tag: "#Accessories",
    likes: 203,
    comments: 27,
  },
];

const trendingProducts = [
  { name: "Oversized Linen Blazer", price: "$128", tag: "Trending" },
  { name: "Vintage Straight Denim", price: "$89", tag: "Popular" },
  { name: "Chunky Knit Cardigan", price: "$74", tag: "New" },
  { name: "Minimal Silver Hoops", price: "$32", tag: "Hot" },
  { name: "Leather Crossbody Bag", price: "$156", tag: "Editor's Pick" },
];

export default function Home() {
  return (
    <div className="min-h-screen bg-gray-100 text-gray-900">
      {/* Column 1: Fixed sidebar navigation */}
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 flex-col border-r border-gray-200 bg-white p-6 lg:flex">
        <h1 className="mb-10 text-2xl font-bold tracking-tight">FashionApp</h1>
        <nav className="flex flex-col gap-2">
          {navItems.map((item) => (
            <a
              key={item.label}
              href={item.href}
              className={`rounded-xl px-4 py-3 text-sm font-medium transition-colors ${
                item.active
                  ? "bg-gray-900 text-white"
                  : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
              }`}
            >
              {item.label}
            </a>
          ))}
        </nav>
        <div className="mt-auto rounded-xl bg-gray-50 p-4">
          <p className="text-sm font-semibold">Discover your style</p>
          <p className="mt-1 text-xs text-gray-500">
            Follow creators and shop the looks you love.
          </p>
        </div>
      </aside>

      {/* Offset for the fixed sidebar */}
      <div className="lg:pl-64">
        <div className="mx-auto flex max-w-7xl gap-6 px-4 pb-24 pt-6 sm:px-6 lg:pb-6">
          {/* Column 2: Main feed */}
          <main className="min-w-0 flex-1">
            <div className="mb-6 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-semibold">Home Feed</h2>
                <p className="text-sm text-gray-500">Fresh looks from people you follow.</p>
              </div>
              <button
                type="button"
                className="rounded-full bg-gray-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-gray-700"
              >
                New Post
              </button>
            </div>

            <div className="space-y-4">
              {posts.map((post) => (
                <article
                  key={post.handle}
                  className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm"
                >
                  <header className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gray-200 text-sm font-semibold text-gray-700">
                      {post.author.charAt(0)}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{post.author}</p>
                      <p className="truncate text-xs text-gray-500">
                        {post.handle} · {post.time}
                      </p>
                    </div>
                  </header>

                  <p className="mt-4 text-sm leading-relaxed text-gray-700">{post.body}</p>
                  <p className="mt-2 text-sm font-medium text-blue-600">{post.tag}</p>

                  <div className="mt-4 h-56 w-full rounded-xl bg-gradient-to-br from-gray-200 via-gray-100 to-gray-300" />

                  <footer className="mt-4 flex items-center gap-6 text-sm text-gray-500">
                    <button type="button" className="hover:text-gray-900">
                      {post.likes} Likes
                    </button>
                    <button type="button" className="hover:text-gray-900">
                      {post.comments} Comments
                    </button>
                    <button type="button" className="ml-auto hover:text-gray-900">
                      Share
                    </button>
                  </footer>
                </article>
              ))}
            </div>
          </main>

          {/* Column 3: Trending products sidebar */}
          <aside className="hidden w-80 shrink-0 xl:block">
            <div className="sticky top-6 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
              <h2 className="text-base font-semibold">Trending Products</h2>
              <p className="mt-1 text-xs text-gray-500">What everyone is shopping right now.</p>

              <ul className="mt-5 space-y-4">
                {trendingProducts.map((product, index) => (
                  <li key={product.name} className="flex items-start gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gray-100 text-xs font-semibold text-gray-600">
                      {index + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{product.name}</p>
                      <p className="text-xs text-gray-500">
                        {product.price} · {product.tag}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>

              <button
                type="button"
                className="mt-6 w-full rounded-xl border border-gray-200 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50"
              >
                View all products
              </button>
            </div>
          </aside>
        </div>
      </div>

      {/* Mobile navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-20 flex border-t border-gray-200 bg-white lg:hidden">
        {navItems.map((item) => (
          <a
            key={item.label}
            href={item.href}
            className={`flex-1 py-3 text-center text-sm font-medium ${
              item.active ? "text-gray-900" : "text-gray-500 hover:text-gray-900"
            }`}
          >
            {item.label}
          </a>
        ))}
      </nav>
    </div>
  );
}
