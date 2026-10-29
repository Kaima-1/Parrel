export default function Home() {
  return (
    <div className="flex min-h-screen bg-gray-50 text-gray-900">
      {/* Side Navigation (Desktop) */}
      <aside className="hidden md:flex flex-col w-64 border-r border-gray-200 bg-white p-6">
        <h1 className="text-2xl font-bold mb-8">FashionApp</h1>
        <nav className="flex flex-col gap-4">
          <a href="#" className="font-medium text-blue-600">Home</a>
          <a href="#" className="font-medium text-gray-600 hover:text-gray-900">Search</a>
          <a href="#" className="font-medium text-gray-600 hover:text-gray-900">Chat</a>
          <a href="#" className="font-medium text-gray-600 hover:text-gray-900">Me</a>
        </nav>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 p-6">
        <h2 className="text-xl font-semibold mb-4">Home Feed</h2>
        <p className="text-gray-500">This is where the feed will go.</p>
      </main>
    </div>
  );
}