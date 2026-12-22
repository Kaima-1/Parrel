"use client";
import Navbar from "@/components/layout/Navbar";
import { PageHeader } from "@/components/ui/Surface";
import { Skeleton } from "@/components/ui/Skeleton";
export default function FitPageSkeleton({ title }: { title: string }) {
  return <div className="ui-page flex flex-col md:flex-row min-h-screen"><Navbar hideTopBar/><main className="flex-1 min-w-0 pb-28">
    <PageHeader title={title} back="/profile"/><div className="ui-wrap pt-4 space-y-4"><div className="ui-card p-5 space-y-4">
      <Skeleton className="h-6 w-40"/><Skeleton className="h-48 w-full rounded-[28px]"/><Skeleton className="h-12 w-full"/>
    </div></div></main></div>;
}
