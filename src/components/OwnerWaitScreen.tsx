"use client";

export default function OwnerWaitScreen() {
  return (
    <div className="flex flex-col items-center justify-center gap-6 py-12 animate-fade-in">
      <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center">
        <span className="text-4xl">🤫</span>
      </div>
      <div className="text-center space-y-2 max-w-sm">
        <h2 className="text-2xl font-bold">Your Word is in Play!</h2>
        <p className="text-muted-foreground">
          Don&apos;t give it away — pretend you&apos;re guessing too!
        </p>
      </div>
    </div>
  );
}
