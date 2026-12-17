import React from "react";

interface PageSkeletonProps {
  variant?: "summary" | "chat" | "doctor" | "feeding-calculator" | "market" | "guide" | "shop" | "sell" | "settings" | "generic";
}

function Bar({ w = "w-full", h = "h-4" }: { w?: string; h?: string }) {
  return <div className={`${w} ${h} rounded-full bg-muted animate-pulse`} />;
}

function Card({ children, className = "" }: { children?: React.ReactNode; className?: string }) {
  return (
    <div className={`rounded-2xl border border-body/10 bg-card shadow-soft ${className}`}>
      {children}
    </div>
  );
}

function NavBar() {
  return (
    <div className="fixed bottom-0 left-1/2 z-50 flex w-full max-w-[420px] -translate-x-1/2 items-center justify-around rounded-t-3xl bg-primary px-2 pt-2.5 pb-4">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="flex flex-col items-center gap-1">
          <div className="size-5 rounded-full bg-primary-foreground/20 animate-pulse" />
          <div className="h-2 w-8 rounded-full bg-primary-foreground/20 animate-pulse" />
        </div>
      ))}
    </div>
  );
}

function HeaderSkeleton() {
  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-3">
        <div className="size-10 rounded-full bg-muted animate-pulse" />
        <Bar w="w-32" h="h-5" />
      </div>
      <div className="flex gap-2">
        <div className="size-9 rounded-full bg-muted animate-pulse" />
        <div className="size-9 rounded-full bg-muted animate-pulse" />
      </div>
    </div>
  );
}

function BackHeaderSkeleton() {
  return (
    <div className="flex items-center gap-3 mb-6">
      <div className="size-9 rounded-full bg-muted animate-pulse shrink-0" />
      <Bar w="w-40" h="h-6" />
    </div>
  );
}

