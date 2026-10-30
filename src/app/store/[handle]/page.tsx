"use client";
import dynamic from 'next/dynamic';

const StoreContent = dynamic(() => import('./StoreContent'), { 
  ssr: false,
  loading: () => <div className="p-8 text-center text-gray-500 min-h-screen bg-gray-50 dark:bg-black"></div>
});

export default function StorePage() {
  return <StoreContent />;
}