export function PageSkeleton({ variant = "generic" }: PageSkeletonProps) {
  if (variant === "summary") {
    return (
      <div className="min-h-dvh bg-background font-sans">
        <div className="mx-auto min-h-dvh max-w-[420px] bg-linear-to-b from-surface to-background">
          <main className="px-4 pt-5 pb-[calc(90px+env(safe-area-inset-bottom))]">
            <HeaderSkeleton />
            <div className="mt-6 flex justify-center"><Bar w="w-40" h="h-4" /></div>
            <div className="mt-2 flex justify-center"><Bar w="w-56" h="h-6" /></div>
            {/* Weather card */}
            <div className="mt-5 h-40 rounded-3xl bg-muted animate-pulse" />
            {/* Reminder card */}
            <div className="mt-4 h-20 rounded-3xl bg-muted/50 animate-pulse" />
            {/* Quick actions heading */}
            <div className="mt-5"><Bar w="w-32" h="h-5" /></div>
            {/* 5 action cards */}
            <div className="mt-3 grid grid-cols-2 gap-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="h-24 rounded-2xl bg-muted animate-pulse" />
              ))}
            </div>
          </main>
          <NavBar />
        </div>
      </div>
    );
  }

  if (variant === "chat") {
    return (
      <div className="min-h-dvh bg-background font-sans">
        <div className="mx-auto flex min-h-dvh max-w-[420px] flex-col bg-linear-to-b from-surface to-background">
          {/* header */}
          <div className="flex items-center gap-3 px-4 pt-5 pb-3 border-b border-body/10">
            <div className="size-9 rounded-full bg-muted animate-pulse" />
            <Bar w="w-32" h="h-5" />
          </div>
          {/* message area */}
          <div className="flex-1 px-4 py-6 space-y-4">
            {[1, 2, 3].map(i => (
              <div key={i} className={`flex ${i % 2 === 0 ? "justify-end" : "justify-start"}`}>
                <div className={`h-12 rounded-2xl bg-muted animate-pulse ${i % 2 === 0 ? "w-3/4" : "w-2/3"}`} />
              </div>
            ))}
          </div>
          {/* input */}
          <div className="px-4 pb-6 pt-2">
            <div className="h-12 rounded-3xl bg-muted animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  if (variant === "doctor") {
    return (
      <div className="min-h-dvh bg-background font-sans">
        <div className="mx-auto min-h-dvh max-w-[420px] bg-linear-to-b from-surface to-background px-4 pt-5 pb-10">
          <BackHeaderSkeleton />
          <div className="h-48 rounded-3xl bg-muted animate-pulse" />
          <div className="mt-4 space-y-3">
            {[1, 2, 3].map(i => <div key={i} className="h-16 rounded-2xl bg-muted/60 animate-pulse" />)}
          </div>
        </div>
      </div>
    );
  }

  if (variant === "feeding-calculator") {
    return (
      <div className="min-h-dvh bg-background font-sans">
        <div className="mx-auto min-h-dvh max-w-[420px] bg-linear-to-b from-surface to-background px-4 pt-5 pb-10">
          <BackHeaderSkeleton />
          <div className="space-y-4">
            {[1, 2, 3, 4, 5].map(i => (
              <div key={i}>
                <div className="mb-1 h-3 w-28 rounded-full bg-muted animate-pulse" />
                <div className="h-11 rounded-2xl bg-muted animate-pulse" />
              </div>
            ))}
            <div className="h-11 rounded-2xl bg-muted animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  if (variant === "market") {
    return (
      <div className="min-h-dvh bg-background font-sans">
        <div className="mx-auto min-h-dvh max-w-[420px] bg-linear-to-b from-surface to-background px-4 pt-5 pb-10">
          <BackHeaderSkeleton />
          <div className="h-10 rounded-2xl bg-muted animate-pulse mb-4" />
          <div className="flex gap-2 mb-4">
            {[1, 2, 3, 4].map(i => <div key={i} className="h-8 w-16 rounded-full bg-muted animate-pulse" />)}
          </div>
          <div className="space-y-3">
            {[1, 2, 3, 4, 5].map(i => <div key={i} className="h-16 rounded-2xl bg-muted/60 animate-pulse" />)}
          </div>
        </div>
      </div>
    );
  }

  if (variant === "guide") {
    return (
      <div className="min-h-dvh bg-background font-sans">
        <div className="mx-auto min-h-dvh max-w-[420px] bg-linear-to-b from-surface to-background px-4 pt-5 pb-10">
          <BackHeaderSkeleton />
          <div className="h-10 rounded-2xl bg-muted animate-pulse mb-4" />
          <div className="space-y-3">
            {[1, 2, 3, 4].map(i => <div key={i} className="h-20 rounded-2xl bg-muted/60 animate-pulse" />)}
          </div>
        </div>
      </div>
    );
  }

  if (variant === "shop" || variant === "sell") {
    return (
      <div className="min-h-dvh bg-background font-sans">
        <div className="mx-auto min-h-dvh max-w-[420px] bg-linear-to-b from-surface to-background">
          <main className="px-4 pt-5 pb-[calc(90px+env(safe-area-inset-bottom))]">
            <HeaderSkeleton />
            <div className="mt-4 h-10 rounded-2xl bg-muted animate-pulse" />
            <div className="mt-4 grid grid-cols-2 gap-3">
              {[1, 2, 3, 4].map(i => <div key={i} className="h-48 rounded-2xl bg-muted/60 animate-pulse" />)}
            </div>
          </main>
          <NavBar />
        </div>
      </div>
    );
  }

  if (variant === "settings") {
    return (
      <div className="min-h-dvh bg-background font-sans">
        <div className="mx-auto min-h-dvh max-w-[420px] bg-linear-to-b from-surface to-background">
          <main className="px-4 pt-5 pb-[calc(90px+env(safe-area-inset-bottom))]">
            <HeaderSkeleton />
            <div className="mt-6 flex flex-col items-center gap-3">
              <div className="size-20 rounded-full bg-muted animate-pulse" />
              <Bar w="w-36" h="h-5" />
            </div>
            <div className="mt-6 space-y-3">
              {[1, 2, 3, 4, 5].map(i => <div key={i} className="h-14 rounded-2xl bg-muted/60 animate-pulse" />)}
            </div>
          </main>
          <NavBar />
        </div>
      </div>
    );
  }

  // generic fallback
  return (
    <div className="min-h-dvh bg-background font-sans">
      <div className="mx-auto min-h-dvh max-w-[420px] bg-linear-to-b from-surface to-background px-4 pt-5 pb-10">
        <BackHeaderSkeleton />
        <div className="space-y-4">
          {[1, 2, 3, 4].map(i => <div key={i} className="h-20 rounded-2xl bg-muted animate-pulse" />)}
        </div>
      </div>
    </div>
  );
}
